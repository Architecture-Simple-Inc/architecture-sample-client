import { useEffect, useMemo, useRef, useState } from "react";
import { Cloud, ImageIcon, Link2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/errorMessage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useClearStudioThumbnailMutation,
  useCreateStudioVideoMutation,
  useSetStudioThumbnailMutation,
  useSignCatalogUploadMutation,
  useUpdateStudioVideoMutation,
} from "@/redux/api/catalogApi";
import {
  VIDEO_CATEGORY_LABELS,
  type StudioVideo,
  type StudioVideoCategory,
  type StudioVideoInput,
  type StudioVideoSource,
  type StudioVideoStatus,
} from "@/types/catalog";
import { formatBytes, uploadToCloudinary } from "@/lib/catalogUpload";
import { videoThumbnail } from "@/lib/videoEmbed";

const label = "block text-sm font-medium text-gray-700 mb-2";
const MAX_VIDEO_BYTES = 100 * 1024 * 1024; // Cloudinary's per-video limit on most plans

interface Props {
  /** Edit this video; omit to create a new one. */
  video?: StudioVideo;
  onDone?: () => void;
}

/**
 * Create or edit a From the Studio video: an uploaded file or a link, its
 * category, description, optional custom thumbnail, status and running order.
 */
export default function StudioVideoForm({ video, onDone }: Props) {
  const isEdit = Boolean(video);

  const [title, setTitle] = useState(video?.title ?? "");
  const [category, setCategory] = useState<StudioVideoCategory | "">(
    video?.category ?? "",
  );
  const [description, setDescription] = useState(video?.description ?? "");
  const [source, setSource] = useState<StudioVideoSource>(video?.source ?? "UPLOAD");
  const [externalUrl, setExternalUrl] = useState(
    video?.source === "LINK" ? video.videoUrl : "",
  );
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [clearThumb, setClearThumb] = useState(false);
  const [status, setStatus] = useState<StudioVideoStatus>(video?.status ?? "DRAFT");
  const [displayOrder, setDisplayOrder] = useState(
    video ? String(video.displayOrder) : "",
  );
  const [progress, setProgress] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const videoInput = useRef<HTMLInputElement | null>(null);
  const thumbInput = useRef<HTMLInputElement | null>(null);

  const [signUpload] = useSignCatalogUploadMutation();
  const [createVideo] = useCreateStudioVideoMutation();
  const [updateVideo] = useUpdateStudioVideoMutation();
  const [setThumbnail] = useSetStudioThumbnailMutation();
  const [clearThumbnail] = useClearStudioThumbnailMutation();

  const hasCustomThumb = Boolean(video?.thumbnailPublicId) && !clearThumb;
  const thumbPreview = useMemo(
    () => (thumbnailFile ? URL.createObjectURL(thumbnailFile) : null),
    [thumbnailFile],
  );
  useEffect(
    () => () => {
      if (thumbPreview) URL.revokeObjectURL(thumbPreview);
    },
    [thumbPreview],
  );
  const currentThumb = video && !clearThumb ? videoThumbnail(video) : null;

  const reset = () => {
    setTitle("");
    setCategory("");
    setDescription("");
    setSource("UPLOAD");
    setExternalUrl("");
    setVideoFile(null);
    setThumbnailFile(null);
    setStatus("DRAFT");
    setDisplayOrder("");
  };

  const pickVideo = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("video/")) {
      toast.error("Choose a video file (MP4, MOV or WebM).");
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      toast.error(
        `That video is ${formatBytes(file.size)}. The limit is ${formatBytes(MAX_VIDEO_BYTES)} — upload it to YouTube or Vimeo and use a link instead.`,
      );
      return;
    }
    setVideoFile(file);
  };

  const validate = () => {
    if (!title.trim()) return "Enter the video name.";
    if (!category) return "Choose the video type.";
    if (source === "LINK") {
      try {
        const u = new URL(externalUrl.trim());
        if (!/^https?:$/.test(u.protocol)) throw new Error();
      } catch {
        return "Enter a full video link starting with https://";
      }
    }
    if (source === "UPLOAD" && !videoFile && !(isEdit && video?.source === "UPLOAD")) {
      return "Choose a video file to upload.";
    }
    if (displayOrder !== "" && !/^-?\d+$/.test(displayOrder)) {
      return "Display order must be a whole number.";
    }
    return null;
  };

  const handleSubmit = async () => {
    const problem = validate();
    if (problem) {
      toast.error(problem);
      return;
    }
    setSaving(true);
    try {
      const data: StudioVideoInput = {
        title: title.trim(),
        description: description.trim() || null,
        category: category as StudioVideoCategory,
        status,
        ...(displayOrder !== "" ? { displayOrder: Number(displayOrder) } : {}),
      };

      if (source === "UPLOAD" && videoFile) {
        const sig = await signUpload("studio-video").unwrap();
        setProgress(0);
        const uploaded = await uploadToCloudinary(videoFile, sig.data, setProgress);
        data.source = "UPLOAD";
        data.videoPublicId = uploaded.publicId;
      } else if (source === "LINK") {
        data.source = "LINK";
        data.externalUrl = externalUrl.trim();
      }
      // An edit that keeps the existing upload sends no source fields at all.

      const saved = isEdit
        ? await updateVideo({ id: video!.id, data }).unwrap()
        : await createVideo(data).unwrap();

      if (thumbnailFile) {
        await setThumbnail({ id: saved.data.id, file: thumbnailFile }).unwrap();
      } else if (isEdit && clearThumb && video?.thumbnailPublicId) {
        await clearThumbnail(saved.data.id).unwrap();
      }

      toast.success(
        isEdit
          ? "Video updated."
          : status === "PUBLISHED"
            ? "Video published to From the Studio."
            : "Video saved as a draft.",
      );
      if (!isEdit) reset();
      onDone?.();
    } catch (error) {
      toast.error(errorMessage(error, "Could not save the video."));
    } finally {
      setSaving(false);
      setProgress(null);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <label className={label}>
          Video Name <span className="text-red-500">*</span>
        </label>
        <Input
          placeholder="Enter the video name"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className="border-gray-300"
        />
      </div>

      <div>
        <label className={label}>
          Video Type <span className="text-red-500">*</span>
        </label>
        <Select
          value={category}
          onValueChange={(v) => setCategory(v as StudioVideoCategory)}
        >
          <SelectTrigger className="border-gray-300 w-full">
            <SelectValue placeholder="Select video type" />
          </SelectTrigger>
          <SelectContent className="bg-white">
            {(Object.keys(VIDEO_CATEGORY_LABELS) as StudioVideoCategory[]).map((c) => (
              <SelectItem key={c} value={c} className="cursor-pointer">
                {VIDEO_CATEGORY_LABELS[c]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Source: upload a file or paste a link */}
      <div>
        <label className={label}>
          Video <span className="text-red-500">*</span>
        </label>
        <div className="inline-flex rounded-md border border-gray-300 bg-white p-0.5 mb-3">
          {(
            [
              { id: "UPLOAD", label: "Upload file", icon: Upload },
              { id: "LINK", label: "Video link", icon: Link2 },
            ] as const
          ).map(({ id, label: text, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSource(id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
                source === id ? "bg-blue-600 text-white" : "text-gray-600 hover:bg-gray-50"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {text}
            </button>
          ))}
        </div>

        {source === "UPLOAD" ? (
          <>
            <input
              ref={videoInput}
              type="file"
              accept="video/mp4,video/quicktime,video/webm"
              className="hidden"
              onChange={(e) => {
                pickVideo(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <div
              onClick={() => videoInput.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                pickVideo(e.dataTransfer.files?.[0]);
              }}
              className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-blue-400 transition-colors bg-white/40"
            >
              <Cloud className="mx-auto h-8 w-8 text-gray-400 mb-2" />
              {videoFile ? (
                <p className="text-sm text-gray-700 break-all">
                  {videoFile.name}{" "}
                  <span className="text-gray-500">({formatBytes(videoFile.size)})</span>
                </p>
              ) : (
                <>
                  <p className="text-sm text-gray-600">
                    {isEdit && video?.source === "UPLOAD"
                      ? "Replace the video"
                      : "Upload video"}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    MP4, MOV or WebM up to {formatBytes(MAX_VIDEO_BYTES)}
                  </p>
                </>
              )}
            </div>
            {progress !== null && (
              <div className="mt-2">
                <div className="h-1.5 w-full bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 transition-all"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <p className="text-xs text-gray-500 mt-1">Uploading video… {progress}%</p>
              </div>
            )}
          </>
        ) : (
          <Input
            placeholder="https://www.youtube.com/watch?v=…"
            value={externalUrl}
            onChange={(e) => setExternalUrl(e.target.value)}
            className="border-gray-300"
          />
        )}
      </div>

      <div>
        <label className={label}>Description</label>
        <Textarea
          placeholder="A short description of the video"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="border-gray-300 min-h-20"
        />
      </div>

      {/* Thumbnail */}
      <div>
        <label className={label}>Thumbnail</label>
        <input
          ref={thumbInput}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) {
              setThumbnailFile(f);
              setClearThumb(false);
            }
            e.target.value = "";
          }}
        />
        <div className="flex items-center gap-3">
          <div className="h-16 w-28 shrink-0 rounded border border-gray-300 bg-gray-100 overflow-hidden flex items-center justify-center">
            {thumbPreview ? (
              <img src={thumbPreview} alt="" className="h-full w-full object-cover" />
            ) : currentThumb ? (
              <img src={currentThumb} alt="" className="h-full w-full object-cover" />
            ) : (
              <ImageIcon className="h-5 w-5 text-gray-400" />
            )}
          </div>
          <div className="flex flex-col items-start gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => thumbInput.current?.click()}
              className="text-xs border-gray-300 bg-white cursor-pointer"
            >
              {thumbnailFile || hasCustomThumb ? "Change image" : "Upload image"}
            </Button>
            {(thumbnailFile || hasCustomThumb) && (
              <button
                type="button"
                onClick={() => {
                  setThumbnailFile(null);
                  if (hasCustomThumb) setClearThumb(true);
                }}
                className="text-xs text-red-500 hover:text-red-700 flex items-center gap-1 cursor-pointer"
              >
                <X className="h-3 w-3" /> Use automatic thumbnail
              </button>
            )}
            <p className="text-[11px] text-gray-500">
              Optional. Without one, a frame from the video (or YouTube's
              thumbnail) is used.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className={label}>Status</label>
          <Select value={status} onValueChange={(v) => setStatus(v as StudioVideoStatus)}>
            <SelectTrigger className="border-gray-300 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-white">
              <SelectItem value="DRAFT" className="cursor-pointer">Draft</SelectItem>
              <SelectItem value="PUBLISHED" className="cursor-pointer">Published</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className={label}>Display Order</label>
          <Input
            type="number"
            placeholder={isEdit ? "" : "Last"}
            value={displayOrder}
            onChange={(e) => setDisplayOrder(e.target.value)}
            className="border-gray-300"
          />
          <p className="text-[11px] text-gray-500 mt-1">
            Lower numbers appear first. You can also use the arrows in the Studio list.
          </p>
        </div>
      </div>

      <Button
        onClick={handleSubmit}
        disabled={saving}
        className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {saving
          ? progress !== null
            ? `Uploading… ${progress}%`
            : "Saving…"
          : isEdit
            ? "Save Changes"
            : "Upload Video"}
      </Button>
    </div>
  );
}
