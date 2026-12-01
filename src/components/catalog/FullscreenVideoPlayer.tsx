import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { X } from "lucide-react";
import type { StudioVideo } from "@/types/catalog";
import { resolvePlayback } from "@/lib/videoEmbed";

export interface FullscreenVideoPlayerHandle {
  /** Call from the click itself: browsers only allow full screen from one. */
  open: () => void;
}

type FullscreenElement = HTMLDivElement & { webkitRequestFullscreen?: () => void };
type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element;
  webkitExitFullscreen?: () => void;
};

/**
 * Plays a From the Studio video full screen, as the full-screen button on a
 * From the Studio card does. Where a browser cannot take an element full
 * screen (iPhone Safari), it fills the window instead. Leaving full screen,
 * Esc or the close button stops the video.
 */
const FullscreenVideoPlayer = forwardRef<FullscreenVideoPlayerHandle, { video: StudioVideo }>(
  ({ video }, ref) => {
    const box = useRef<FullscreenElement | null>(null);
    const [active, setActive] = useState(false);

    const close = useCallback(() => {
      const doc = document as FullscreenDocument;
      if (document.fullscreenElement ?? doc.webkitFullscreenElement) {
        if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
        else doc.webkitExitFullscreen?.();
      }
      setActive(false);
    }, []);

    useImperativeHandle(ref, () => ({
      open() {
        setActive(true);
        const el = box.current;
        if (el?.requestFullscreen) el.requestFullscreen().catch(() => {});
        else el?.webkitRequestFullscreen?.();
      },
    }));

    // Leaving full screen by any route (Esc, the browser's own control)
    // closes the player rather than leaving it filling the window.
    useEffect(() => {
      const sync = () => {
        const doc = document as FullscreenDocument;
        if (!(document.fullscreenElement ?? doc.webkitFullscreenElement)) setActive(false);
      };
      document.addEventListener("fullscreenchange", sync);
      document.addEventListener("webkitfullscreenchange", sync);
      return () => {
        document.removeEventListener("fullscreenchange", sync);
        document.removeEventListener("webkitfullscreenchange", sync);
      };
    }, []);

    // Esc for the window-filling fallback, where the browser has no full
    // screen of its own to leave.
    useEffect(() => {
      if (!active) return;
      const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    }, [active, close]);

    const playback = resolvePlayback(video.videoUrl);

    return (
      <div
        ref={box}
        role="dialog"
        aria-modal={active}
        aria-label={video.title}
        aria-hidden={!active}
        onClick={(e) => e.stopPropagation()}
        className={`fixed inset-0 z-[200] bg-black flex items-center justify-center ${
          active ? "" : "invisible pointer-events-none"
        }`}
      >
        {active &&
          (playback.kind === "file" ? (
            <video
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
          ))}
        {active && (
          <button
            type="button"
            onClick={close}
            aria-label="Close video"
            className="absolute top-4 right-4 z-10 rounded-full bg-black/60 p-2 text-white hover:bg-black/80 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>
    );
  },
);
FullscreenVideoPlayer.displayName = "FullscreenVideoPlayer";

export default FullscreenVideoPlayer;
