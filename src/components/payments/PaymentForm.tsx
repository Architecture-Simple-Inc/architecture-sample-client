import { useState, type FormEvent } from "react";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import type { PaymentIntent } from "@stripe/stripe-js";
import { ArrowLeft, Landmark, Loader2, Lock } from "lucide-react";
import { stripeAppearance, stripePromise, usd } from "./stripeSetup";

/** How a payment ended, for the thank-you card and whatever records it. */
export interface PaymentOutcome {
  paymentIntentId: string;
  /**
   * succeeded        the money is in.
   * processing       a bank payment is on its way (about 4 business days).
   * verify_deposits  bank details were typed in: Stripe sends two small test
   *                  deposits the payer confirms before the payment starts.
   */
  state: "succeeded" | "processing" | "verify_deposits";
  method: "card" | "bank";
  /** Last four digits of a typed-in bank account. */
  last4?: string;
  /** Where the payer confirms the test deposits. */
  verificationUrl?: string | null;
}

interface PaymentFormProps {
  clientSecret: string;
  amount: number;
  /** Known email of the payer. Stripe needs one for a bank payment. */
  billingEmail?: string;
  billingName?: string;
  /** Defaults to "Pay $X". */
  submitLabel?: string;
  onPaid: (outcome: PaymentOutcome) => void;
}

/**
 * Card or US bank account, in the site's own payment window.
 *
 * Stripe draws the card form and the bank list (sign in to your bank). Below
 * the bank list sits "Other Bank": for a bank that isn't listed, the payer
 * types the routing and account numbers, each twice to catch a typo. Those
 * numbers go from the browser straight to Stripe and never reach this site's
 * server, and Stripe confirms the account with two small test deposits.
 */
export default function PaymentForm(props: PaymentFormProps) {
  if (!stripePromise) {
    return (
      <p className="text-sm text-red-600">
        Payments are not configured on this site (VITE_STRIPE_PUBLISHABLE_KEY is missing).
      </p>
    );
  }
  return (
    <Elements
      key={props.clientSecret}
      stripe={stripePromise}
      options={{ clientSecret: props.clientSecret, appearance: stripeAppearance }}
    >
      <Form {...props} />
    </Elements>
  );
}

/** The ABA routing-number checksum: catches nearly every mistyped digit. */
const routingValid = (r: string) => {
  if (!/^\d{9}$/.test(r)) return false;
  const d = r.split("").map(Number);
  return (3 * (d[0] + d[3] + d[6]) + 7 * (d[1] + d[4] + d[7]) + (d[2] + d[5] + d[8])) % 10 === 0;
};

const outcomeOf = (
  intent: PaymentIntent,
  method: PaymentOutcome["method"],
  last4?: string,
): PaymentOutcome | null => {
  const base = { paymentIntentId: intent.id, method, last4 };
  if (intent.status === "succeeded") return { ...base, state: "succeeded" };
  if (intent.status === "processing") return { ...base, state: "processing" };
  if (
    intent.status === "requires_action" &&
    intent.next_action?.type === "verify_with_microdeposits"
  ) {
    return {
      ...base,
      state: "verify_deposits",
      verificationUrl: intent.next_action.verify_with_microdeposits?.hosted_verification_url ?? null,
    };
  }
  return null;
};

interface BankFields {
  name: string;
  email: string;
  accountType: "checking" | "savings";
  routing: string;
  routing2: string;
  account: string;
  account2: string;
}

