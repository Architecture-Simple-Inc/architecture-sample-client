import { loadStripe, type Appearance } from "@stripe/stripe-js";

const STRIPE_PUBLISHABLE_KEY = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY as string | undefined;

/** Guarded: loadStripe(undefined) rejects silently and the form never appears. */
export const stripePromise = STRIPE_PUBLISHABLE_KEY ? loadStripe(STRIPE_PUBLISHABLE_KEY) : null;

/**
 * The site's own type, so Stripe's form reads as part of the page rather
 * than in Stripe's face. This is Tailwind's default sans stack, which is what
 * every page here is set in.
 */
export const SITE_FONT =
  'ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji"';

export const stripeAppearance: Appearance = {
  theme: "stripe",
  variables: {
    fontFamily: SITE_FONT,
    fontSizeBase: "15px",
    colorPrimary: "#111111",
    colorText: "#111827",
    colorTextSecondary: "#6b7280",
    borderRadius: "12px",
  },
};

export const usd = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD" });
