import { useMemo, useState } from "react";
import { FileSpreadsheet, FileText, Loader2, Receipt, Search } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useCanEdit } from "@/hooks/useDashboardAccess";
import {
  useGetAdminShopOrdersQuery,
  useGetShopOrderYearsQuery,
  useGetShopReportMutation,
  useGetShopSummaryQuery,
} from "@/redux/api/shopApi";
import {
  ORDER_STATUS_LABELS,
  type OrderRange,
  type ShopOrderStatus,
} from "@/types/catalog";
import { formatUsd } from "@/lib/catalogUpload";
import { errorMessage } from "@/lib/errorMessage";
import { downloadOrdersXlsx, downloadReceiptsPdf } from "@/lib/shopReports";
import OrderDetailDialog from "./OrderDetailDialog";
import ShopExpensesDialog from "./ShopExpensesDialog";
import { ORDER_STATUS_STYLE } from "./orderStatusStyle";

const STATUS_FILTERS: (ShopOrderStatus | "")[] = [
  "",
  "PAYMENT_PROCESSING",
  "PAID",
  "SHIPPED",
  "DOWNLOADED",
  "REFUND_REQUESTED",
  "REFUNDED",
];

const select = "h-7 rounded-md border border-gray-300 bg-white px-1.5 text-[11px]";

/**
 * The Shop's orders by calendar year (or a custom range), with the period's
 * money, exports, and shop expenses.
 */
