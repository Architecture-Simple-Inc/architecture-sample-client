import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { CheckoutResult } from "@/types/catalog";
import { formatUsd } from "@/lib/catalogUpload";
import PaymentForm, { type PaymentOutcome } from "@/components/payments/PaymentForm";
import PaymentSuccessCard from "@/components/payments/PaymentSuccessCard";

interface Props {
  checkout: CheckoutResult | null;
  email: string;
  name?: string;
  /** Closed before paying: the order is abandoned. */
  onClose: () => void;
  /** Payment went through. Called at once, before the thank-you card. */
  onPaid: () => void;
  /** The buyer is done with the thank-you card. */
  onDone: () => void;
}

/**
 * The payment step: the order's final totals, as priced by the server, then
 * card or bank, then a thank-you card. Card and bank details go straight to
 * Stripe and never touch this site's servers.
 */
export default function CheckoutModal({ checkout, email, name, onClose, onPaid, onDone }: Props) {
  const [outcome, setOutcome] = useState<PaymentOutcome | null>(null);

  const close = () => {
    if (outcome) {
      setOutcome(null);
      onDone();
    } else {
      onClose();
    }
  };

  return (
    <Dialog open={Boolean(checkout)} onOpenChange={(open) => !open && close()}>
      <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto scrollbar-hide bg-white p-0 rounded-2xl sm:rounded-2xl">
        <DialogHeader className="px-6 pt-6 pb-3 border-b border-gray-200 text-left">
          <DialogTitle className="text-lg font-semibold">Payment</DialogTitle>
          <DialogDescription className="text-sm text-gray-500">
            Order {checkout?.orderNumber}
          </DialogDescription>
        </DialogHeader>

        {checkout && (
          <div className="px-6 pb-6 pt-4 space-y-5">
            {outcome ? (
              <PaymentSuccessCard
                outcome={outcome}
                amount={checkout.total}
                reference={`Order ${checkout.orderNumber}`}
                doneLabel="View your order"
                onDone={close}
              />
            ) : (
              <>
                <Totals checkout={checkout} />
                <PaymentForm
                  clientSecret={checkout.clientSecret}
                  amount={checkout.total}
                  billingEmail={email}
                  billingName={name}
                  submitLabel={`Submit order · ${formatUsd(checkout.total)}`}
                  onPaid={(o) => {
                    setOutcome(o);
                    onPaid();
                  }}
                />
              </>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Totals({ checkout }: { checkout: CheckoutResult }) {
  const row = (label: string, value: string, strong = false) => (
    <div className={`flex justify-between ${strong ? "font-semibold text-black pt-2" : ""}`}>
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
  return (
    <div className="text-sm text-gray-700 space-y-1.5">
      {checkout.lines.map((l) => (
        <div key={`${l.productId}:${l.variantId}`} className="flex justify-between gap-3">
          <span className="truncate">
            {l.title}
            {l.size ? ` · ${l.size}` : ""}
            {l.color ? ` · ${l.color}` : ""} × {l.quantity}
          </span>
          <span className="tabular-nums shrink-0">
            {l.promotion && l.regularUnitPrice > l.unitPrice && (
              <span className="line-through text-gray-400 mr-1.5">
                {formatUsd(l.regularUnitPrice * l.quantity)}
              </span>
            )}
            {formatUsd(l.lineTotal)}
          </span>
        </div>
      ))}
      <div className="border-t border-gray-200 pt-2 space-y-1.5">
        {row("Subtotal", formatUsd(checkout.subtotal))}
        {checkout.discount > 0 &&
          row(`Discount (${checkout.discountCode})`, `−${formatUsd(checkout.discount)}`)}
        {checkout.promotionDiscount > 0 && (
          <div className="text-violet-700 normal-case">
            Includes {formatUsd(checkout.promotionDiscount)} promotional savings.
          </div>
        )}
        {checkout.hasPhysical && row("Shipping", "Free")}
        {row("Taxes", formatUsd(checkout.tax))}
        {row("Total", formatUsd(checkout.total), true)}
      </div>
    </div>
  );
}
