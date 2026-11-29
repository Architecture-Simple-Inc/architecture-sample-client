import { Loader2 } from "lucide-react";
import { useGetPromotionSubmissionsQuery } from "@/redux/api/promotionApi";
import type { PromotionSubmission } from "@/types/promotion";

const fmt = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";

const STATUS: Record<PromotionSubmission["promotionStatus"], [string, string]> = {
  PENDING_REVIEW: ["Pending review", "bg-amber-50 text-amber-800"],
  ACCEPTED: ["Accepted", "bg-green-50 text-green-700"],
  DECLINED: ["Declined", "bg-gray-100 text-gray-600"],
};

/**
 * Everyone who submitted under an architectural promotion, in acceptance
 * order then submission order, with their contract once one exists. Pending
 * submissions stay here after the promotion closes, for review.
 */
export default function PromotionSubmissionsTable({
  promotionId,
}: {
  promotionId: string;
}) {
  const { data: rows = [], isLoading } =
    useGetPromotionSubmissionsQuery(promotionId);

  if (isLoading) {
    return <Loader2 className="w-4 h-4 animate-spin text-gray-400" />;
  }
  if (!rows.length) {
    return <p className="text-sm text-gray-500">No submissions yet.</p>;
  }

  const pending = rows.filter((r) => r.promotionStatus === "PENDING_REVIEW").length;

  return (
    <div className="space-y-2">
      {pending > 0 && (
        <p className="text-xs text-amber-800">
          {pending} submission{pending === 1 ? "" : "s"} awaiting review — open
          the project in the Studio to accept or decline.
        </p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[720px]">
          <thead>
            <tr className="text-left text-xs text-gray-500 border-b border-gray-100">
              <th className="py-2 pr-3 font-medium">Number</th>
              <th className="py-2 pr-3 font-medium">Project</th>
              <th className="py-2 pr-3 font-medium">Submitted</th>
              <th className="py-2 pr-3 font-medium">Decision</th>
              <th className="py-2 pr-3 font-medium">Terms</th>
              <th className="py-2 font-medium">Contract</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const [label, tone] = STATUS[r.promotionStatus];
              return (
                <tr key={r.id} className="border-b border-gray-50 last:border-0">
                  <td className="py-2 pr-3 font-mono text-xs">
                    {r.identifier ?? "—"}
                  </td>
                  <td className="py-2 pr-3">
                    <p className="text-gray-900">{r.projectName}</p>
                    <p className="text-xs text-gray-500">
                      {r.clientName} · {r.email}
                      {r.removed && " · removed"}
                    </p>
                  </td>
                  <td className="py-2 pr-3 text-gray-700">{fmt(r.submittedAt)}</td>
                  <td className="py-2 pr-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${tone}`}>
                      {label}
                    </span>
                    {r.decidedAt && (
                      <span className="block text-[11px] text-gray-500 mt-0.5">
                        {fmt(r.decidedAt)}
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-3 text-xs text-gray-600">
                    {r.termsVersion ? `v${r.termsVersion}` : "—"}
                  </td>
                  <td className="py-2 text-xs text-gray-700">
                    {r.contract ? (
                      <>
                        {r.contract.proposalNumber} ·{" "}
                        {r.contract.signed ? "Signed" : r.contract.status.toLowerCase()}
                        <span className="block text-gray-500">
                          ${r.contract.totalAmount.toLocaleString()}
                          {r.contract.promotionDiscount
                            ? ` (−$${r.contract.promotionDiscount.toLocaleString()})`
                            : ""}
                        </span>
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