export default function ShopOrdersPanel() {
  const canEdit = useCanEdit();
  const thisYear = new Date().getFullYear();
  const [period, setPeriod] = useState<string>(String(thisYear)); // a year, or "custom"
  const [from, setFrom] = useState(`${thisYear}-01-01`);
  const [to, setTo] = useState(new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState<ShopOrderStatus | "">("");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [expensesOpen, setExpensesOpen] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "xlsx" | null>(null);

  const range: OrderRange = useMemo(
    () => (period === "custom" ? { from, to } : { year: Number(period) }),
    [period, from, to],
  );
  const validRange = period !== "custom" || (from && to && from <= to);

  const { data: yearsData } = useGetShopOrderYearsQuery();
  const { data: summaryData } = useGetShopSummaryQuery(range, { skip: !validRange });
  const { data, isLoading, isFetching } = useGetAdminShopOrdersQuery(
    { ...range, status: status || undefined, search: search.trim() || undefined },
    { skip: !validRange },
  );
  const [getReport] = useGetShopReportMutation();

  const orders = data?.data ?? [];
  const summary = summaryData?.data;
  const open = orders.find((o) => o.id === openId) ?? null;
  const years = yearsData?.data ?? [thisYear];
  const periodLabel = period === "custom" ? `${from} to ${to}` : period;

  const exportReport = async (kind: "pdf" | "xlsx") => {
    if (!validRange) return toast.error("Choose a valid date range.");
    setExporting(kind);
    try {
      const res = await getReport(range).unwrap();
      if (kind === "pdf") downloadReceiptsPdf(res.data);
      else downloadOrdersXlsx(res.data);
    } catch (e) {
      toast.error(errorMessage(e, "The report could not be created."));
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-3">
      {/* Period + filters */}
      <div className="flex flex-wrap items-center gap-1.5">
        <select
          aria-label="Period"
          value={period}
          onChange={(e) => setPeriod(e.target.value)}
          className={select}
        >
          {years.map((y) => (
            <option key={y} value={y}>
              {y} (Jan 1 – Dec 31)
            </option>
          ))}
          <option value="custom">Custom range…</option>
        </select>
        {period === "custom" && (
          <>
            <input type="date" aria-label="From" value={from} onChange={(e) => setFrom(e.target.value)} className={select} />
            <input type="date" aria-label="To" value={to} onChange={(e) => setTo(e.target.value)} className={select} />
          </>
        )}
        <select
          aria-label="Status"
          value={status}
          onChange={(e) => setStatus(e.target.value as ShopOrderStatus | "")}
          className={select}
        >
          {STATUS_FILTERS.map((s) => (
            <option key={s} value={s}>
              {s ? ORDER_STATUS_LABELS[s] : "All statuses"}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-1 h-7 rounded-md border border-gray-300 bg-white px-1.5 flex-1 min-w-[120px]">
          <Search className="h-3 w-3 text-gray-400" />
          <input
            aria-label="Search orders"
            placeholder="Order #, customer, item"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full text-[11px] outline-none"
          />
        </div>
      </div>

      {/* Money for the period */}
      {summary && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-lg bg-gray-50 border border-gray-200 p-2">
          <Stat label="Revenue" value={formatUsd(summary.revenue + summary.shippingRevenue)} hint={`incl. ${formatUsd(summary.shippingRevenue)} shipping`} />
          <Stat label="Costs" value={formatUsd(summary.cost.total)} hint={`${formatUsd(summary.cost.expenses)} Shop expenses · ${formatUsd(summary.cost.processingFees)} fees`} />
          <Stat
            label="Profit"
            value={formatUsd(summary.profit)}
            tone={summary.profit >= 0 ? "text-green-700" : "text-red-600"}
            hint={`${summary.orderCount} order${summary.orderCount === 1 ? "" : "s"}`}
          />
          <Stat label="Sales tax held" value={formatUsd(summary.salesTaxCollected)} hint="liability" />
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        <Button variant="outline" size="sm" onClick={() => exportReport("pdf")} disabled={exporting !== null} className="h-7 text-[11px] border-gray-300 cursor-pointer">
          {exporting === "pdf" ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <FileText className="mr-1 h-3.5 w-3.5" />}
          Receipts PDF
        </Button>
        <Button variant="outline" size="sm" onClick={() => exportReport("xlsx")} disabled={exporting !== null} className="h-7 text-[11px] border-gray-300 cursor-pointer">
          {exporting === "xlsx" ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <FileSpreadsheet className="mr-1 h-3.5 w-3.5" />}
          Excel
        </Button>
        <Button variant="outline" size="sm" onClick={() => setExpensesOpen(true)} className="h-7 text-[11px] border-gray-300 cursor-pointer">
          <Receipt className="mr-1 h-3.5 w-3.5" /> Shop expenses
        </Button>
      </div>

      {/* Orders */}
      {isLoading ? (
        <p className="text-center text-sm text-gray-500 py-4">Loading orders…</p>
      ) : orders.length === 0 ? (
        <p className="text-center text-sm text-gray-500 py-4">
          No orders {search || status ? "match these filters" : `in ${periodLabel}`}.
        </p>
      ) : (
        <div className={`space-y-2 ${isFetching ? "opacity-60" : ""}`}>
          {orders.map((o) => {
            const qty = o.items.reduce((s, i) => s + i.quantity, 0);
            return (
              <button
                key={o.id}
                type="button"
                onClick={() => setOpenId(o.id)}
                className="w-full text-left pb-2 border-b border-gray-100 last:border-b-0 hover:bg-gray-50 rounded px-1 cursor-pointer"
              >
                <div className="flex justify-between gap-2">
                  <span className="font-semibold text-gray-700 text-sm">{o.orderNumber}</span>
                  <span className="text-sm tabular-nums">{formatUsd(o.total)}</span>
                </div>
                <p className="text-xs text-gray-600 truncate">
                  {o.customerName} · {new Date(o.paidAt).toLocaleDateString()} · {qty} item{qty === 1 ? "" : "s"}:{" "}
                  {o.items.map((i) => i.title).join(", ")}
                </p>
                <div className="flex gap-1 mt-1">
                  <Badge className={`text-[10px] ${ORDER_STATUS_STYLE[o.status]}`}>
                    {ORDER_STATUS_LABELS[o.status]}
                  </Badge>
                  {o.refunded > 0 && o.status !== "REFUNDED" && (
                    <Badge className="text-[10px] bg-red-50 text-red-700">−{formatUsd(o.refunded)}</Badge>
                  )}
                  {o.hasPhysical && !o.shippedAt && !["REFUNDED", "REFUND_REQUESTED"].includes(o.status) && (
                    <Badge className="text-[10px] bg-orange-100 text-orange-800">To ship</Badge>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      <OrderDetailDialog order={open} canEdit={canEdit} onClose={() => setOpenId(null)} />
      <ShopExpensesDialog
        open={expensesOpen}
        onOpenChange={setExpensesOpen}
        range={range}
        periodLabel={periodLabel}
        canEdit={canEdit}
      />
    </div>
  );
}

function Stat({ label, value, hint, tone = "text-gray-900" }: { label: string; value: string; hint?: string; tone?: string }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] uppercase tracking-wide text-gray-500">{label}</p>
      <p className={`text-sm font-semibold tabular-nums ${tone}`}>{value}</p>
      {hint && <p className="text-[10px] text-gray-500 truncate">{hint}</p>}
    </div>
  );
}
