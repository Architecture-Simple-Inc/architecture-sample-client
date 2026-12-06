import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ArrowLeft,
  CheckCircle,
  ImageIcon,
  Loader2,
  Megaphone,
  Pencil,
  Plus,
  Trash2,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  useGetAllMediaAdminQuery,
  useGetHomeImagesQuery,
  useUpdateMediaMutation,
} from "@/redux/features/Media/mediaApi";
import HomeImagesReview from "./HomeImagesReview";
import EditMediaModal from "./EditMediaModal";
import StudioFramePicker, { type FrameChoice } from "./StudioFramePicker";
import { useCanEdit, useDashboardAccess } from "@/hooks/useDashboardAccess";
import { Link } from "react-router-dom";
import {
  useFeatureStudioVideoOnHomeMutation,
  useGetAdminStudioVideosQuery,
  useRemoveStudioVideoFromHomeMutation,
} from "@/redux/api/catalogApi";
import { VIDEO_CATEGORY_LABELS, type StudioVideo } from "@/types/catalog";
import { videoThumbnail } from "@/lib/videoEmbed";

// What can lead the home hero: a Portfolio project, or a From the Studio
// video shown by a frame of it. A studio video, while there is one, is what
// the hero shows.
type MediaFilterType = "STUDIO" | "PORTFOLIO";

const MEDIA_TYPE_OPTIONS: { label: string; value: MediaFilterType }[] = [
  { label: "From the Studio", value: "STUDIO" },
  { label: "Portfolio", value: "PORTFOLIO" },
];

