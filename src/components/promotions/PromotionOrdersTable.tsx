import { Loader2 } from "lucide-react";
import { useGetPromotionOrdersQuery } from "@/redux/api/promotionApi";
import { formatUsd } from "@/lib/catalogUpload";

const fmt = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";

/**
 * Orders bought at a Shop promotion's price: units, promotional revenue
 * (after any discount code, before tax) and what the promotion saved.
 * Unpaid checkouts appear while they hold units.
 */
export default function PromotionOrdersTable({
  promotionId,
}: {
  promotionId: string;
}) {
  const { data: rows = [], isLoading } = useGetPromotionOrdersQuery(promotionId);

  if (isLoading) return <Loader2 className="w-4 h-4 animate-spin text-gray-400" />;
  if (!rows.length) return <p className="text-sm text-gray-500">No orders yet.</p>;

  const paid = rows.filter((r) => r.paidAt);
  const totals = paid.reduce(
    (t, r) => ({
      units: t.units + r.units,
      revenue: t.revenue + r.revenue,
      saved: t.saved + r.promotionDiscount,
    }),
    { units: 0, revenue: 0, saved: 0 },
  );

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2 text-sm">
        <div className="border border-gray-200 rounded-md p-2">
          <p className="text-[11px] text-gray-500">Units sold</p>
          <p className="font-medium">{totals.units}</p>
        </div>
        <div className="border border-gray-200 rounded-md p-2">
          <p className="text-[11px] text-gray-500">Promotional revenue</p>
          <p className="font-medium">USD {formatUsd(totals.revenue)}</p>
        </div>
        <div className="border border-gray-200 rounded-md p-2">
          <p className="text-[11px] text-gray-500">Discount given</p>
          <p className="font-medium">USD {formatUsd(totals.saved)}</p>
        </div>
      </div>
      <p className="text-[11px] text-gray-500">
        Revenue is before tax and shipping, after any discount code. Refunds
        are handled — and reported — in Shop Orders and Financials.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm min-w-[640px]">
          <thead>
            <tr className="text-left text-xs text-gray-500 border-b border-gray-100">
              <th className="py-2 pr-3 font-medium">Order</th>
              <th className="py-2 pr-3 font-medium">Customer</th>
              <th className="py-2 pr-3 font-medium">Paid</th>
              <th className="py-2 pr-3 font-medium">Units</th>
              <th className="py-2 pr-3 font-medium">Revenue</th>
              <th className="py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-gray-50 last:border-0">
                <td className="py-2 pr-3 font-mono text-xs">
                  {r.orderNumber}
                </td>
                <td className="py-2 pr-3">
                  <p>{r.customerName}</p>
                  <p className="text-xs text-gray-500">{r.email}</p>
                </td>
                <td className="py-2 pr-3">{fmt(r.paidAt)}</td>
                <td className="py-2 pr-3">{r.units}</td>
                <td className="py-2 pr-3">
                  USD {formatUsd(r.revenue)}
                  {r.promotionDiscount > 0 && (
                    <span className="block text-xs text-gray-500">
                      saved {formatUsd(r.promotionDiscount)}
                    </span>
                  )}
                </td>
                <td className="py-2 text-xs">
                  {r.status === "PENDING_PAYMENT"
                    ? "Awaiting payment (units held)"
                    : r.status.replace(/_/g, " ").toLowerCase()}
                  {r.refunded && " · refund issued"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
