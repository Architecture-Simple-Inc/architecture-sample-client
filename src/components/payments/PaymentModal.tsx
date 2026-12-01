import { useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import PaymentForm, { type PaymentOutcome } from "./PaymentForm";
import PaymentSuccessCard from "./PaymentSuccessCard";

interface PaymentModalProps {
  open: boolean;
  /** Closing after a payment counts as Done. */
  onClose: () => void;
  title: string;
  subtitle?: string;
  /** What is being paid for, above the form. */
  summary?: ReactNode;
  amount: number;
  /** Null while the payment is being prepared. */
  clientSecret: string | null;
  billingEmail?: string;
  billingName?: string;
  reference?: string;
  submitLabel?: string;
  /** Called as soon as the payment goes through, before the thank-you card. */
  onPaid: (outcome: PaymentOutcome) => void;
  doneLabel?: string;
}

/**
 * The site's payment window: a rounded card in the site's own type, card or
 * bank, then a thank-you card. It scrolls when the screen is short, without a
 * scrollbar showing.
 */
export default function PaymentModal({
  open,
  onClose,
  title,
  subtitle,
  summary,
  amount,
  clientSecret,
  billingEmail,
  billingName,
  reference,
  submitLabel,
  onPaid,
  doneLabel,
}: PaymentModalProps) {
  const [outcome, setOutcome] = useState<PaymentOutcome | null>(null);

  const close = () => {
    setOutcome(null);
    onClose();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto scrollbar-hide bg-white p-0 rounded-2xl sm:rounded-2xl">
        <DialogHeader className="px-6 pt-6 pb-3 border-b border-gray-200 text-left">
          <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
          {subtitle && (
            <DialogDescription className="text-sm text-gray-500">{subtitle}</DialogDescription>
          )}
        </DialogHeader>
        <div className="px-6 pb-6 pt-4 space-y-5">
          {outcome ? (
            <PaymentSuccessCard
              outcome={outcome}
              amount={amount}
              reference={reference}
              doneLabel={doneLabel}
              onDone={close}
            />
          ) : (
            <>
              {summary}
              {clientSecret ? (
                <PaymentForm
                  clientSecret={clientSecret}
                  amount={amount}
                  billingEmail={billingEmail}
                  billingName={billingName}
                  submitLabel={submitLabel}
                  onPaid={(o) => {
                    setOutcome(o);
                    onPaid(o);
                  }}
                />
              ) : (
                <div className="flex items-center justify-center gap-2 py-10 text-sm text-gray-500">
                  <Loader2 className="h-4 w-4 animate-spin" /> Preparing secure payment…
                </div>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
