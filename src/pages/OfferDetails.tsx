import { Link, useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useGetOfferDetailsQuery } from "@/redux/api/promotionApi";
import { formatInZone } from "@/utils/zonedTime";
import { formatUsd } from "@/lib/catalogUpload";

/**
 * "View Offer Details": the full terms behind a promotion. Old links still
 * resolve after the offer ends, and say so plainly instead of breaking —
 * but no call to action is offered for an offer that is not open.
 */
export default function OfferDetails() {
  const { code = "" } = useParams();
  const { data: offer, isLoading, isError } = useGetOfferDetailsQuery(code);

  if (isLoading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
      </div>
    );
  }

  if (isError || !offer) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <h1 className="text-xl font-medium">Offer not found</h1>
        <p className="text-sm text-gray-600 mt-2">
          This offer link is not valid.{" "}
          <Link to="/" className="underline">
            Return home
          </Link>
          .
        </p>
      </div>
    );
  }

  const { offer: pricing } = offer;
  const isShop = offer.type === "SHOP";

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 pb-20 text-black">
      <p className="text-[11px] uppercase tracking-wider text-gray-500">
        {isShop ? "Shop Promotion" : "Architectural Special"}
      </p>
      <h1 className="text-2xl font-medium mt-1">{offer.title}</h1>
      <p className="text-sm text-gray-700 mt-2">{offer.description}</p>

      <div className="mt-6 border-y border-gray-200 py-4 space-y-1 text-sm">
        <p>
          <span className="font-medium">Offer: </span>
          {isShop &&
          pricing.regularPrice !== null &&
          pricing.promotionalPrice !== null ? (
            <>
              {offer.product?.title} —{" "}
              <span className="line-through text-gray-400">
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
          {!isShop && " Submissions received before it closed are still being reviewed."}
        </p>
      )}
      {offer.availability === "UPCOMING" && (
        <p className="mt-6 text-sm bg-gray-50 border border-gray-200 p-3">
          This offer has not started yet.
        </p>
      )}

      <section className="mt-8">
        <h2 className="text-base font-medium mb-3">Terms &amp; Conditions</h2>
        <div className="text-sm leading-6 whitespace-pre-line text-gray-800">
          {offer.termsText}
        </div>
      </section>

      {offer.isOpen && (
        <Link
          to={offer.ctaUrl}
          className="inline-block mt-8 text-sm border border-black px-5 py-2 hover:bg-black hover:text-white transition-colors"
        >
          {offer.ctaLabel}
        </Link>
      )}
    </div>
  );
}
