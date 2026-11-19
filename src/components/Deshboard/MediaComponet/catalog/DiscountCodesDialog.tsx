import { useState } from "react";
import { Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useCreateDiscountCodeMutation,
  useGetDiscountCodesQuery,
  useRemoveDiscountCodeMutation,
  useUpdateDiscountCodeMutation,
} from "@/redux/api/shopApi";
import type { DiscountCode, DiscountType } from "@/types/catalog";
import { useCanEdit } from "@/hooks/useDashboardAccess";
import { formatUsd } from "@/lib/catalogUpload";
import { errorMessage } from "@/lib/errorMessage";

const label = "block text-xs font-medium text-gray-700 mb-1";

/** Create and manage the Shop's discount codes. */
export default function DiscountCodesDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const canEdit = useCanEdit();
  const { data, isLoading } = useGetDiscountCodesQuery(undefined, { skip: !open });
  const [createCode, { isLoading: creating }] = useCreateDiscountCodeMutation();
  const [updateCode] = useUpdateDiscountCodeMutation();
  const [removeCode] = useRemoveDiscountCodeMutation();

  const [code, setCode] = useState("");
  const [type, setType] = useState<DiscountType>("PERCENT");
  const [value, setValue] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [maxRedemptions, setMaxRedemptions] = useState("");
  const [minSubtotal, setMinSubtotal] = useState("");

  const codes = data?.data ?? [];

  const create = async () => {
    const v = Number(value);
    if (!/^[A-Za-z0-9_-]{3,40}$/.test(code.trim()))
      return toast.error("Code must be 3–40 letters, numbers, dashes or underscores.");
    if (!v || v <= 0) return toast.error("Enter the discount amount.");
    if (type === "PERCENT" && v > 100) return toast.error("A percentage cannot exceed 100.");
    try {
      await createCode({
        code: code.trim(),
        type,
        value: Math.round(v * 100) / 100,
        // End of the chosen day, local time.
        expiresAt: expiresAt ? new Date(`${expiresAt}T23:59:59`).toISOString() : null,
        maxRedemptions: maxRedemptions ? Number(maxRedemptions) : null,
        minSubtotal: minSubtotal ? Number(minSubtotal) : null,
      }).unwrap();
      toast.success(`Code ${code.trim().toUpperCase()} created.`);
      setCode("");
      setValue("");
      setExpiresAt("");
      setMaxRedemptions("");
      setMinSubtotal("");
    } catch (e) {
      toast.error(errorMessage(e, "Could not create the code."));
    }
  };

  const toggle = async (c: DiscountCode) => {
    try {
      await updateCode({ id: c.id, data: { isActive: !c.isActive } }).unwrap();
    } catch (e) {
      toast.error(errorMessage(e, "Could not update the code."));
    }
  };

  const remove = async (c: DiscountCode) => {
    const note = c.orderCount > 0 ? " It has been used, so it will be switched off instead." : "";
    if (!confirm(`Delete ${c.code}?${note}`)) return;
    try {
      await removeCode(c.id).unwrap();
    } catch (e) {
      toast.error(errorMessage(e, "Could not delete the code."));
    }
  };

  const describe = (c: DiscountCode) =>
    [
      c.type === "PERCENT" ? `${c.value}% off` : `${formatUsd(c.value)} off`,
      c.minSubtotal ? `min ${formatUsd(c.minSubtotal)}` : null,
      c.expiresAt ? `until ${new Date(c.expiresAt).toLocaleDateString()}` : null,
      `used ${c.timesRedeemed}${c.maxRedemptions ? ` / ${c.maxRedemptions}` : ""}`,
    ]
      .filter(Boolean)
      .join(" · ");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto bg-white">
        <DialogHeader>
          <DialogTitle>Discount Codes</DialogTitle>
          <DialogDescription>
            Customers enter these in their bag. Discounts apply to items, not shipping.
          </DialogDescription>
        </DialogHeader>

        {canEdit && (
          <div className="rounded-lg border border-gray-200 p-4 space-y-3 bg-gray-50">
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px_100px] gap-3">
              <div>
                <label className={label}>Code</label>
                <Input
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="e.g. WELCOME10"
                  className="border-gray-300 bg-white"
                />
              </div>
              <div>
                <label className={label}>Type</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as DiscountType)}
                  className="w-full h-9 rounded-md border border-gray-300 bg-white px-2 text-sm"
                >
                  <option value="PERCENT">Percent</option>
                  <option value="FIXED">Amount ($)</option>
                </select>
              </div>
              <div>
                <label className={label}>{type === "PERCENT" ? "Percent" : "Amount"}</label>
                <Input
                  inputMode="decimal"
                  value={value}
                  onChange={(e) => setValue(e.target.value.replace(/[^\d.]/g, ""))}
                  placeholder={type === "PERCENT" ? "10" : "5.00"}
                  className="border-gray-300 bg-white"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={label}>Expires (optional)</label>
                <Input
                  type="date"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                  className="border-gray-300 bg-white"
                />
              </div>
              <div>
                <label className={label}>Max uses (optional)</label>
                <Input
                  inputMode="numeric"
                  value={maxRedemptions}
                  onChange={(e) => setMaxRedemptions(e.target.value.replace(/\D/g, ""))}
                  className="border-gray-300 bg-white"
                />
              </div>
              <div>
                <label className={label}>Min subtotal $ (optional)</label>
                <Input
                  inputMode="decimal"
                  value={minSubtotal}
                  onChange={(e) => setMinSubtotal(e.target.value.replace(/[^\d.]/g, ""))}
                  className="border-gray-300 bg-white"
                />
              </div>
            </div>
            <Button
              onClick={create}
              disabled={creating}
              className="bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
            >
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create code"}
            </Button>
          </div>
        )}

        <div className="space-y-2">
          {isLoading ? (
            <p className="text-sm text-gray-500 py-2">Loading…</p>
          ) : codes.length === 0 ? (
            <p className="text-sm text-gray-500 py-2">No discount codes yet.</p>
          ) : (
            codes.map((c) => (
              <div
                key={c.id}
                className="flex items-center gap-3 border-b border-gray-100 pb-2 last:border-b-0"
              >
                <div className="flex-1 min-w-0">
                  <p className={`font-mono text-sm ${c.isActive ? "" : "text-gray-400 line-through"}`}>
                    {c.code}
                  </p>
                  <p className="text-xs text-gray-600">{describe(c)}</p>
                </div>
                {canEdit && (
                  <>
                    <Switch
                      checked={c.isActive}
                      onCheckedChange={() => toggle(c)}
                      aria-label={c.isActive ? "Switch off" : "Switch on"}
                    />
                    <button
                      type="button"
                      onClick={() => remove(c)}
                      className="text-gray-400 hover:text-red-600 cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
