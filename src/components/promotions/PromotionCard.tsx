import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { PublicPromotion } from "@/types/promotion";
import { projectImageUrl } from "@/utils/projectImage";
import { formatUsd } from "@/lib/catalogUpload";
import HeroFeatureItem, {
  heroItemButton,
  heroItemLink,
  heroItemSplitButton,
  heroItemSplitHalf,
} from "@/components/homeComponent/HeroFeatureItem";
import OfferDetailsOverlay from "./OfferDetailsOverlay";

const KIND_LABEL = {
  ARCHITECTURAL: "Special Promotion",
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
  // A special promotion has no photo (the editor offers none, and one saved
  // before that is ignored): its words start at the edge of the band.
  const special = promotion.type === "ARCHITECTURAL";
  const image = special
    ? null
    : promotion.image
      ? projectImageUrl(promotion.image.url, 160, promotion.image.crop?.tall)
      : promotion.product?.imageUrl;

  // Interactive halves navigate or open the details; in a preview they're
  // plain text so the editor can't be left by accident.
  const go = (className: string, children: ReactNode) =>
    interactive ? (
      <Link to={promotion.ctaUrl} className={className}>
        {children}
      </Link>
    ) : (
      <span className={className}>{children}</span>
    );
  const details = (className: string, children: ReactNode) =>
    interactive ? (
      <button type="button" onClick={() => setDetailsOpen(true)} className={className}>
        {children}
      </button>
    ) : (
      <span className={className}>{children}</span>
    );

  // Special promotion: one two-sided button — "Start Your Project | View
  // Details" — the left half opens the New Project form, the right half the
  // offer's details.
  const splitButton = (
    <span className={heroItemSplitButton}>
      {go(heroItemSplitHalf, promotion.ctaLabel)}
      <span aria-hidden className="w-px self-stretch bg-black" />
      {details(heroItemSplitHalf, "View Details")}
    </span>
  );
  const button = go(heroItemButton, promotion.ctaLabel);
  const detailsLink = interactive ? (
    <button
      type="button"
      onClick={() => setDetailsOpen(true)}
      className={heroItemLink}
    >
      View Offer Details
    </button>
  ) : (
    <span className={heroItemLink}>View Offer Details</span>
  );

  return (
    <>
      <HeroFeatureItem
        image={image}
        label={KIND_LABEL[promotion.type]}
        title={promotion.title}
        meta={<OfferLine promotion={promotion} />}
        className={`${layout === "mobile" ? "w-[20rem]" : ""} ${className}`}
        action={special ? undefined : button}
      >
        {special ? splitButton : detailsLink}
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
