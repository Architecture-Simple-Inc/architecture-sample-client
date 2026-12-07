import { Link } from "react-router-dom";
import type { PublicOfferDetails } from "@/types/promotion";
import { formatInZone } from "@/utils/zonedTime";
import { formatUsd } from "@/lib/catalogUpload";

/**
 * A promotion's full details and terms: the /offers/:code page and the
 * homepage's "View Offer Details" overlay show the same thing. Old links
 * still resolve after the offer ends and say so plainly — but no call to
 * action is offered for an offer that is not open.
 *
 * `fixedHeader` (the overlay): the label, title and the call to action stay
 * put and only the details between them scroll.
 */
export default function OfferDetailsContent({
  offer,
  onNavigate,
  fixedHeader = false,
}: {
  offer: PublicOfferDetails;
  /** Called when the call to action is followed (the overlay closes). */
  onNavigate?: () => void;
  fixedHeader?: boolean;
}) {
  const { offer: pricing } = offer;
  const isShop = offer.type === "SHOP";

  return (
    <div
      className={`text-black ${fixedHeader ? "flex min-h-0 flex-1 flex-col" : ""}`}
    >
      <div
        className={
          fixedHeader
            ? "shrink-0 border-b border-gray-200 px-6 pt-6 pb-4 pr-12 sm:px-8"
            : ""
        }
      >
        <p className="text-[11px] uppercase tracking-wider text-gray-500">
          {isShop ? "Shop Promotion" : "Special Promotion"}
        </p>
        <h1 className="text-2xl font-medium mt-1">{offer.title}</h1>
        <p className="text-sm text-gray-700 mt-2">{offer.description}</p>
      </div>

      <div
        className={
          fixedHeader
            ? "min-h-0 flex-1 overflow-y-auto px-6 pb-6 sm:px-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            : ""
        }
      >
        <div
          className={`border-gray-200 py-4 space-y-1 text-sm ${
            fixedHeader ? "border-b" : "mt-6 border-y"
          }`}
        >
          <p>
            <span className="font-medium">Offer: </span>
            {isShop &&
            pricing.regularPrice !== null &&
            pricing.promotionalPrice !== null ? (
              <>
                {offer.product?.title} —{" "}
                <span className="line-through decoration-gray-700 text-gray-600">
                  USD {formatUsd(pricing.regularPrice)}
                </span>{" "}
                USD {formatUsd(pricing.promotionalPrice)}
              </>
            ) : (
              pricing.summary
            )}
          </p>
          {offer.endsAt && (
            <p>
              <span className="font-medium">
                {offer.availability === "ENDED" ? "Ended: " : "Ends: "}
              </span>
              {formatInZone(offer.endsAt, offer.timeZone)}
            </p>
          )}
          {offer.availability === "UPCOMING" && offer.startsAt && (
            <p>
              <span className="font-medium">Starts: </span>
              {formatInZone(offer.startsAt, offer.timeZone)}
            </p>
          )}
          {offer.code && (
            <p className="text-gray-500">Promotion code: {offer.code}</p>
          )}
        </div>

        {offer.availability === "ENDED" && (
          <p className="mt-6 text-sm bg-gray-50 border border-gray-200 p-3">
            This offer has ended and is no longer available.
            {!isShop &&
              " Submissions received before it closed are still being reviewed."}
          </p>
        )}
        {offer.availability === "UPCOMING" && (
          <p className="mt-6 text-sm bg-gray-50 border border-gray-200 p-3">
            This offer has not started yet.
          </p>
        )}

        {offer.detailsText && (
          <section className="mt-8">
            <h2 className="text-base font-medium mb-3">Description</h2>
            <div className="text-sm leading-6 whitespace-pre-line text-gray-800">
              {offer.detailsText}
            </div>
          </section>
        )}

        <section className="mt-8">
          <h2 className="text-base font-medium mb-3">Terms &amp; Conditions</h2>
          <div className="text-sm leading-6 whitespace-pre-line text-gray-800">
            {offer.termsText}
          </div>
        </section>
      </div>

      {offer.isOpen && (
        <div
          className={
            fixedHeader
              ? "shrink-0 border-t border-gray-200 px-6 py-4 sm:px-8"
              : "mt-8"
          }
        >
          <Link
            to={offer.ctaUrl}
            onClick={onNavigate}
            className="inline-block text-sm border border-black px-5 py-2 hover:bg-black hover:text-white transition-colors"
          >
            {offer.ctaLabel}
          </Link>
        </div>
      )}
    </div>
  );
}
