import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Loader2, Tag } from "lucide-react";
import {
  useGetProjectPromotionQuery,
  useSetProposalPromotionDiscountMutation,
} from "@/redux/api/promotionApi";
import { errorMessage } from "@/lib/errorMessage";
import type { ProjectPromotion } from "@/types/promotion";

const usd = (n: number) =>
  `$${n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

/** What the offer works out to on a given architectural services fee. */
function suggestedDiscount(promo: ProjectPromotion, fee: number): number {
  const raw =
    promo.pricingType === "PERCENT_OFF"
      ? (fee * promo.pricingValue) / 100
      : promo.pricingType === "AMOUNT_OFF"
        ? promo.pricingValue
        : fee - promo.pricingValue; // FIXED_PRICE: the fee becomes the price
  return Math.round(Math.max(0, Math.min(raw, fee)) * 100) / 100;
}

/**
 * The promotional discount on a draft contract, in the Services step.
 *
 * The architect applies it (client decision: match the promotion by hand,
 * not automatically) — the suggestion is the offer worked out on the saved
 * services fee, and the amount can be adjusted. It covers the architectural
 * services fee only; the server spreads it over the phases and charges the
 * discounted phase amounts. Sending the proposal locks it.
 */
export default function ProposalPromotionDiscount({
  proposal,
  servicesFee,
}: {
  proposal: {
    id: string;
    status: string;
    proposalType?: string;
    promotionDiscount?: number | string | null;
    promotionIdentifier?: string | null;
    projectRequest?: { id: string } | null;
    projectRequestId?: string;
  };
  servicesFee: number;
}) {
  const projectId = proposal.projectRequest?.id ?? proposal.projectRequestId ?? "";
  const { data: promo } = useGetProjectPromotionQuery(projectId, {
    skip: !projectId,
  });
  const [setDiscount, { isLoading }] = useSetProposalPromotionDiscountMutation();

  const applied = proposal.promotionDiscount
    ? Number(proposal.promotionDiscount)
    : 0;
  const suggestion = useMemo(
    () => (promo ? suggestedDiscount(promo, servicesFee) : 0),
    [promo, servicesFee],
  );
  const [amount, setAmount] = useState("");

  useEffect(() => {
    setAmount(applied ? applied.toFixed(2) : suggestion ? suggestion.toFixed(2) : "");
  }, [applied, suggestion]);

  if (!promo || proposal.proposalType === "AMENDMENT") return null;

  const editable = proposal.status === "DRAFT";
  const accepted = promo.status === "ACCEPTED";
  const finalFee = Math.max(0, servicesFee - applied);

  const save = async (discount: number | null) => {
    try {
      await setDiscount({ proposalId: proposal.id, discount }).unwrap();
      toast.success(discount === null ? "Promotional discount removed." : "Promotional discount applied.");
    } catch (err) {
      toast.error(errorMessage(err, "Could not update the discount."));
    }
  };

  return (
    <div className="border border-violet-200 bg-violet-50/60 rounded-lg p-4 mb-4 space-y-3">
      <div className="flex items-start gap-2 text-sm">
        <Tag className="w-4 h-4 mt-0.5 text-violet-700" />
        <div>
          <p className="font-medium text-gray-900">
            {promo.name}
            {promo.identifier && (
              <span className="font-mono text-violet-800"> · {promo.identifier}</span>
            )}
          </p>
          <p className="text-xs text-gray-600">{promo.summary}</p>
        </div>
      </div>

      {!accepted ? (
        <p className="text-xs text-amber-800">
          This project hasn't been accepted under the promotion, so its discount
          can't be applied.
        </p>
      ) : (
        <>
          <div className="text-sm space-y-0.5">
            <div className="flex justify-between">
              <span className="text-gray-600">Original architectural services fee</span>
              <span>{usd(servicesFee)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Promotional discount</span>
              <span>{applied ? `−${usd(applied)}` : "—"}</span>
            </div>
            <div className="flex justify-between font-medium border-t border-violet-200 pt-1">
              <span>Final architectural services fee</span>
              <span>{usd(finalFee)}</span>
            </div>
          </div>

          {editable ? (
            <div className="space-y-2">
              <div className="flex items-end gap-2">
                <div className="space-y-1">
                  <label htmlFor="promo-discount" className="text-xs font-medium text-gray-700">
                    Discount (USD)
                  </label>
                  <input
                    id="promo-discount"
                    type="number"
                    min={0}
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-36 border border-gray-300 rounded-md px-2 py-1.5 text-sm bg-white"
                  />
                </div>
                <button
                  type="button"
                  disabled={isLoading || !(Number(amount) > 0)}
                  onClick={() => save(Number(amount))}
                  className="px-3 py-1.5 text-xs bg-black text-white rounded-md disabled:bg-gray-300 cursor-pointer"
                >
                  {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : applied ? "Update" : "Apply"}
                </button>
                {applied > 0 && (
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => save(null)}
                    className="px-2 py-1.5 text-xs text-red-600 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
              <p className="text-[11px] text-gray-500">
                Suggested from the offer on the saved {usd(servicesFee)} fee:{" "}
                <button
                  type="button"
                  onClick={() => setAmount(suggestion.toFixed(2))}
                  className="underline cursor-pointer"
                >
                  {usd(suggestion)}
                </button>
                . Applies to the architectural services fee only — not permits,
                consultants, construction or other third-party costs. Phase
                payments are charged on the discounted fee. Re-apply after
                changing services.
              </p>
            </div>
          ) : (
            <p className="text-[11px] text-gray-500">
              Fixed when the proposal was sent.
            </p>
          )}
        </>
      )}
    </div>
  );
}
