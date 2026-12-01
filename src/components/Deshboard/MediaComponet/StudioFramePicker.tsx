import { useEffect, useRef, useState } from "react";
import { CheckCircle, ChevronLeft, ChevronRight } from "lucide-react";
import type { StudioVideo } from "@/types/catalog";
import { resolvePlayback } from "@/lib/videoEmbed";

export interface FrameChoice {
  /** An uploaded video: the second to take the frame from. */
  frameTime?: number;
  /** A linked video: one of the pictures it offers. */
  frameUrl?: string;
}

/**
 * The pictures a linked video offers: its own thumbnail and, for YouTube,
 * the frames YouTube makes. Must match `linkFrameOptions` on the server,
 * which refuses anything else.
 */
function linkFrameOptions(video: Pick<StudioVideo, "videoUrl" | "thumbnailUrl">): string[] {
  const options: string[] = [];
  if (video.thumbnailUrl) options.push(video.thumbnailUrl);
  const playback = resolvePlayback(video.videoUrl);
  if (playback.kind === "youtube") {
    for (const name of ["maxresdefault", "hqdefault", "hq1", "hq2", "hq3"]) {
      options.push(`https://img.youtube.com/vi/${playback.id}/${name}.jpg`);
    }
  }
  return options;
}

const isUpload = (video: StudioVideo) => video.source === "UPLOAD" && !!video.videoPublicId;

const clock = (s: number) =>
  `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;

/** Pick the frame of a From the Studio video the home page shows. */
export default function StudioFramePicker({
  video,
  value,
  onChange,
}: {
  video: StudioVideo;
  value: FrameChoice;
  onChange: (choice: FrameChoice) => void;
}) {
  if (isUpload(video)) {
    return <UploadFrame video={video} value={value} onChange={onChange} />;
  }
  return <LinkFrames video={video} value={value} onChange={onChange} />;
}

/** An upload: scrub through the video itself and stop on the frame wanted. */
function UploadFrame({
  video,
  value,
  onChange,
}: {
  video: StudioVideo;
  value: FrameChoice;
  onChange: (choice: FrameChoice) => void;
}) {
  const player = useRef<HTMLVideoElement | null>(null);
  const [duration, setDuration] = useState(video.duration ?? 0);
  const time = value.frameTime ?? 0;

  const seek = (t: number) => {
    const end = duration > 0 ? duration - 0.05 : t;
    const next = Math.round(Math.min(Math.max(t, 0), end) * 10) / 10;
    onChange({ frameTime: next });
    if (player.current) player.current.currentTime = next;
  };

  // Start on the frame already chosen, or a second in (the first frame is
  // often black).
  useEffect(() => {
    if (value.frameTime === undefined) onChange({ frameTime: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-3">
      <video
        ref={player}
        src={video.videoUrl}
        muted
        playsInline
        preload="auto"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
          e.currentTarget.currentTime = time;
        }}
        className="w-full aspect-video rounded-lg bg-black object-contain"
      />
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => seek(time - 0.5)}
          aria-label="Half a second back"
          className="rounded border border-gray-300 p-1.5 hover:bg-gray-50 cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        <input
          type="range"
          min={0}
          max={duration || 1}
          step={0.1}
          value={time}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label="Frame"
          className="flex-1 accent-gray-900 cursor-pointer"
        />
        <button
          type="button"
          onClick={() => seek(time + 0.5)}
          aria-label="Half a second forward"
          className="rounded border border-gray-300 p-1.5 hover:bg-gray-50 cursor-pointer"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
        <span className="w-24 text-right text-xs tabular-nums text-gray-600">
          {clock(time)} / {clock(duration)}
        </span>
      </div>
      <p className="text-[11px] text-gray-500">
        Drag to the frame you want on the home page. The picture above is exactly what the home
        page will show.
      </p>
    </div>
  );
}

/** A link: choose among the pictures the video offers. */
function LinkFrames({
  video,
  value,
  onChange,
}: {
  video: StudioVideo;
  value: FrameChoice;
  onChange: (choice: FrameChoice) => void;
}) {
  const [broken, setBroken] = useState<string[]>([]);
  const options = linkFrameOptions(video).filter((u) => !broken.includes(u));

  if (!options.length) {
    return (
      <p className="text-sm text-gray-600 rounded-lg border border-dashed border-gray-300 p-4">
        This video is a link to another site, so frames can't be taken from it. Add a thumbnail to
        it in the Studio list, then choose it here.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {options.map((url) => {
          const selected = value.frameUrl === url;
          return (
            <button
              key={url}
              type="button"
              onClick={() => onChange({ frameUrl: url })}
              className={`relative aspect-video overflow-hidden rounded-lg border-2 bg-black cursor-pointer ${
                selected ? "border-blue-600" : "border-transparent hover:border-gray-300"
              }`}
            >
              <img
                src={url}
                alt=""
                className="h-full w-full object-cover"
                // YouTube answers a missing size with a small grey stand-in.
                onLoad={(e) => {
                  if (e.currentTarget.naturalWidth <= 120) setBroken((b) => [...b, url]);
                }}
                onError={() => setBroken((b) => [...b, url])}
              />
              {selected && (
                <CheckCircle className="absolute top-1.5 right-1.5 h-5 w-5 text-white drop-shadow fill-blue-600" />
              )}
            </button>
          );
        })}
      </div>
      <p className="text-[11px] text-gray-500">
        A linked video plays on another site, so these are the pictures it offers. For any frame you
        like, upload the video instead.
      </p>
    </div>
  );
}
