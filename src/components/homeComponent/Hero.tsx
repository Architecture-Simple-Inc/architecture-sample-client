import { useEffect, useState, useCallback, useRef } from "react";
// import HeroSocialMedia from "./HeroSocialMedia";
// import { HashLoader } from "react-spinners";
import { useGetAllMediaQuery } from "@/redux/features/Media/mediaApi";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "../ui/button";
import ProjectPhoto from "@/components/Common/ProjectPhoto";
import { toProjectImages, type ProjectImage } from "@/utils/projectImage";
import HomepagePromotionSlot from "@/components/promotions/HomepagePromotionSlot";
import { useGetHomeStudioVideoQuery } from "@/redux/api/catalogApi";
import FullscreenVideoPlayer, {
  type FullscreenVideoPlayerHandle,
} from "@/components/catalog/FullscreenVideoPlayer";
import { videoThumbnail } from "@/lib/videoEmbed";

/**
 * The hero takes exactly the height the layout has left below the navbar —
 * no viewport arithmetic, so it stays flush whatever the navbar does and
 * leaves no band of background under the photo.
 *
 * How a photo meets that shape is not decided here either: ProjectPhoto
 * compares the two and either crops to fill or fits the photo whole against a
 * blurred enlargement of itself, so an upload that is nothing like the hero's
 * shape does not arrive as a magnified detail of itself.
 */
const HERO_FILL = "flex-1 w-full";

/**
 * On a phone the hero is pushed 3rem past the height the layout gives it, so
 * the photo runs beyond the bottom edge of the screen rather than ending level
 * with it.
 *
 * The overshoot leaves the page slightly scrollable, and that is the whole
 * mechanism: Safari retracts its address bar only on a scroll, and only once it
 * retracts does page content reach the strip the bar was covering. A hero sized
 * to exactly what is visible can never fill that strip — the bar never moves,
 * so the band below the photo stays whatever colour the document canvas is.
 *
 * The scrollbar this creates is hidden while this page is open; see the effect
 * below. Scrolling still works, there is simply no bar drawn for a page with
 * nothing under the fold.
 *
 * `max-md:` keeps it to small screens; a desktop hero still ends exactly at the
 * fold. The 4rem is the navbar (`h-16`).
 */
const HERO_MOBILE_OVERSHOOT = "max-md:min-h-[calc(100lvh_-_4rem_+_3rem)]";

/** Shown only until the first featured project is published. */
const FALLBACK_IMAGE: ProjectImage = {
  url: "https://images.unsplash.com/photo-1449034446853-66c86144b0ad?ixlib=rb-4.0.3&auto=format&fit=crop&w=2400&q=80",
};

const detailPathFor = (media: any): string | null => {
  if (!media?.id) return null;
  switch (media.contentType) {
    case "NEWS":
    case "ARTICLE":
      return `/newsFeed/${media.id}`;
    case "WORLD_PROJECT":
    case "PORTFOLIO":
      return `/world-project/${media.id}`;
    default:
      return null;
  }
};

