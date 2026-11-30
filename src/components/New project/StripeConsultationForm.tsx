import React, { useState } from "react";
import PaymentForm, { type PaymentOutcome } from "@/components/payments/PaymentForm";
import PaymentSuccessCard from "@/components/payments/PaymentSuccessCard";

interface StripeConsultationFormProps {
  clientSecret: string;
  amount: number;
  clientEmail: string;
  clientName?: string;
  /**
   * The fee went through (or, by bank, is on its way). Called at once, so the
   * caller can record it before anything else happens.
   */
  onSuccess: (paymentIntentId: string, outcome: PaymentOutcome) => void | Promise<void>;
  /** The client is done with the thank-you card. Omit to hide its button. */
  onDone?: () => void;
  doneLabel?: string;
}

/**
 * The consultation fee: card or bank, in the same payment form as the Shop
 * and the project payments, then the thank-you card.
 */
const StripeConsultationForm: React.FC<StripeConsultationFormProps> = ({
  clientSecret,
  amount,
  clientEmail,
  clientName,
  onSuccess,
  onDone,
  doneLabel,
}) => {
  const [outcome, setOutcome] = useState<PaymentOutcome | null>(null);

  if (outcome) {
    return (
      <PaymentSuccessCard
        outcome={outcome}
        amount={amount}
        reference="Consultation fee"
        doneLabel={doneLabel}
        onDone={onDone}
      />
    );
  }

  return (
    <div className="space-y-3">
      <PaymentForm
        clientSecret={clientSecret}
        amount={amount}
        billingEmail={clientEmail || undefined}
        billingName={clientName}
        submitLabel="Pay Consultation Fee"
        onPaid={(o) => {
          setOutcome(o);
          void onSuccess(o.paymentIntentId, o);
        }}
      />
      <p className="text-xs text-center text-slate-500">
        Your project request will be submitted after payment.
      </p>
    </div>
  );
};

export default StripeConsultationForm;
