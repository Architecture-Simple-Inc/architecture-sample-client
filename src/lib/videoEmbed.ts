/**
 * Work out how to play a From the Studio link. YouTube and Vimeo play in their
 * own iframe player; anything else is assumed to be a direct video file.
 */
export type VideoPlayback =
  | { kind: "youtube"; id: string; embedUrl: string; thumbnailUrl: string }
  | { kind: "vimeo"; id: string; embedUrl: string; thumbnailUrl: null }
  | { kind: "file"; src: string; thumbnailUrl: null };

export function resolvePlayback(url: string): VideoPlayback {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\./, "");

    let youtubeId: string | null = null;
    if (host === "youtu.be") youtubeId = u.pathname.slice(1).split("/")[0];
    if (host === "youtube.com" || host === "youtube-nocookie.com") {
      youtubeId =
        u.searchParams.get("v") ||
        u.pathname.match(/^\/(?:embed|shorts|live)\/([^/?]+)/)?.[1] ||
        null;
    }
    if (youtubeId) {
      return {
        kind: "youtube",
        id: youtubeId,
        embedUrl: `https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0`,
        thumbnailUrl: `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`,
      };
    }

    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const id = u.pathname.match(/(\d{6,})/)?.[1];
      if (id) {
        return {
          kind: "vimeo",
          id,
          embedUrl: `https://player.vimeo.com/video/${id}?autoplay=1`,
          thumbnailUrl: null,
        };
      }
    }
  } catch {
    /* not a URL — fall through and let the <video> element try it */
  }
  return { kind: "file", src: url, thumbnailUrl: null };
}

/** The picture to show on a video card before it is played. */
export function videoThumbnail(video: {
  thumbnailUrl: string | null;
  videoUrl: string;
  source: string;
}): string | null {
  if (video.thumbnailUrl) return video.thumbnailUrl;
  if (video.source === "LINK") return resolvePlayback(video.videoUrl).thumbnailUrl;
  return null;
}

/** 125 -> "2:05" */
export function formatDuration(seconds: number | null | undefined) {
  if (!seconds) return null;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
