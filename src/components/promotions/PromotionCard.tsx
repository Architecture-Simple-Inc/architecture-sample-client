import { useState } from "react";
import { Link } from "react-router-dom";
import type { PublicPromotion } from "@/types/promotion";
import { projectImageUrl } from "@/utils/projectImage";
import { formatUsd } from "@/lib/catalogUpload";
import HeroFeatureItem, {
  heroItemButton,
  heroItemLink,
} from "@/components/homeComponent/HeroFeatureItem";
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
      <>
        <span className="line-through decoration-gray-700 text-gray-600 mr-1.5">
          USD {formatUsd(offer.regularPrice)}
        </span>
        USD {formatUsd(offer.promotionalPrice)}
      </>
    );
  }
  return <>{offer.summary}</>;
}

/**
 * The promotion in the white band across the top of the homepage hero, in
 * the Studio Feature's design: small photo, bold label, title and buttons.
 * "View Offer Details" opens the terms over the page.
 *
 * `layout="mobile"` narrows it for the admin preview; the homepage uses
 * "responsive". `interactive={false}` renders the buttons as plain text so a
 * preview can't navigate away from the editor.
 */
export default function PromotionCard({
  promotion,
  layout = "responsive",
  interactive = true,
  className = "",
}: {
  promotion: PublicPromotion;
  layout?: Layout;
  interactive?: boolean;
  className?: string;
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const image = promotion.image
    ? projectImageUrl(promotion.image.url, 160, promotion.image.crop?.tall)
    : promotion.product?.imageUrl;

  return (
    <>
      <HeroFeatureItem
        image={image}
        label={KIND_LABEL[promotion.type]}
        title={promotion.title}
        meta={<OfferLine promotion={promotion} />}
        className={`${layout === "mobile" ? "w-[20rem]" : ""} ${className}`}
        action={
          interactive ? (
            <Link to={promotion.ctaUrl} className={heroItemButton}>
              {promotion.ctaLabel}
            </Link>
          ) : (
            <span className={heroItemButton}>{promotion.ctaLabel}</span>
          )
        }
      >
        {interactive ? (
          <button
            type="button"
            onClick={() => setDetailsOpen(true)}
            className={heroItemLink}
          >
            View Offer Details
          </button>
        ) : (
          <span className={heroItemLink}>View Offer Details</span>
        )}
      </HeroFeatureItem>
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