function Hero() {
  const navigate = useNavigate();

  const { data, isLoading: mediaLoading } = useGetAllMediaQuery({});
  // A From the Studio video put on the home page takes the hero: its chosen
  // frame fills it, and the whole picture leads to the video.
  const { data: studioRes, isLoading: studioLoading } = useGetHomeStudioVideoQuery();
  const studio = studioRes?.data ?? null;
  const isLoading = mediaLoading || studioLoading;
  const player = useRef<FullscreenVideoPlayerHandle | null>(null);

  // Get active home hero media — any type with isFeatured=true, fallback to HOME_HERO
  const latestMedia: any = data?.data?.length
    ? [...data.data]
        .filter((item: any) => item.isFeatured)
        .sort((a: any, b: any) => {
          return (
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        })[0] || null
    : null;

  // Carousel state for multi-image projects
  const images: ProjectImage[] = studio?.homeFrameUrl
    ? [{ url: studio.homeFrameUrl }]
    : toProjectImages(latestMedia?.assets);
  const hasMultipleImages = images.length > 1;
  const [currentSlide, setCurrentSlide] = useState(0);

  // Auto-advance carousel
  useEffect(() => {
    if (!hasMultipleImages) return;
    const interval = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % images.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [hasMultipleImages, images.length]);

  // Reset slide when media changes
  useEffect(() => {
    setCurrentSlide(0);
  }, [latestMedia?.id, studio?.id]);

  const goToPrev = useCallback(() => {
    setCurrentSlide((prev) => (prev - 1 + images.length) % images.length);
  }, [images.length]);

  const goToNext = useCallback(() => {
    setCurrentSlide((prev) => (prev + 1) % images.length);
  }, [images.length]);

  /**
   * The white sliver along the bottom edge on iPhone.
   *
   * It is not a gap in the page, and no amount of page height closes it. The
   * band around the home indicator, and the ground behind Safari's own
   * toolbar, are painted from the *document's* background colour rather than
   * from whatever the page rendered at that position — and with none set, that
   * colour is white. Android has no such chrome, which is why it never showed
   * the band.
   *
   * The hero used to be stretched past the bottom of the screen to cover it,
   * which did not work for that reason and left the page permanently
   * scrollable as its only effect. So: the photo cannot reach that strip, only
   * a colour can. Black is the one that disappears against a full-bleed
   * photograph, the way a letterbox does.
   *
   * But only while there is a photograph to disappear against. Until the hero
   * loads, the page is the site's white grid and the same black covered the
   * whole screen — a wait that read as a crash rather than as loading. So the
   * canvas follows what the hero is showing: white under the grid and the
   * spinner, black under the photo. Either way it reaches the bottom edge, so
   * neither state leaves a strip that disagrees with the page above it.
   *
   * Set on the element and undone on the way out rather than written into the
   * stylesheet: every other page is a white document, where the default is
   * already right and a black canvas would be the bug.
   */
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.style.backgroundColor;
    root.style.backgroundColor = isLoading ? "#ffffff" : "#000000";
    return () => {
      root.style.backgroundColor = previous;
    };
  }, [isLoading]);

  /**
   * Hide the page's scrollbar for as long as this page is open.
   *
   * The overshoot above makes the page taller than the screen on purpose, to
   * buy the scroll that makes Safari retract its bar. Nothing lives below the
   * fold, though, so the scrollbar that comes with the extra height points at
   * nothing. Only the bar is hidden — the scrolling it advertises has to keep
   * working, since that is what the whole arrangement rests on.
   *
   * A class rather than inline style, because hiding a scrollbar needs a
   * pseudo-element rule (see index.css), and removed on the way out: every
   * other page has real content down there.
   */
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add("hero-no-scrollbar");
    return () => root.classList.remove("hero-no-scrollbar");
  }, []);

  // const toggleMenu = () => {
  //   setIsMenuOpen(!isMenuOpen);
  // };

  // A body-scroll lock keyed to a local `isMenuOpen` used to live here, but the
  // state had no setter — it was permanently false, so the effect only ever
  // wrote an empty overflow to `document.body` on each mount and unmount of the
  // home page. Touching global document state on every navigation for no gain
  // is worth not doing, so it is gone; the menu that needs the lock owns it.

  // The hero used to lock body scroll on mount. The layout now sizes the page
  // to the viewport on its own, so the lock earned nothing and only risked
  // stranding content out of reach — e.g. on a short landscape phone.

  if (isLoading) {
    return (
      // <div className="flex items-center justify-center min-h-screen">
      //   <HashLoader size={50} color="#000" />
      // </div>
      <div className={`flex justify-center items-center ${HERO_FILL}`}>
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-black"></div>
      </div>
    );
  }

  const slides: ProjectImage[] = images.length > 0 ? images : [FALLBACK_IMAGE];

  const detailPath = detailPathFor(latestMedia);
  // Opens the video's card on From the Studio, on whichever page it is.
  const studioPath = studio ? `/from-the-studio?video=${studio.id}` : null;

  return (
    <div
      className={`relative overflow-hidden ${HERO_FILL} ${HERO_MOBILE_OVERSHOOT}`}
    >
      {/* With a studio video on the home page, anywhere on the picture opens
          it on From the Studio. A real button under the content, so it can
          be reached and named by keyboard and screen reader. */}
      {studio && studioPath && (
        <button
          type="button"
          onClick={() => navigate(studioPath)}
          aria-label={`Open ${studio.title} on From the Studio`}
          className="absolute inset-0 z-[2] cursor-pointer"
        />
      )}
      {/* Background photos with transition. Real <img> elements rather than
          CSS `background-image` so each one carries a `srcset` — a background
          can only ever name a single file, which is what left the hero
          upscaling one mid-size render on large displays.

          Filling this box, not pinned to the screen. A `fixed` photo was tried
          here to reach under Safari's bar without the page growing: it cannot.
          Safari lays fixed elements out inside the viewport the bar leaves,
          so the picture stopped in exactly the same place — the height has to
          come from the page, and the page has to be able to scroll. */}
      {slides.map((image, index) => (
        <ProjectPhoto
          key={image.url}
          image={image}
          alt={latestMedia?.title || "Featured project"}
          sizes="100vw"
          priority={index === 0}
          className="absolute inset-0 transition-opacity duration-1000 ease-in-out"
          style={{
            opacity: index === currentSlide ? 1 : 0,
            zIndex: index === currentSlide ? 1 : 0,
          }}
        />
      ))}

      {/* Carousel Controls */}
      {hasMultipleImages && (
        <>
          <button
            onClick={goToPrev}
            className="absolute left-4 top-1/2 -translate-y-1/2 z-[5] bg-white/20 hover:bg-white/40 backdrop-blur-sm text-white rounded-full w-10 h-10 flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronLeft size={20} />
          </button>
          <button
            onClick={goToNext}
            className="absolute right-4 top-1/2 -translate-y-1/2 z-[5] bg-white/20 hover:bg-white/40 backdrop-blur-sm text-white rounded-full w-10 h-10 flex items-center justify-center transition-colors cursor-pointer"
          >
            <ChevronRight size={20} />
          </button>
        </>
      )}

      {/* A studio video: "Studio Feature" card in the top-left corner, in
          place of the project's name and credits. */}
      {studio && (
        <>
          <div className="absolute top-0 left-0 right-0 h-48 z-[3] bg-gradient-to-b from-black/60 to-transparent pointer-events-none" />
          <div className="absolute z-20 top-3 left-4 md:left-6 w-[min(20rem,calc(100vw-2rem))] bg-white/95 backdrop-blur-sm shadow-lg border border-gray-200 flex gap-3 p-3">
            {(videoThumbnail(studio) || studio.homeFrameUrl) && (
              <img
                src={videoThumbnail(studio) || studio.homeFrameUrl || ""}
                alt=""
                className="h-20 w-20 shrink-0 object-cover border border-gray-200"
              />
            )}
            <div className="flex min-w-0 flex-col justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-gray-500">
                  Studio Feature
                </p>
                <p className="text-sm text-gray-900 line-clamp-2">{studio.title}</p>
              </div>
              <button
                type="button"
                onClick={() => player.current?.open()}
                className="self-start mt-1 text-xs border border-black px-3 py-1 hover:bg-black hover:text-white transition-colors cursor-pointer"
              >
                Watch Video
              </button>
            </div>
          </div>
          <FullscreenVideoPlayer ref={player} video={studio} />
        </>
      )}

      {/* Hero content. The wrapper spans the screen, so it is made
          click-through — only the title line below re-enables pointer events,
          leaving the rest of the image to open the project. */}
      {!studio && (
      <div className="relative z-10 flex h-full justify-center md:justify-start px-4 md:px-6 pointer-events-none">
        <div className="text-left text-white max-w-4xl w-full">
          <div
            className="absolute top-0 left-0 right-0 h-48
        bg-gradient-to-b
        from-black/60
        to-transparent"
          />

          <h1 className="mt-3 text-[14px] md:text-base mix-blend-difference text-white pointer-events-auto">
            Project Name: {latestMedia?.title || ""}
          </h1>

          {/* A portfolio entry has no architect field at all, so the label
              would sit over the photo with nothing after it. Same for a missing
              photo credit — an unanswered label reads as a mistake. The lines
              below simply close up when one is absent. */}
          {latestMedia?.architect?.trim() && (
            <p className="text-[14px] md:text-base mix-blend-difference text-white">
              Architect: {latestMedia.architect}
            </p>
          )}

          {latestMedia?.photographer?.trim() && (
            <p className="text-[14px] md:text-base mix-blend-difference text-white">
              Photographer: {latestMedia.photographer}
            </p>
          )}

          {detailPath && (
            <Button
              type="button"
              onClick={() => navigate(detailPath)}
              aria-label={`Read more about ${latestMedia?.title || "this project"}`}
              className="absolute top-[4px] right-2 md:right-12 text-[14px] md:text-base pointer-events-auto cursor-pointer"
            >
              Read more
            </Button>
          )}
        </div>
      </div>
      )}

      {/* The homepage promotional space: a featured promotion, when there is
          one. */}
      <HomepagePromotionSlot />
    </div>
  );
}

export default Hero;
