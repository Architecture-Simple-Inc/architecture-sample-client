import { useEffect, useRef, useState } from "react";
import { Expand, ImageIcon, Play, Shrink } from "lucide-react";
import { VIDEO_CATEGORY_LABELS, type StudioVideo } from "@/types/catalog";
import {
  formatDuration,
  resolvePlayback,
  videoThumbnail,
} from "@/lib/videoEmbed";

/**
 * A From the Studio video. The play button plays it inside the card; the
 * button in the corner takes the player full screen, and the same button
 * brings it back to the page.
 *
 * Only uploaded videos get that button. YouTube and other embedded players
 * have their own full-screen control, and a second one beside it was a
 * duplicate.
 *
 * iPhone Safari can't take a page element full screen, only a video itself:
 * there the button uses the video's own full screen when it is playing, and
 * otherwise fills the window with the player.
 */
export default function StudioVideoCard({
  video,
  highlighted = false,
}: {
  video: StudioVideo;
  /** Briefly marked, when the visitor arrived here for this video. */
  highlighted?: boolean;
}) {
  const [playing, setPlaying] = useState(false);
  const frame = useRef<HTMLDivElement | null>(null);
  const player = useRef<HTMLVideoElement | null>(null);
  const [isFullScreen, setIsFullScreen] = useState(false);
  /** The window-filling fallback, where the browser has no full screen. */
  const [filling, setFilling] = useState(false);
  const expanded = isFullScreen || filling;

  // While filling the window: Esc leaves, and the page behind doesn't scroll.
  useEffect(() => {
    if (!filling) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFilling(false);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [filling]);

  // Follow the browser's own state, so Esc, the video's native button or any
  // other way out of full screen leaves the corner button showing the right
  // action.
  useEffect(() => {
    const sync = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element };
      const current = document.fullscreenElement ?? doc.webkitFullscreenElement;
      setIsFullScreen(!!current && current === frame.current);
    };
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("webkitfullscreenchange", sync);
    };
  }, []);

  const playback = resolvePlayback(video.videoUrl);
  const thumb = videoThumbnail(video);
  const duration = formatDuration(video.duration);

  const toggleFullScreen = () => {
    if (filling) {
      setFilling(false);
      return;
    }
    if (isFullScreen) {
      const doc = document as Document & { webkitExitFullscreen?: () => void };
      if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
      else doc.webkitExitFullscreen?.();
      return;
    }
    setPlaying(true);
    const el = frame.current as
      (HTMLDivElement & { webkitRequestFullscreen?: () => void }) | null;
    // Must run inside the click itself; browsers refuse full screen otherwise.
    if (el?.requestFullscreen) {
      el.requestFullscreen().catch(() => setFilling(true));
      return;
    }
    if (el?.webkitRequestFullscreen) {
      el.webkitRequestFullscreen();
      return;
    }
    // iPhone: the video's own full screen if it is already on the page,
    // otherwise fill the window.
    const video = player.current as
      (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (video?.webkitEnterFullscreen) {
      try {
        video.webkitEnterFullscreen();
        return;
      } catch {
        // Not ready yet: fall through.
      }
    }
    setFilling(true);
  };

  return (
    <article
      id={`studio-video-${video.id}`}
      className={`rounded-xl border bg-white flex flex-col overflow-hidden scroll-mt-24 transition-shadow duration-500 ${
        highlighted
          ? "border-black ring-2 ring-black/80 shadow-xl"
          : "border-gray-300"
      }`}
    >
      <div
        ref={frame}
        className={`bg-black overflow-hidden ${
          filling ? "fixed inset-0 z-[200]" : "relative aspect-video"
        }`}
      >
        {playing ? (
          playback.kind === "file" ? (
            <video
              ref={player}
              src={playback.src}
              controls
              autoPlay
              playsInline
              className="h-full w-full object-contain bg-black"
            />
          ) : (
            <iframe
              src={playback.embedUrl}
              title={video.title}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              className="h-full w-full"
            />
          )
        ) : (
          <button
            type="button"
            onClick={() => setPlaying(true)}
            aria-label={`Play ${video.title}`}
            className="group absolute inset-0 cursor-pointer"
          >
            {thumb ? (
              <img
                src={thumb}
                alt=""
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center bg-gray-900">
                <ImageIcon className="h-8 w-8 text-gray-600" />
              </div>
            )}
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition-transform group-hover:scale-110">
                <Play className="h-7 w-7 translate-x-0.5 fill-white" />
              </span>
            </span>
            {duration && (
              <span className="absolute bottom-2 left-2 bg-black/70 text-white text-[11px] px-1.5 py-0.5 rounded">
                {duration}
              </span>
            )}
          </button>
        )}

        <span className="pointer-events-none absolute top-2 right-2 rounded-md bg-black text-white text-[11px] font-medium px-2 py-1">
          {VIDEO_CATEGORY_LABELS[video.category]}
        </span>

        {playback.kind === "file" && (
          <button
            type="button"
            onClick={toggleFullScreen}
            aria-label={
              expanded ? "Exit full screen" : `Play ${video.title} full screen`
            }
            title={expanded ? "Exit full screen" : "Full screen"}
            className="absolute bottom-2 right-2 z-10 rounded bg-black/55 p-1.5 text-white hover:bg-black/80 cursor-pointer"
          >
            {expanded ? (
              <Shrink className="h-4 w-4" />
            ) : (
              <Expand className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      <div className="flex items-start justify-between gap-3 px-3 py-2 text-sm">
        <h2 className="text-gray-800 line-clamp-2" title={video.title}>
          {video.title}
        </h2>
        <span className="shrink-0 text-gray-600 text-xs pt-0.5">
          Uploaded:{" "}
          {new Date(video.uploadDate).toLocaleDateString("en-US", {
            month: "2-digit",
            day: "2-digit",
            year: "2-digit",
          })}
        </span>
      </div>
      {/* Three lines at most. The padding sits on the wrapper: inside the
          clamped paragraph it let a sliver of a fourth line show through. */}
      {video.description && (
        <div className="px-3 pb-3 -mt-1">
          <p className="text-xs text-gray-600 line-clamp-3">
            {video.description}
          </p>
        </div>
      )}
    </article>
  );
}
