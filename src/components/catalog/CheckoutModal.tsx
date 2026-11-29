import { useState } from "react";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { Loader2, Lock } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { CheckoutResult } from "@/types/catalog";
import { formatUsd } from "@/lib/catalogUpload";

const STRIPE_PUBLISHABLE_KEY = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY as
  | string
  | undefined;
// Guarded: loadStripe(undefined) rejects silently and the card form never appears.
const stripePromise = STRIPE_PUBLISHABLE_KEY ? loadStripe(STRIPE_PUBLISHABLE_KEY) : null;

interface Props {
  checkout: CheckoutResult | null;
  email: string;
  onClose: () => void;
  /** Payment succeeded (no redirect was needed). */
  onPaid: () => void;
}

/**
 * The payment step: the order's final totals, as priced by the server, and
 * Stripe's card form. Card details go straight to Stripe and never touch this
 * site's servers.
 */
export default function CheckoutModal({ checkout, email, onClose, onPaid }: Props) {
  return (
    <Dialog open={Boolean(checkout)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto bg-white p-0 rounded-xl">
        <DialogHeader className="px-6 pt-6 pb-3 border-b border-gray-200">
          <DialogTitle className="text-lg font-semibold">
            Payment
          </DialogTitle>
          <DialogDescription className="text-sm text-gray-500">
            Order {checkout?.orderNumber}
          </DialogDescription>
        </DialogHeader>

        {checkout && (
          <div className="px-6 pb-6 pt-4 space-y-5">
            <Totals checkout={checkout} />
            {stripePromise ? (
              <Elements
                stripe={stripePromise}
                options={{
                  clientSecret: checkout.clientSecret,
                  appearance: {
                    theme: "stripe",
                    variables: { borderRadius: "6px", colorPrimary: "#111111" },
                  },
                }}
              >
                <PayForm checkout={checkout} email={email} onPaid={onPaid} />
              </Elements>
            ) : (
              <p className="text-sm text-red-600">
                Payments are not configured on this site
                (VITE_STRIPE_PUBLISHABLE_KEY is missing).
              </p>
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
        {checkout.hasPhysical &&
          row("Shipping", checkout.shipping > 0 ? formatUsd(checkout.shipping) : "Free")}
        {row("Taxes", formatUsd(checkout.tax))}
        {row("Total", formatUsd(checkout.total), true)}
      </div>
    </div>
  );
}

function PayForm({
  checkout,
  email,
  onPaid,
}: {
  checkout: CheckoutResult;
  email: string;
  onPaid: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setPaying(true);
    setError(null);

    const returnUrl = `${window.location.origin}/shop/order/${checkout.orderId}?token=${checkout.accessToken}&placed=1`;
    const { error: stripeError, paymentIntent } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        // Used only by payment methods that leave the site (bank redirects).
        return_url: returnUrl,
        payment_method_data: { billing_details: { email } },
      },
      redirect: "if_required",
    });

    if (stripeError) {
      setError(stripeError.message || "Your payment could not be completed.");
      setPaying(false);
      return;
    }
    if (paymentIntent && ["succeeded", "processing"].includes(paymentIntent.status)) {
      onPaid();
      return;
    }
    setError("Your payment could not be completed. Please try another card.");
    setPaying(false);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <PaymentElement options={{ layout: "tabs" }} />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        type="submit"
        disabled={!stripe || paying}
        className="w-full h-11 rounded-lg bg-gray-800 hover:bg-black text-white text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
      >
        {paying ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" /> Processing…
          </>
        ) : (
          <>
            <Lock className="h-3.5 w-3.5" /> Submit order · {formatUsd(checkout.total)}
          </>
        )}
      </button>
      <p className="text-xs text-gray-500 text-center">
        Secure payment by Stripe. Card details never reach our servers.
      </p>
    </form>
  );
}
