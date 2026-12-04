import { useState } from "react";
import { useConfirm } from "@/components/ui/useConfirm";
import { toast } from "sonner";
import { Ban, Check, FileText, Loader2, Tag } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useDecideProjectPromotionMutation,
  useGetProjectPromotionQuery,
} from "@/redux/api/promotionApi";
import { errorMessage } from "@/lib/errorMessage";

const fmt = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";

/**
 * The promotion a project came in through: the offer, the architect's
 * decision and acceptance number, and the exact terms the client agreed to.
 *
 * Account-less inquiries are accepted through the inquiry gate above it (one
 * decision covers both), so the buttons here only appear for submissions
 * made from a signed-in account.
 */
export default function ProjectPromotionPanel({
  projectId,
  canDecide,
  isGatedInquiry,
}: {
  projectId: string;
  canDecide: boolean;
  /** Account-less inquiry still awaiting the inquiry Accept/Decline. */
  isGatedInquiry: boolean;
}) {
  const { data: promo, isLoading } = useGetProjectPromotionQuery(projectId);
  const [decide, { isLoading: deciding }] = useDecideProjectPromotionMutation();
  const [termsOpen, setTermsOpen] = useState(false);
  const { confirm, dialog: confirmDialog } = useConfirm();

  if (isLoading || !promo) return null;

  const pending = promo.status === "PENDING_REVIEW";

  const handle = async (decision: "ACCEPT" | "DECLINE") => {
    const verb = decision === "ACCEPT" ? "Accept" : "Decline";
    if (
      !(await confirm(
        decision === "ACCEPT"
          ? {
              title: `Accept this project under ${promo.name}?`,
              description: `It will receive the next ${promo.code} number.`,
              confirmLabel: "Accept",
            }
          : {
              title: `Decline this project for ${promo.name}?`,
              description: "The submission stays on the promotion's record.",
              confirmLabel: "Decline",
              destructive: true,
            },
      ))
    )
      return;
    try {
      const res = await decide({ projectId, decision }).unwrap();
      toast.success(res.message || `${verb}ed.`);
    } catch (err) {
      toast.error(errorMessage(err, `Could not ${verb.toLowerCase()}.`));
    }
  };

  return (
    <div
      className={`mb-3 rounded-lg border p-3 ${
        pending
          ? "border-amber-200 bg-amber-50"
          : promo.status === "ACCEPTED"
            ? "border-violet-200 bg-violet-50"
            : "border-gray-200 bg-gray-50"
      }`}
    >
      {confirmDialog}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm">
          <p className="flex items-center gap-1.5 font-semibold text-gray-900">
            <Tag className="w-4 h-4" />
            {promo.name}
            {promo.identifier && (
              <span className="font-mono text-violet-800">· {promo.identifier}</span>
            )}
          </p>
          <p className="text-xs text-gray-700 mt-0.5">
            {promo.summary}
            {" · "}
            {pending
              ? "Pending architect review"
              : promo.status === "ACCEPTED"
                ? `Accepted ${fmt(promo.decidedAt)}`
                : `Declined ${fmt(promo.decidedAt)}`}
            {promo.termsAcceptedAt &&
              ` · terms v${promo.terms?.version ?? "?"} acknowledged ${fmt(promo.termsAcceptedAt)}`}
          </p>
          {pending && isGatedInquiry && (
            <p className="text-xs text-amber-800 mt-1">
              Accepting or declining this inquiry above also decides the promotion.
            </p>
          )}
          {promo.status === "ACCEPTED" && (
            <p className="text-xs text-gray-600 mt-1">
              Apply the promotional fee in the contract's Services step. Discounts
              cover the architectural services fee only.
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          {promo.terms && (
            <button
              type="button"
              onClick={() => setTermsOpen(true)}
              className="inline-flex items-center gap-1.5 border border-gray-300 bg-white text-xs px-3 py-1.5 rounded-md hover:bg-gray-50 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" /> Agreed terms
            </button>
          )}
          {pending && canDecide && !isGatedInquiry && (
            <>
              <button
                type="button"
                disabled={deciding}
                onClick={() => handle("ACCEPT")}
                className="inline-flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white text-xs px-3 py-1.5 rounded-md cursor-pointer disabled:opacity-50"
              >
                {deciding ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                Accept
              </button>
              <button
                type="button"
                disabled={deciding}
                onClick={() => handle("DECLINE")}
                className="inline-flex items-center gap-1.5 bg-red-600 hover:bg-red-700 text-white text-xs px-3 py-1.5 rounded-md cursor-pointer disabled:opacity-50"
              >
                <Ban className="w-3.5 h-3.5" /> Decline
              </button>
            </>
          )}
        </div>
      </div>

      <Dialog open={termsOpen} onOpenChange={setTermsOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {promo.name} — terms v{promo.terms?.version}
            </DialogTitle>
          </DialogHeader>
          <p className="text-xs text-gray-500">
            The exact text the client acknowledged
            {promo.termsAcceptedAt ? ` on ${fmt(promo.termsAcceptedAt)}` : ""}.
            Later edits to the promotion do not change it.
          </p>
          <div className="max-h-[60vh] overflow-y-auto border border-gray-200 bg-gray-50 p-4 text-sm leading-6 whitespace-pre-line">
            {promo.terms?.text}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
