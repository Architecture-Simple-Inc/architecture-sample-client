import { useState } from "react";
import { Link } from "react-router-dom";
import type { PublicPromotion } from "@/types/promotion";
import { projectImageUrl } from "@/utils/projectImage";
import { formatUsd } from "@/lib/catalogUpload";
import HeroCornerCard, {
  heroCardButton,
  heroCardLink,
} from "@/components/homeComponent/HeroCornerCard";
import OfferDetailsOverlay from "./OfferDetailsOverlay";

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
      <p className="text-sm text-gray-800">
        <span className="line-through text-gray-400 mr-1.5">
          USD {formatUsd(offer.regularPrice)}
        </span>
        USD {formatUsd(offer.promotionalPrice)}
      </p>
    );
  }
  return <p className="text-sm text-gray-800">{offer.summary}</p>;
}

/**
 * The homepage promotional space's card, in the Studio Feature's design:
 * photo in the left corner, words beside it. A small card in the corner,
 * never a banner or pop-up, so the architecture stays the subject of the
 * page. "View Offer Details" opens the terms over the page.
 *
 * `layout="mobile"` narrows it for the admin preview; the homepage uses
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
  const [detailsOpen, setDetailsOpen] = useState(false);
  const image = promotion.image
    ? projectImageUrl(promotion.image.url, 320, promotion.image.crop?.tall)
    : promotion.product?.imageUrl;

  return (
    <>
      <HeroCornerCard
        image={image}
        label={KIND_LABEL[promotion.type]}
        title={promotion.title}
        className={layout === "mobile" ? "!w-[20rem]" : ""}
      >
        {promotion.description && (
          <p className="hidden md:block text-[13px] text-gray-600 mt-0.5 line-clamp-2">
            {promotion.description}
          </p>
        )}
        <div className="mt-1">
          <OfferLine promotion={promotion} />
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2.5">
          {interactive ? (
            <>
              <Link to={promotion.ctaUrl} className={heroCardButton}>
                {promotion.ctaLabel}
              </Link>
              <button
                type="button"
                onClick={() => setDetailsOpen(true)}
                className={heroCardLink}
              >
                View Offer Details
              </button>
            </>
          ) : (
            <>
              <span className={heroCardButton}>{promotion.ctaLabel}</span>
              <span className={heroCardLink}>View Offer Details</span>
            </>
          )}
        </div>
      </HeroCornerCard>
      {interactive && (
        <OfferDetailsOverlay
          code={promotion.code}
          open={detailsOpen}
          onOpenChange={setDetailsOpen}
        />
      )}
    </>
  );
}