function Form({ clientSecret, amount, billingEmail, billingName, submitLabel, onPaid }: PaymentFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [tab, setTab] = useState<string>("card");
  const [otherBank, setOtherBank] = useState(false);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bank, setBank] = useState<BankFields>({
    name: billingName ?? "",
    email: billingEmail ?? "",
    accountType: "checking",
    routing: "",
    routing2: "",
    account: "",
    account2: "",
  });
  const setField = <K extends keyof BankFields>(k: K, v: BankFields[K]) =>
    setBank((b) => ({ ...b, [k]: v }));
  const digits = (v: string, max: number) => v.replace(/\D/g, "").slice(0, max);

  const payWithElement = async () => {
    if (!stripe || !elements) return;
    const { error: stripeError, paymentIntent } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        // Used only by payment methods that leave the site.
        return_url: window.location.href,
        ...(billingEmail
          ? { payment_method_data: { billing_details: { email: billingEmail } } }
          : {}),
      },
      redirect: "if_required",
    });
    if (stripeError) throw new Error(stripeError.message || "Your payment could not be completed.");
    const outcome = paymentIntent && outcomeOf(paymentIntent, tab === "us_bank_account" ? "bank" : "card");
    if (!outcome) throw new Error("Your payment could not be completed. Please try again.");
    onPaid(outcome);
  };

  const bankProblem = (): string | null => {
    if (!bank.name.trim()) return "Enter the account holder's name.";
    if (!/^\S+@\S+\.\S+$/.test(bank.email.trim())) return "Enter your email address.";
    if (!routingValid(bank.routing)) return "That routing number isn't valid. It's the 9 digits at the bottom left of a check.";
    if (bank.routing !== bank.routing2) return "The two routing numbers don't match.";
    if (!/^\d{4,17}$/.test(bank.account)) return "Enter your account number (4 to 17 digits).";
    if (bank.account !== bank.account2) return "The two account numbers don't match.";
    return null;
  };

  const payByTypedBank = async () => {
    if (!stripe) return;
    const problem = bankProblem();
    if (problem) throw new Error(problem);
    const { error: stripeError, paymentIntent } = await stripe.confirmUsBankAccountPayment(clientSecret, {
      payment_method: {
        us_bank_account: {
          routing_number: bank.routing,
          account_number: bank.account,
          account_holder_type: "individual",
          account_type: bank.accountType,
        },
        billing_details: { name: bank.name.trim(), email: bank.email.trim() },
      },
    });
    if (stripeError) throw new Error(stripeError.message || "Your bank payment could not be started.");
    const outcome = paymentIntent && outcomeOf(paymentIntent, "bank", bank.account.slice(-4));
    if (!outcome) throw new Error("Your bank payment could not be started. Please try again.");
    onPaid(outcome);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setPaying(true);
    setError(null);
    try {
      await (otherBank ? payByTypedBank() : payWithElement());
    } catch (err) {
      setError((err as Error).message);
      setPaying(false);
    }
  };

  const input =
    "w-full h-11 rounded-xl border border-gray-300 bg-white px-3 text-[15px] outline-none focus:border-gray-900 focus:ring-2 focus:ring-gray-900/10";
  const label = "block text-sm font-medium text-gray-700 mb-1.5";

  return (
    <form onSubmit={submit} className="space-y-4">
      {/* Kept mounted while "Other Bank" is open, so going back keeps
          whatever was entered. */}
      <div className={otherBank ? "hidden" : ""}>
        <PaymentElement
          options={{
            layout: "tabs",
            // Card and bank only. Link is off too: it would otherwise offer
            // saved details, and Klarna through them, beside the card form.
            wallets: { applePay: "never", googlePay: "never", link: "never" },
            defaultValues: {
              billingDetails: { name: billingName, email: billingEmail },
            },
            ...(billingEmail ? { fields: { billingDetails: { email: "never" } } } : {}),
          }}
          onChange={(e) => setTab(e.value.type)}
          onLoadError={(e) =>
            setError(
              `The payment form could not load: ${e.error?.message || "please refresh and try again."}`,
            )
          }
        />
        {tab === "us_bank_account" && (
          <button
            type="button"
            onClick={() => {
              setOtherBank(true);
              setError(null);
            }}
            className="mt-3 w-full flex items-center gap-3 rounded-xl border border-gray-300 bg-white px-4 py-3 text-left hover:border-gray-900 transition-colors cursor-pointer"
          >
            <span className="h-9 w-9 shrink-0 rounded-lg bg-gray-100 flex items-center justify-center">
              <Landmark className="h-5 w-5 text-gray-700" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-gray-900">Other Bank</span>
              <span className="block text-xs text-gray-500">
                Not listed? Enter your routing and account numbers.
              </span>
            </span>
          </button>
        )}
      </div>

      {otherBank && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => {
              setOtherBank(false);
              setError(null);
            }}
            className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" /> Back to the bank list
          </button>
          <div>
            <label className={label} htmlFor="ob-name">Account holder name</label>
            <input id="ob-name" className={input} autoComplete="name" value={bank.name} onChange={(e) => setField("name", e.target.value)} />
          </div>
          {!billingEmail && (
            <div>
              <label className={label} htmlFor="ob-email">Email</label>
              <input id="ob-email" type="email" className={input} autoComplete="email" value={bank.email} onChange={(e) => setField("email", e.target.value)} />
            </div>
          )}
          <div>
            <span className={label}>Account type</span>
            <div className="grid grid-cols-2 gap-2">
              {(["checking", "savings"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setField("accountType", t)}
                  className={`h-11 rounded-xl border text-sm font-medium cursor-pointer ${
                    bank.accountType === t ? "border-gray-900 bg-gray-900 text-white" : "border-gray-300 bg-white text-gray-700 hover:border-gray-900"
                  }`}
                >
                  {t === "checking" ? "Checking" : "Savings"}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={label} htmlFor="ob-routing">Routing number</label>
              <input id="ob-routing" inputMode="numeric" autoComplete="off" className={input} value={bank.routing} onChange={(e) => setField("routing", digits(e.target.value, 9))} />
            </div>
            <div>
              <label className={label} htmlFor="ob-routing2">Confirm routing number</label>
              <input id="ob-routing2" inputMode="numeric" autoComplete="off" className={input} value={bank.routing2} onChange={(e) => setField("routing2", digits(e.target.value, 9))} onPaste={(e) => e.preventDefault()} />
            </div>
            <div>
              <label className={label} htmlFor="ob-account">Account number</label>
              <input id="ob-account" inputMode="numeric" autoComplete="off" className={input} value={bank.account} onChange={(e) => setField("account", digits(e.target.value, 17))} />
            </div>
            <div>
              <label className={label} htmlFor="ob-account2">Confirm account number</label>
              <input id="ob-account2" inputMode="numeric" autoComplete="off" className={input} value={bank.account2} onChange={(e) => setField("account2", digits(e.target.value, 17))} onPaste={(e) => e.preventDefault()} />
            </div>
          </div>
          <p className="text-xs text-gray-500 leading-relaxed">
            Stripe will send two small deposits to this account within 1–2 business days.
            Confirming their amounts starts the payment, which then takes about 4 business days to clear.
          </p>
          <p className="text-xs text-gray-500 leading-relaxed">
            By selecting Pay, you authorize Architecture Simple to debit the bank account above for{" "}
            {usd(amount)} as a one-time payment, and, if necessary, to credit the account to correct
            an erroneous debit.
          </p>
        </div>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      <button
        type="submit"
        disabled={!stripe || paying}
        className="w-full h-12 rounded-full bg-gray-900 hover:bg-black text-white text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
      >
        {paying ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" /> Processing…
          </>
        ) : (
          <>
            <Lock className="h-3.5 w-3.5" /> {submitLabel ?? `Pay ${usd(amount)}`}
          </>
        )}
      </button>
      <p className="text-xs text-gray-500 text-center">
        Secure payment by Stripe. Card and bank details never reach our servers.
      </p>
    </form>
  );
}
