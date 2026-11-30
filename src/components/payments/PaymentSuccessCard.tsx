import { CheckCircle2, ExternalLink } from "lucide-react";
import type { PaymentOutcome } from "./PaymentForm";
import { usd } from "./stripeSetup";

interface PaymentSuccessCardProps {
  outcome: PaymentOutcome;
  amount: number;
  /** Order or reference number shown to the payer. */
  reference?: string;
  /** Defaults to "Done". */
  doneLabel?: string;
  onDone?: () => void;
}

/** Shown once a payment goes through: the thank-you, and what happens next. */
export default function PaymentSuccessCard({
  outcome,
  amount,
  reference,
  doneLabel = "Done",
  onDone,
}: PaymentSuccessCardProps) {
  const method =
    outcome.method === "bank"
      ? `Bank account${outcome.last4 ? ` •••• ${outcome.last4}` : ""}`
      : "Card";
  const row = (label: string, value: string) => (
    <div className="flex justify-between gap-4 text-sm">
      <span className="text-gray-500">{label}</span>
      <span className="font-medium text-gray-900 text-right break-all">{value}</span>
    </div>
  );

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 text-center space-y-5">
      <div className="mx-auto h-14 w-14 rounded-full bg-green-50 flex items-center justify-center">
        <CheckCircle2 className="h-8 w-8 text-green-600" />
      </div>
      <div className="space-y-1">
        <h3 className="text-lg font-semibold text-gray-900">Payment received — thank you</h3>
        {outcome.method === "bank" && outcome.state !== "succeeded" && (
          <p className="text-sm text-gray-600">
            {outcome.state === "verify_deposits"
              ? "Your bank payment will start once you confirm two small test deposits."
              : "Your bank payment is processing and usually clears in 4 business days."}
          </p>
        )}
      </div>

      <div className="rounded-xl bg-gray-50 px-4 py-3 space-y-2 text-left">
        {row("Amount", usd(amount))}
        {reference && row("Reference", reference)}
        {row("Paid with", method)}
      </div>

      {outcome.state === "verify_deposits" && (
        <div className="text-left space-y-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
          <p className="text-sm text-amber-900">
            Stripe will send two small deposits to your bank account within 1–2 business days.
            When they arrive, confirm their amounts to start the payment. Keep this link — you'll
            need it then.
          </p>
          {outcome.verificationUrl && (
            <a
              href={outcome.verificationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-amber-900 underline underline-offset-4"
            >
              Confirm the deposits <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      )}

      {onDone && (
        <button
          type="button"
          onClick={onDone}
          className="w-full h-12 rounded-full bg-gray-900 hover:bg-black text-white text-sm font-semibold cursor-pointer"
        >
          {doneLabel}
        </button>
      )}
    </div>
  );
}
