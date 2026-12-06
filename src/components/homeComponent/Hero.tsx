import { useEffect, useState, useCallback, useRef, useSyncExternalStore } from "react";
import HeroFeatureItem, { HERO_BAND, heroItemButton } from "./HeroFeatureItem";
// import HeroSocialMedia from "./HeroSocialMedia";
// import { HashLoader } from "react-spinners";
import { useGetAllMediaQuery } from "@/redux/features/Media/mediaApi";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import ProjectPhoto from "@/components/Common/ProjectPhoto";
import { toProjectImages, type ProjectImage } from "@/utils/projectImage";
import HomepagePromotionSlot from "@/components/promotions/HomepagePromotionSlot";
import { useGetHomeStudioVideoQuery } from "@/redux/api/catalogApi";
import { useGetFeaturedPromotionQuery } from "@/redux/api/promotionApi";
import FullscreenVideoPlayer, {
  type FullscreenVideoPlayerHandle,
} from "@/components/catalog/FullscreenVideoPlayer";
import { videoThumbnail } from "@/lib/videoEmbed";
import type { HomeImage, HomeImagesSummary } from "@/types/homeImages";

/** `md` and up: the desktop homepage image; below it, the mobile one. */
const WIDE_QUERY = "(min-width: 768px)";
const subscribeWide = (onChange: () => void) => {
  const mql = window.matchMedia(WIDE_QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
};
const useIsWide = () =>
  useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE_QUERY).matches,
    () => true,
  );

/** A homepage image as ProjectPhoto takes it: its crop applies whatever the frame. */
const fromHomeImage = (image: HomeImage): ProjectImage => ({
  url: image.url,
  width: image.width,
  height: image.height,
  crop: image.crop ? { wide: image.crop, tall: image.crop } : null,
});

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

  // Only featured items, asked for by the server: picking them out of an
  // unfiltered (paged) list misses any beyond the first page.
  const { data, isLoading: mediaLoading } = useGetAllMediaQuery({
    featured: "true",
    limit: 50,
  });
  // A From the Studio video put on the home page takes the hero: its chosen
  // frame fills it, and the whole picture leads to the video.
  const { data: studioRes, isLoading: studioLoading } =
    useGetHomeStudioVideoQuery();
  const { data: featuredPromotion } = useGetFeaturedPromotionQuery();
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

  // A featured project shows its homepage images — the desktop one on wide
  // screens, the mobile one on phones — which are the ones checked against
  // the homepage image requirements before it could be featured. Not a
  // carousel of every photo: the others were never checked. (With no
  // homepage images chosen, these are the cover photo and its crops; only a
  // project with no photos at all falls through to its assets.)
  const isWide = useIsWide();
  const homeImages: HomeImagesSummary | null = latestMedia?.homeImages ?? null;
  const homeImage = homeImages
    ? (isWide ? homeImages.desktop.image : homeImages.mobile.image) ??
      homeImages.desktop.image ??
      homeImages.mobile.image
    : null;

  // Carousel state for multi-image projects
  const images: ProjectImage[] = studio?.homeFrameUrl
    ? [{ url: studio.homeFrameUrl }]
    : homeImage
      ? [fromHomeImage(homeImage)]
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
  // A studio video or a promotion on the home page: the gray band shows.
  const hasFeature = !!studio || !!featuredPromotion;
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

      {/* The top of the picture.
          - Something featured (a studio video and/or a promotion): a flat,
            see-through gray band, with the featured items in its top-left.
          - Nothing featured: no band and nothing on the left.
          - Either way, a project or portfolio on the picture has its title
            and "Read more" in the top-right.
          The band is click-through, so the picture under it still opens;
          only its items take clicks.

          Pinned under the navbar (h-16) rather than riding on the photo: on a
          phone the page scrolls a little (see HERO_MOBILE_OVERSHOOT), and a
          band inside the photo slid up under the navbar with it. Now the
          navbar and the band stay put and only the picture moves. */}
      <div
        className={`fixed inset-x-0 top-16 z-20 pointer-events-none ${
          hasFeature ? `${HERO_BAND} pb-8 md:pb-10` : ""
        }`}
      >
        <div className="flex items-start justify-between gap-3 px-3 py-2.5 md:px-6 md:py-3">
          {hasFeature && (
            <div className="flex min-w-0 flex-col gap-2 md:flex-row md:items-center md:gap-8">
              {studio && (
                <HeroFeatureItem
                  image={videoThumbnail(studio) || studio.homeFrameUrl}
                  label="Studio Feature"
                  title={studio.title}
                  className="md:max-w-[24rem]"
                  action={
                    <button
                      type="button"
                      onClick={() => player.current?.open()}
                      className={heroItemButton}
                    >
                      Watch Video
                    </button>
                  }
                />
              )}
              {/* The homepage promotional space: the featured promotion. */}
              <HomepagePromotionSlot
                className={`md:max-w-[26rem] ${studio ? "md:border-l md:border-black/15 md:pl-8" : ""}`}
              />
            </div>
          )}
          {!studio && latestMedia?.title && (
            <div className="ml-auto flex max-w-[45%] md:max-w-sm shrink-0 flex-col items-end gap-[0.5px] text-right">
              <h1
                className={`pointer-events-auto text-[12px] md:text-[16px] font-medium leading-snug line-clamp-2 ${
                  hasFeature
                    ? "text-black"
                    : "text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.6)]"
                }`}
              >
                {latestMedia.title}
              </h1>
              {/* Text only, slightly bold: dark on the band, white (with
                  a soft shadow) straight on the photo. */}
              {detailPath && (
                <button
                  type="button"
                  onClick={() => navigate(detailPath)}
                  aria-label={`Read more about ${latestMedia.title}`}
                  className={`pointer-events-auto cursor-pointer text-[13px] md:text-[15px] font-semibold underline-offset-4 hover:underline ${
                    hasFeature
                      ? "text-black"
                      : "text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.6)]"
                  }`}
                >
                  Read more
                </button>
              )}
            </div>
          )}
        </div>
      </div>
      {studio && <FullscreenVideoPlayer ref={player} video={studio} />}
    </div>
  );
}

export default Hero;
