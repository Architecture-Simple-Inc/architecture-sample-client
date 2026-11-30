import { useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useCreateShopExpenseMutation,
  useDeleteShopExpenseMutation,
  useGetShopExpensesQuery,
} from "@/redux/api/shopApi";
import {
  SHOP_EXPENSE_CATEGORIES,
  type OrderRange,
  type ShopExpenseCategory,
} from "@/types/catalog";
import { formatUsd } from "@/lib/catalogUpload";
import { errorMessage } from "@/lib/errorMessage";

const label = "block text-xs font-medium text-gray-700 mb-1";
const today = () => new Date().toISOString().slice(0, 10);

/**
 * Shop costs that no order carries: production runs, packaging bought in bulk,
 * postage. Cost of goods and Stripe fees are booked from each order already,
 * so they are not entered here.
 */
export default function ShopExpensesDialog({
  open,
  onOpenChange,
  range,
  periodLabel,
  canEdit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  range: OrderRange;
  periodLabel: string;
  canEdit: boolean;
}) {
  const { data, isLoading } = useGetShopExpensesQuery(range, { skip: !open });
  const [create, { isLoading: saving }] = useCreateShopExpenseMutation();
  const [remove] = useDeleteShopExpenseMutation();

  const [date, setDate] = useState(today());
  const [category, setCategory] = useState<ShopExpenseCategory>("PRODUCTION");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");

  const rows = data?.data ?? [];
  const total = rows.reduce((s, r) => s + r.amount, 0);

  const add = async () => {
    const v = Number(amount);
    if (!description.trim()) return toast.error("Describe the expense.");
    if (!v || v <= 0) return toast.error("Enter the amount.");
    try {
      await create({ date, category, description: description.trim(), amount: Math.round(v * 100) / 100 }).unwrap();
      toast.success("Expense added to Shop Cost.");
      setDescription("");
      setAmount("");
    } catch (e) {
      toast.error(errorMessage(e, "Could not add the expense."));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto bg-white">
        <DialogHeader>
          <DialogTitle>Shop Expenses — {periodLabel}</DialogTitle>
          <DialogDescription>
            For costs no order carries. Cost of goods (from each item's unit cost) and
            Stripe fees are already counted automatically — don't enter them here.
          </DialogDescription>
        </DialogHeader>

        {canEdit && (
          <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 space-y-2">
            <div className="grid sm:grid-cols-[140px_1fr] gap-2">
              <div>
                <label className={label}>Date</label>
                <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="border-gray-300 bg-white" />
              </div>
              <div>
                <label className={label}>Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ShopExpenseCategory)}
                  className="w-full h-9 rounded-md border border-gray-300 bg-white px-2 text-sm"
                >
                  {(Object.keys(SHOP_EXPENSE_CATEGORIES) as ShopExpenseCategory[]).map((c) => (
                    <option key={c} value={c}>
                      {SHOP_EXPENSE_CATEGORIES[c]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid sm:grid-cols-[1fr_120px_auto] gap-2 items-end">
              <div>
                <label className={label}>Description</label>
                <Input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. 50 T-shirts printed"
                  className="border-gray-300 bg-white"
                />
              </div>
              <div>
                <label className={label}>Amount ($)</label>
                <Input
                  inputMode="decimal"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
                  className="border-gray-300 bg-white"
                />
              </div>
              <Button onClick={add} disabled={saving} className="bg-blue-600 hover:bg-blue-700 text-white cursor-pointer">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Add"}
              </Button>
            </div>
          </div>
        )}

        {isLoading ? (
          <p className="text-sm text-gray-500">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="text-sm text-gray-500">No shop expenses in this period.</p>
        ) : (
          <div className="space-y-1.5">
            {rows.map((r) => (
              <div key={r.id} className="flex items-center gap-3 text-sm border-b border-gray-100 pb-1.5">
                <span className="w-20 shrink-0 text-gray-500 text-xs">
                  {new Date(r.date).toLocaleDateString()}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="truncate">{r.description}</p>
                  <p className="text-[11px] text-gray-500">
                    {SHOP_EXPENSE_CATEGORIES[r.category] ?? r.category}
                    {r.isStock && (
                      <span
                        title="Counted in Shop Cost as the items sell, not as an expense"
                        className="text-teal-700"
                      >
                        {" "}· Stock for {r.products?.map((p) => p.title).join(", ")}
                      </span>
                    )}
                  </p>
                </div>
                <span className="tabular-nums">{formatUsd(r.amount)}</span>
                {canEdit && (
                  <button
                    type="button"
                    title="Delete"
                    onClick={async () => {
                      if (!confirm("Delete this expense?")) return;
                      try {
                        await remove(r.id).unwrap();
                      } catch (e) {
                        toast.error(errorMessage(e, "Could not delete it."));
                      }
                    }}
                    className="text-gray-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
            <div className="flex justify-between text-sm font-semibold pt-1">
              <span>Total</span>
              <span className="tabular-nums">{formatUsd(total)}</span>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