export default function HomeMediaManager() {
  // A view-only account reads the panel — which project is on the home page is
  // worth seeing — but every control here writes, so none of them are offered.
  const canEdit = useCanEdit();
  const { user } = useDashboardAccess();
  // Homepage Promotions is managed on its own page; its button sits here.
  const canSeePromotions = ["SUPER_ADMIN", "ADMIN", "MEDIA_MANAGER", "PROJECT_MANAGER"].includes(
    user?.role || "",
  );
  const [updateMedia, { isLoading: isSavingFeatured }] = useUpdateMediaMutation();

  // The featured items themselves, asked for by the server. Fetching every
  // item and picking the featured ones out here only ever saw the first page
  // (20 items), so a project featured further down showed as "nothing
  // featured" while the home page and the Add dialog both showed it.
  const { data: allMediaResponse, isLoading: isFetchingAll } = useGetAllMediaAdminQuery({
    featured: "true",
    limit: 100,
  });

  const [isEditMode, setIsEditMode] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);

  // Dialog state
  const [selectedMediaType, setSelectedMediaType] = useState<MediaFilterType>("STUDIO");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  // A studio video chosen in the dialog, and the frame chosen from it.
  const [selectedVideo, setSelectedVideo] = useState<StudioVideo | null>(null);
  const [frame, setFrame] = useState<FrameChoice>({});

  /**
   * The project whose homepage images are open in the dialog: "feature" on
   * the way to featuring it (the button stays off until both images pass),
   * "check" for one already on the home page.
   */
  const [review, setReview] = useState<{
    id: string;
    title: string;
    mode: "feature" | "check";
  } | null>(null);
  const { data: reviewReport } = useGetHomeImagesQuery(review?.id ?? "", {
    skip: !review,
  });

  /** The featured item awaiting removal confirmation, kept so it can be named. */
  const [removeTarget, setRemoveTarget] = useState<any | null>(null);

  // Fetch media by type for the dialog dropdown
  const { data: filteredMediaResponse, isLoading: isFetchingFiltered } = useGetAllMediaAdminQuery(
    // Every project (the server allows 100 a page): searching happens here,
    // so anything past the first page could never be found.
    { type: "PORTFOLIO", limit: 100 },
    { skip: !isDialogOpen || selectedMediaType !== "PORTFOLIO" }
  );

  // Studio videos: every one, to find the one on the home page; published
  // ones are what the dialog offers.
  const { data: studioResponse, isLoading: isFetchingStudio } = useGetAdminStudioVideosQuery();
  const studioVideos = studioResponse?.data ?? [];
  const homeVideo = studioVideos.find((v) => v.homeFeaturedAt) ?? null;
  const [featureVideo, { isLoading: isFeaturingVideo }] = useFeatureStudioVideoOnHomeMutation();
  const [unfeatureVideo, { isLoading: isUnfeaturingVideo }] = useRemoveStudioVideoFromHomeMutation();
  const studioChoices = studioVideos
    .filter((v) => v.status === "PUBLISHED")
    .filter((v) => v.title.toLowerCase().includes(searchQuery.toLowerCase()));

  const openDialog = (type: MediaFilterType = "STUDIO", video: StudioVideo | null = null) => {
    setReview(null);
    setSelectedMediaType(type);
    setSelectedProjectId(null);
    setSearchQuery("");
    setSelectedVideo(video);
    setFrame(
      video
        ? video.source === "UPLOAD"
          ? { frameTime: video.homeFrameTime ?? undefined }
          : { frameUrl: video.homeFrameUrl ?? undefined }
        : {},
    );
    setIsDialogOpen(true);
  };

  const handleFeatureVideo = async () => {
    if (!selectedVideo) return;
    try {
      await featureVideo({ id: selectedVideo.id, ...frame }).unwrap();
      toast.success("Video is on the home page.");
      setIsDialogOpen(false);
      setSelectedVideo(null);
    } catch (error) {
      toast.error(
        (error as { data?: { message?: string } })?.data?.message || "Failed to feature the video",
      );
    }
  };

  const frameChosen =
    selectedVideo &&
    (selectedVideo.source === "UPLOAD" ? frame.frameTime !== undefined : !!frame.frameUrl);

  const allMedia = allMediaResponse?.data || [];
  const featuredItems = allMedia.filter((item: any) => item.isFeatured);
  const dialogMediaList = filteredMediaResponse?.data || [];

  // Only PUBLISHED items can be added to the home hero — each card links through
  // to a public detail page ("Read more"), which drafts / unpublished content
  // don't have. Drafts are still listed (greyed, not selectable) so a project
  // that was just added doesn't seem to be missing. Published ones first.
  const filteredDialogList = [...dialogMediaList]
    .sort(
      (a: any, b: any) =>
        Number(b.status === "PUBLISHED") - Number(a.status === "PUBLISHED"),
    )
    .filter(
      (item: any) =>
        item.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.architect?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.location?.toLowerCase().includes(searchQuery.toLowerCase())
    );

  const handleSetFeatured = async (id: string) => {
    try {
      await updateMedia({ id, data: { isFeatured: true } }).unwrap();
      // The newest choice leads the hero, and a studio video would otherwise
      // keep it; so adding a project takes the video off.
      if (homeVideo) {
        await unfeatureVideo(homeVideo.id).unwrap();
        toast.success(`Project added to home page, in place of "${homeVideo.title}".`);
      } else {
        toast.success("Project added to home page!");
      }
      setIsDialogOpen(false);
      setReview(null);
      setSelectedProjectId(null);
      setSearchQuery("");
    } catch (error: any) {
      toast.error(error?.data?.message || "Failed to feature project");
    }
  };

  const confirmRemoveFromHome = async () => {
    if (!removeTarget) return;
    try {
      if (removeTarget.kind === "studio") {
        await unfeatureVideo(removeTarget.id).unwrap();
      } else {
        await updateMedia({
          id: removeTarget.id,
          data: { isFeatured: false },
        }).unwrap();
      }
      toast.success("Removed from home page");
      setRemoveTarget(null);
    } catch (error: any) {
      // The dialog stays open on failure, so the action can be retried
      // without hunting for the row again.
      toast.error(error?.data?.message || "Failed to remove");
    }
  };

  const sortedFeatured = [...featuredItems].sort((a: any, b: any) => {
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  const getTypeLabel = (contentType: string) => {
    switch (contentType) {
      case "WORLD_PROJECT": return "World Project";
      case "NEWS": return "Newsfeed";
      case "PORTFOLIO": return "Portfolio";
      case "HOME_HERO": return "Home Hero";
      case "STUDIO": return "From the Studio";
      default: return contentType;
    }
  };

  const getTypeBadgeColor = (contentType: string) => {
    switch (contentType) {
      case "WORLD_PROJECT": return "bg-purple-100 text-purple-800";
      case "NEWS": return "bg-blue-100 text-blue-800";
      case "PORTFOLIO": return "bg-green-100 text-green-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  return (
    <Card className="bg-white shadow-lg border-gray-200">
      <CardHeader className="border-b border-gray-200 flex flex-row items-center justify-between py-4">
        <div>
          <CardTitle className="text-sm text-gray-800">Home Page Management</CardTitle>
          <p className="text-xs text-gray-500 mt-1">Control the main hero section of the website</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {canSeePromotions && (
            <Link
              to="/dashboard/media/promotions"
              title="Special promotions and Shop offers"
              className="inline-flex items-center gap-1.5 h-8 px-3 text-xs font-medium whitespace-nowrap rounded-md border border-gray-300 text-gray-700 hover:bg-gray-50"
            >
              <Megaphone size={14} />
              Homepage Promotions
            </Link>
          )}
          {canEdit && (
          <Button
            size="sm"
            variant={isEditMode ? "default" : "outline"}
            onClick={() => setIsEditMode(!isEditMode)}
            className={`h-8 text-xs cursor-pointer ${isEditMode ? "bg-gray-800 text-white hover:bg-gray-700" : "border-gray-300"}`}
          >
            {isEditMode ? "Close" : "Edit"}
          </Button>
          )}
          {canEdit && isEditMode && (
            <Button
              size="sm"
              onClick={() => openDialog()}
              className="h-8 gap-1 bg-black text-white hover:bg-gray-800 cursor-pointer"
            >
              <Plus size={14} />
              Add New
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="pt-6">
        {/* Current Featured Projects */}
        <div className="space-y-3">
          {isFetchingAll || isFetchingStudio ? (
            <p className="text-center text-xs text-gray-500 py-4">Loading home content...</p>
          ) : sortedFeatured.length === 0 && !homeVideo ? (
            <div className="text-center py-8 border-2 border-dashed border-gray-100 rounded-lg">
              <p className="text-sm text-gray-400">No projects featured on the home page yet</p>
              {/* The other way into the add dialog, so it needs the same gate
                  as the Edit toggle above — otherwise a view-only account can
                  still open it from the empty state. */}
              {canEdit && (
                <Button
                  variant="link"
                  onClick={() => {
                    setIsEditMode(true);
                    openDialog();
                  }}
                  className="text-blue-600 mt-2 cursor-pointer"
                >
                  Add your first featured project
                </Button>
              )}
            </div>
          ) : (
            <>
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                On the Home Page
              </h3>
              {homeVideo && (
                <div className="flex items-center gap-3 p-3 rounded-lg border bg-blue-50 border-blue-200">
                  <div className="w-16 h-12 rounded bg-gray-900 overflow-hidden flex-shrink-0">
                    {homeVideo.homeFrameUrl ? (
                      <img src={homeVideo.homeFrameUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <ImageIcon className="h-4 w-4 text-gray-500" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-semibold text-gray-700 truncate">{homeVideo.title}</h4>
                      <span className="text-[8px] bg-blue-600 text-white px-1.5 py-0.5 rounded">LIVE</span>
                      <span className="text-[8px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                        From the Studio
                      </span>
                    </div>
                    <p className="text-[10px] text-gray-500 truncate">
                      {homeVideo.status === "PUBLISHED"
                        ? `${VIDEO_CATEGORY_LABELS[homeVideo.category]} • shown on the home page with the frame you chose`
                        : "Not published, so the home page is showing the projects below instead"}
                    </p>
                  </div>
                  {isEditMode && (
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        title="Change the frame"
                        className="h-7 w-7 p-0 text-blue-600 hover:bg-blue-100 cursor-pointer"
                        onClick={() => openDialog("STUDIO", homeVideo)}
                      >
                        <Pencil size={14} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-red-600 hover:bg-red-50 cursor-pointer"
                        onClick={() => setRemoveTarget({ ...homeVideo, kind: "studio" })}
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  )}
                </div>
              )}
              {homeVideo?.status === "PUBLISHED" && sortedFeatured.length > 0 && (
                <p className="text-[11px] text-gray-500">
                  The projects below come back when the studio video is removed.
                </p>
              )}
              {sortedFeatured.map((item: any) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 p-3 rounded-lg border bg-blue-50 border-blue-200 transition-all"
                >
                  <div className="w-16 h-12 rounded bg-gray-200 overflow-hidden flex-shrink-0 relative">
                    {item.assets?.[0]?.cdnUrl ? (
                      <img src={item.assets[0].cdnUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] text-gray-400">No image</div>
                    )}
                    {item.assets?.length > 1 && (
                      <div className="absolute bottom-0 right-0 bg-black/70 text-white text-[8px] px-1 rounded-tl">
                        {item.assets.length} imgs
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-semibold text-gray-700 truncate">{item.title}</h4>
                      <span className="text-[8px] bg-blue-600 text-white px-1.5 py-0.5 rounded">ACTIVE</span>
                      <span className={`text-[8px] px-1.5 py-0.5 rounded ${getTypeBadgeColor(item.contentType)}`}>
                        {getTypeLabel(item.contentType)}
                      </span>
                    </div>
                    <p className="text-[10px] text-gray-500 truncate">
                      {item.location || "N/A"} • {item.projectYear || "N/A"}
                    </p>
                    {item.homeImages && !item.homeImages.eligible && (
                      <p className="text-[10px] text-red-600">
                        Its images don't meet the homepage requirements.{" "}
                        <button
                          type="button"
                          onClick={() => {
                            setReview({ id: item.id, title: item.title, mode: "check" });
                            setIsDialogOpen(true);
                          }}
                          className="underline cursor-pointer"
                        >
                          Review
                        </button>
                      </p>
                    )}
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    title="Homepage images (desktop and mobile)"
                    className="h-7 w-7 p-0 text-gray-600 hover:bg-blue-100 cursor-pointer"
                    onClick={() => {
                      setReview({ id: item.id, title: item.title, mode: "check" });
                      setIsDialogOpen(true);
                    }}
                  >
                    <ImageIcon size={14} />
                  </Button>
                  {isEditMode && (
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-blue-600 hover:bg-blue-100 cursor-pointer"
                        onClick={() => {
                          setEditId(item.id);
                          setIsEditOpen(true);
                        }}
                      >
                        <Pencil size={14} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-red-600 hover:bg-red-50 cursor-pointer"
                        onClick={() => setRemoveTarget(item)}
                      >
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </>
          )}
        </div>
      </CardContent>

      {/* ===== Select Project Dialog ===== */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col bg-white p-0">
          <DialogHeader className="p-6 border-b">
            <DialogTitle className="text-lg font-bold text-gray-800">
              {review ? `Homepage images: ${review.title}` : "Select Media for Home Page"}
            </DialogTitle>
          </DialogHeader>

          <div className="p-6 space-y-4 flex-1 overflow-hidden flex flex-col">
            {review ? (
              <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                {review.mode === "feature" && (
                  <button
                    type="button"
                    onClick={() => setReview(null)}
                    className="inline-flex items-center gap-1.5 text-xs text-gray-600 hover:text-gray-900 cursor-pointer"
                  >
                    <ArrowLeft size={14} /> Choose another project
                  </button>
                )}
                <p className="text-xs text-gray-500">
                  How the home page shows this project on a desktop and on a phone.
                </p>
                <HomeImagesReview mediaId={review.id} canEdit={canEdit} />
              </div>
            ) : (
            <>
            {/* Media Type Dropdown */}
            <div className="flex gap-3 items-end">
              <div className="flex-1">
                <label className="block text-xs font-medium text-gray-600 mb-1.5">Select Media Type</label>
                <select
                  value={selectedMediaType}
                  onChange={(e) => {
                    setSelectedMediaType(e.target.value as MediaFilterType);
                    setSelectedProjectId(null);
                    setSelectedVideo(null);
                    setFrame({});
                    setSearchQuery("");
                  }}
                  className="w-full p-2.5 border border-gray-300 rounded-lg text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
                >
                  {MEDIA_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {selectedMediaType === "STUDIO" && selectedVideo ? (
              /* Step two for a video: the frame the home page shows. */
              <div className="flex-1 overflow-y-auto space-y-3 scrollbar-hide">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedVideo(null);
                    setFrame({});
                  }}
                  className="inline-flex items-center gap-1.5 text-xs text-gray-600 hover:text-gray-900 cursor-pointer"
                >
                  <ArrowLeft size={14} /> Choose another video
                </button>
                <div>
                  <p className="text-sm font-semibold text-gray-800">{selectedVideo.title}</p>
                  <p className="text-xs text-gray-500">Choose the frame to show on the home page</p>
                </div>
                <StudioFramePicker video={selectedVideo} value={frame} onChange={setFrame} />
              </div>
            ) : (
            <>
            {/* Search Bar */}
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <Input
                placeholder={
                  selectedMediaType === "STUDIO"
                    ? "Search From the Studio videos..."
                    : `Search ${getTypeLabel(selectedMediaType)} projects...`
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 border-gray-300"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Project List */}
            <div className="flex-1 overflow-y-auto space-y-2 border border-gray-200 rounded-lg p-2 min-h-[200px] max-h-[350px]">
              {selectedMediaType === "STUDIO" ? (
                isFetchingStudio ? (
                  <div className="flex justify-center items-center h-32">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                  </div>
                ) : studioChoices.length === 0 ? (
                  <p className="text-center text-sm text-gray-400 py-8">
                    No published From the Studio videos found
                  </p>
                ) : (
                  studioChoices.map((video) => {
                    const thumb = videoThumbnail(video);
                    return (
                      <div
                        key={video.id}
                        onClick={() => openDialog("STUDIO", video)}
                        className="flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-all border border-transparent hover:bg-gray-50"
                      >
                        <div className="w-14 h-10 rounded bg-gray-900 overflow-hidden flex-shrink-0">
                          {thumb ? (
                            <img src={thumb} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <ImageIcon className="h-3.5 w-3.5 text-gray-500" />
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium text-gray-800 truncate">{video.title}</p>
                            {video.homeFeaturedAt && (
                              <span className="text-[8px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded flex-shrink-0">
                                On Home Page
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-gray-500">
                            {VIDEO_CATEGORY_LABELS[video.category]} •{" "}
                            {video.source === "UPLOAD" ? "Uploaded video" : "Linked video"}
                          </p>
                        </div>
                        <span className="text-[11px] text-blue-600 flex-shrink-0">Choose frame →</span>
                      </div>
                    );
                  })
                )
              ) : isFetchingFiltered ? (
                <div className="flex justify-center items-center h-32">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                </div>
              ) : filteredDialogList.length === 0 ? (
                <p className="text-center text-sm text-gray-400 py-8">
                  No {getTypeLabel(selectedMediaType)} projects found
                </p>
              ) : (
                filteredDialogList.map((item: any) => (
                  <div
                    key={item.id}
                    onClick={() =>
                      item.status === "PUBLISHED" && setSelectedProjectId(item.id)
                    }
                    title={
                      item.status === "PUBLISHED"
                        ? undefined
                        : "Publish this project first (Media Control → Portfolio)"
                    }
                    className={`flex items-center gap-3 p-3 rounded-lg transition-all border ${
                      item.status !== "PUBLISHED"
                        ? "border-transparent opacity-50 cursor-not-allowed"
                        : selectedProjectId === item.id
                          ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500 cursor-pointer"
                          : "border-transparent hover:bg-gray-50 cursor-pointer"
                      } ${item.isFeatured ? "opacity-50" : ""}`}
                  >
                    <div className="w-14 h-10 rounded bg-gray-200 overflow-hidden flex-shrink-0">
                      {item.assets?.[0]?.cdnUrl ? (
                        <img src={item.assets[0].cdnUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[8px] text-gray-400">No img</div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-gray-800 truncate">{item.title}</p>
                        {item.isFeatured && (
                          <span className="text-[8px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded flex-shrink-0">
                            Already Featured
                          </span>
                        )}
                        {item.status !== "PUBLISHED" && (
                          <span className="text-[8px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded flex-shrink-0">
                            Not published: publish it first
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-gray-500 space-x-2">
                        {item.architect && <span>Architect: {item.architect}</span>}
                        {item.photographer && <span>• Photo: {item.photographer}</span>}
                      </div>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-[10px] text-gray-500">{item.location || ""}</p>
                      <p className="text-[10px] text-gray-400">{item.projectYear || ""}</p>
                    </div>
                    {selectedProjectId === item.id && (
                      <CheckCircle size={18} className="text-blue-600 flex-shrink-0" />
                    )}
                  </div>
                ))
              )}
            </div>
            </>
            )}

            </>
            )}

            {/* Action button */}
            <div className="flex justify-end gap-3 pt-2 ">
              <Button
                variant="outline"
                onClick={() => setIsDialogOpen(false)}
                className="cursor-pointer"
              >
                {review?.mode === "check" ? "Done" : "Cancel"}
              </Button>
              {review ? (
                review.mode === "feature" && (
                  <Button
                    onClick={() => handleSetFeatured(review.id)}
                    disabled={!reviewReport?.eligible || isSavingFeatured}
                    title={
                      reviewReport && !reviewReport.eligible
                        ? "Both images have to meet the homepage requirements first"
                        : undefined
                    }
                    className="bg-blue-600 hover:bg-blue-700 text-white cursor-pointer disabled:opacity-50"
                  >
                    {isSavingFeatured ? "Saving…" : "Feature on home page"}
                  </Button>
                )
              ) : selectedMediaType === "STUDIO" ? (
                <Button
                  onClick={handleFeatureVideo}
                  disabled={!frameChosen || isFeaturingVideo}
                  className="bg-blue-600 hover:bg-blue-700 text-white cursor-pointer disabled:opacity-50"
                >
                  {isFeaturingVideo ? "Saving…" : "Update"}
                </Button>
              ) : (
                <Button
                  onClick={() => {
                    const chosen = filteredDialogList.find(
                      (item: any) => item.id === selectedProjectId,
                    );
                    if (chosen) {
                      setReview({ id: chosen.id, title: chosen.title, mode: "feature" });
                    }
                  }}
                  disabled={!selectedProjectId}
                  className="bg-blue-600 hover:bg-blue-700 text-white cursor-pointer disabled:opacity-50"
                >
                  Next: check images
                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ===== Remove Confirmation ===== */}
      <Dialog
        open={!!removeTarget}
        onOpenChange={(open) => !open && setRemoveTarget(null)}
      >
        <DialogContent className="max-w-md bg-white">
          <DialogHeader className="items-center text-center">
            <div className="mx-auto w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mb-1">
              <Trash2 className="w-6 h-6 text-red-600" />
            </div>
            <DialogTitle>Remove from home page</DialogTitle>
            <p className="text-sm text-gray-500">
              <span className="font-semibold text-gray-700">
                {removeTarget?.title}
              </span>{" "}
              will stop appearing in the hero section.{" "}
              {removeTarget?.kind === "studio"
                ? "The video stays on From the Studio — you can put it back at any time."
                : "The project itself is not deleted — you can feature it again at any time."}
            </p>
          </DialogHeader>

          <div className="flex items-center gap-3 mt-2">
            <button
              onClick={() => setRemoveTarget(null)}
              disabled={isSavingFeatured}
              className="flex-1 px-4 py-2.5 cursor-pointer text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-md transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={confirmRemoveFromHome}
              disabled={isSavingFeatured || isUnfeaturingVideo}
              className="flex-1 px-4 py-2.5 cursor-pointer text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-md transition-colors disabled:opacity-50 flex items-center justify-center"
            >
              {isSavingFeatured || isUnfeaturingVideo ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                "Remove"
              )}
            </button>
          </div>
        </DialogContent>
      </Dialog>

      <EditMediaModal
        mediaId={editId}
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
      />
    </Card>
  );
}
