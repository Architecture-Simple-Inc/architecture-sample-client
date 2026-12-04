import { Link, useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useGetOfferDetailsQuery } from "@/redux/api/promotionApi";
import OfferDetailsContent from "@/components/promotions/OfferDetailsContent";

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

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 pb-20 text-black">
      <OfferDetailsContent offer={offer} />
    </div>
  );
}
