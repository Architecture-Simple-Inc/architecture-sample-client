import { Link } from "react-router-dom";
import type { PublicPromotion } from "@/types/promotion";
import { projectImageUrl } from "@/utils/projectImage";
import { formatUsd } from "@/lib/catalogUpload";

const KIND_LABEL = {
  ARCHITECTURAL: "Architectural Special",
  SHOP: "Shop Promotion",
} as const;

type Layout = "responsive" | "desktop" | "mobile";

/** "$80 $64" for Shop promotions, the offer in words otherwise. */
function OfferLine({ promotion }: { promotion: PublicPromotion }) {
  const { offer } = promotion;
  if (
    promotion.type === "SHOP" &&
    offer.regularPrice !== null &&
    offer.promotionalPrice !== null
  ) {
    return (
      <p className="text-xs text-gray-700">
        <span className="line-through text-gray-400 mr-1.5">
          USD {formatUsd(offer.regularPrice)}
        </span>
        USD {formatUsd(offer.promotionalPrice)}
      </p>
    );
  }
  return <p className="text-xs text-gray-700">{offer.summary}</p>;
}

function Actions({
  promotion,
  interactive,
}: {
  promotion: PublicPromotion;
  interactive: boolean;
}) {
  const button =
    "text-xs border border-black px-3 py-1 hover:bg-black hover:text-white transition-colors";
  const details = "text-[11px] text-gray-500 underline underline-offset-2 hover:text-black";
  if (!interactive) {
    return (
      <div className="flex items-center gap-3 mt-2">
        <span className={button}>{promotion.ctaLabel}</span>
        <span className={details}>View Offer Details</span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-3 mt-2">
      <Link to={promotion.ctaUrl} className={button}>
        {promotion.ctaLabel}
      </Link>
      <Link to={promotion.detailsUrl} className={details}>
        View Offer Details
      </Link>
    </div>
  );
}

function DesktopCard({
  promotion,
  interactive,
}: {
  promotion: PublicPromotion;
  interactive: boolean;
}) {
  const image = promotion.image;
  const fallback = promotion.product?.imageUrl;
  return (
    <div className="w-80 bg-white/95 backdrop-blur-sm shadow-lg border border-gray-200">
      {image ? (
        <img
          src={projectImageUrl(image.url, 640, image.crop?.wide)}
          alt=""
          className="w-full aspect-video object-cover"
        />
      ) : fallback ? (
        <img src={fallback} alt="" className="w-full aspect-video object-cover" />
      ) : null}
      <div className="p-3">
        <p className="text-[10px] uppercase tracking-wider text-gray-500">
          {KIND_LABEL[promotion.type]}
        </p>
        <p className="text-sm text-gray-900">{promotion.title}</p>
        <p className="text-xs text-gray-600 mt-0.5 line-clamp-2">
          {promotion.description}
        </p>
        <div className="mt-1">
          <OfferLine promotion={promotion} />
        </div>
        <Actions promotion={promotion} interactive={interactive} />
      </div>
    </div>
  );
}

function MobileCard({
  promotion,
  interactive,
}: {
  promotion: PublicPromotion;
  interactive: boolean;
}) {
  const image = promotion.image;
  const thumb = image
    ? projectImageUrl(image.url, 240, image.crop?.tall)
    : promotion.product?.imageUrl;
  return (
    <div className="w-[min(18rem,calc(100vw-2rem))] bg-white/95 backdrop-blur-sm shadow-lg border border-gray-200 flex gap-3 p-3">
      {thumb && (
        <img
          src={thumb}
          alt=""
          className="h-20 w-20 shrink-0 object-cover border border-gray-200"
        />
      )}
      <div className="flex min-w-0 flex-col justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-gray-500">
            {KIND_LABEL[promotion.type]}
          </p>
          <p className="text-sm text-gray-900 line-clamp-2">{promotion.title}</p>
          <OfferLine promotion={promotion} />
        </div>
        <Actions promotion={promotion} interactive={interactive} />
      </div>
    </div>
  );
}

/**
 * The homepage promotional space's card. Deliberately the same weight as the
 * featured Shop item it replaces — a small card in the corner, never a banner
 * or pop-up — so the architecture stays the subject of the page.
 *
 * `layout` forces one variant for the admin preview; the homepage uses
 * "responsive". `interactive={false}` renders the buttons as plain text so a
 * preview can't navigate away from the editor.
 */
export default function PromotionCard({
  promotion,
  layout = "responsive",
  interactive = true,
}: {
  promotion: PublicPromotion;
  layout?: Layout;
  interactive?: boolean;
}) {
  if (layout === "desktop")
    return <DesktopCard promotion={promotion} interactive={interactive} />;
  if (layout === "mobile")
    return <MobileCard promotion={promotion} interactive={interactive} />;
  return (
    <>
      <div className="hidden md:block">
        <DesktopCard promotion={promotion} interactive={interactive} />
      </div>
      <div className="md:hidden">
        <MobileCard promotion={promotion} interactive={interactive} />
      </div>
    </>
  );
}
