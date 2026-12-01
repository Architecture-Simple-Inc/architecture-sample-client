import type { PublicOfferDetails } from "@/types/promotion";

/**
 * The promotion's terms on the review step, with the acknowledgement the
 * submission must carry. The version shown is the one sent, so the server can
 * refuse a submission whose terms changed while the form was open.
 */
export default function PromotionTermsAcknowledgement({
  offer,
  accepted,
  onChange,
}: {
  offer: PublicOfferDetails;
  accepted: boolean;
  onChange: (accepted: boolean) => void;
}) {
  return (
    <div>
      <h2 className="text-xl font-bold mb-4">Promotion Terms</h2>
      <p className="text-sm text-gray-700 mb-3">
        You're submitting under <span className="font-medium">{offer.title}</span>{" "}
        ({offer.offer.summary}).
      </p>
      <div className="max-h-56 overflow-y-auto border border-gray-200 bg-gray-50 p-4 text-sm leading-6 whitespace-pre-line text-gray-800">
        {offer.termsText}
      </div>
      <label className="flex items-start gap-2 mt-4 text-sm cursor-pointer">
        <input
          type="checkbox"
          className="mt-1"
          checked={accepted}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span>
          I have read and agree to the promotion terms
          {offer.termsVersion ? ` (version ${offer.termsVersion})` : ""}.
        </span>
      </label>
    </div>
  );
}
