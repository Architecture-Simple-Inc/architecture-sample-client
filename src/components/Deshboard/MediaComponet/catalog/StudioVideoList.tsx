import { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  EyeOff,
  Globe,
  ImageIcon,
  MoreVertical,
  Pencil,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/errorMessage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCanEdit } from "@/hooks/useDashboardAccess";
import {
  useGetAdminStudioVideosQuery,
  useRemoveStudioVideoMutation,
  useReorderStudioVideosMutation,
  useUpdateStudioVideoMutation,
} from "@/redux/api/catalogApi";
import { VIDEO_CATEGORY_LABELS, type StudioVideo } from "@/types/catalog";
import { formatDuration, videoThumbnail } from "@/lib/videoEmbed";
import StudioVideoForm from "./StudioVideoForm";

/**
 * Every From the Studio video, drafts included, in the order the site shows
 * them. The arrows change that order.
 */
export default function StudioVideoList() {
  const canEdit = useCanEdit();
  const { data, isLoading } = useGetAdminStudioVideosQuery({ sort: "order" });
  const [updateVideo] = useUpdateStudioVideoMutation();
  const [removeVideo] = useRemoveStudioVideoMutation();
  const [reorder, { isLoading: reordering }] = useReorderStudioVideosMutation();
  const [editing, setEditing] = useState<StudioVideo | null>(null);

  const videos = data?.data ?? [];

  const move = async (index: number, dir: -1 | 1) => {
    const ids = videos.map((v) => v.id);
    const to = index + dir;
    if (to < 0 || to >= ids.length) return;
    [ids[index], ids[to]] = [ids[to], ids[index]];
    try {
      await reorder(ids).unwrap();
    } catch (e) {
      toast.error(errorMessage(e, "Could not change the order."));
    }
  };

  const setStatus = async (v: StudioVideo, status: "DRAFT" | "PUBLISHED") => {
    try {
      await updateVideo({ id: v.id, data: { status } }).unwrap();
      toast.success(status === "PUBLISHED" ? "Video published." : "Video moved to drafts.");
    } catch (e) {
      toast.error(errorMessage(e, "Could not update the video."));
    }
  };

  const remove = async (v: StudioVideo) => {
    if (!confirm(`Delete "${v.title}"? This also deletes the uploaded video file.`)) return;
    try {
      await removeVideo(v.id).unwrap();
      toast.success("Video deleted.");
    } catch (e) {
      toast.error(errorMessage(e, "Could not delete the video."));
    }
  };

  if (isLoading) {
    return <p className="text-center text-sm text-gray-500 py-4">Loading videos…</p>;
  }
  if (videos.length === 0) {
    return (
      <p className="text-center text-sm text-gray-500 py-4">
        No studio videos yet. Add one from Create New Media → From the Studio.
      </p>
    );
  }

  // Edit is the latest copy from the list, so it reflects saves made in the modal.
  const editingFresh = editing ? videos.find((v) => v.id === editing.id) ?? editing : null;

  return (
    <>
      <div className="space-y-3">
        {videos.map((v, i) => {
          const thumb = videoThumbnail(v);
          return (
            <div
              key={v.id}
              className="flex items-center gap-3 pb-3 border-b border-gray-100 last:border-b-0"
            >
              {canEdit && (
                <div className="flex flex-col">
                  <button
                    type="button"
                    disabled={i === 0 || reordering}
                    onClick={() => move(i, -1)}
                    className="text-gray-400 hover:text-gray-800 disabled:opacity-25 cursor-pointer"
                    title="Move up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={i === videos.length - 1 || reordering}
                    onClick={() => move(i, 1)}
                    className="text-gray-400 hover:text-gray-800 disabled:opacity-25 cursor-pointer"
                    title="Move down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
              <div className="h-12 w-20 shrink-0 rounded bg-gray-100 overflow-hidden flex items-center justify-center">
                {thumb ? (
                  <img src={thumb} alt="" className="h-full w-full object-cover" />
                ) : (
                  <ImageIcon className="h-4 w-4 text-gray-400" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-gray-600 text-sm line-clamp-1">{v.title}</h3>
                <p className="text-xs text-gray-600">
                  {VIDEO_CATEGORY_LABELS[v.category]}
                  {formatDuration(v.duration) ? ` • ${formatDuration(v.duration)}` : ""}
                  {" • "}
                  Uploaded {new Date(v.uploadDate).toLocaleDateString()}
                </p>
                <Badge
                  className={`text-[10px] mt-1 ${
                    v.status === "PUBLISHED"
                      ? "bg-green-100 text-green-800"
                      : "bg-yellow-100 text-yellow-800"
                  }`}
                >
                  {v.status}
                </Badge>
              </div>
              {canEdit && (
                <DropdownMenu modal={false}>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0 cursor-pointer">
                      <MoreVertical className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="bg-white">
                    <DropdownMenuItem onClick={() => setEditing(v)} className="cursor-pointer">
                      <Pencil className="mr-2 h-4 w-4 text-blue-600" /> Edit
                    </DropdownMenuItem>
                    {v.status === "PUBLISHED" ? (
                      <DropdownMenuItem onClick={() => setStatus(v, "DRAFT")} className="cursor-pointer">
                        <EyeOff className="mr-2 h-4 w-4 text-orange-600" /> Unpublish
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem onClick={() => setStatus(v, "PUBLISHED")} className="cursor-pointer">
                        <Globe className="mr-2 h-4 w-4 text-green-600" /> Publish
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem onClick={() => remove(v)} className="text-red-600 cursor-pointer">
                      <Trash2 className="mr-2 h-4 w-4" /> Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          );
        })}
      </div>

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col bg-white p-0 overflow-y-auto scrollbar-hide">
          <DialogHeader className="p-6 border-b border-gray-200">
            <DialogTitle>Edit Video: {editingFresh?.title}</DialogTitle>
          </DialogHeader>
          <div className="p-6">
            {editingFresh && (
              <StudioVideoForm
                key={editingFresh.id}
                video={editingFresh}
                onDone={() => setEditing(null)}
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
