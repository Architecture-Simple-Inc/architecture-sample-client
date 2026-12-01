import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft, ImageIcon, Loader2, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { useAppDispatch, useAppSelector } from "@/hooks/useRedux";
import { selectCurrentUser } from "@/redux/features/auth/authSlice";
import {
  clearCart,
  MAX_LINE_QUANTITY,
  removeFromCart,
  selectCartItems,
  setQuantity,
} from "@/redux/features/cart/cartSlice";
import {
  useCancelCheckoutMutation,
  useQuoteCartMutation,
  useStartCheckoutMutation,
} from "@/redux/api/shopApi";
import type { CheckoutResult, ShopAddress, ShopQuote } from "@/types/catalog";
import AddressFields, {
  fieldInput,
  fieldLabel,
} from "@/components/catalog/AddressFields";
import {
  countryCodeFor,
  EMPTY_ADDRESS,
  isAddressComplete,
} from "@/lib/shopAddress";
import CheckoutModal from "@/components/catalog/CheckoutModal";
import { formatUsd } from "@/lib/catalogUpload";
import { errorMessage } from "@/lib/errorMessage";

const DIAL_CODES = [
  "+1",
  "+44",
  "+61",
  "+64",
  "+91",
  "+880",
  "+971",
  "+49",
  "+33",
  "+81",
];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const sectionTitle = "text-base font-semibold text-black mb-3";

export default function Cart() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const items = useAppSelector(selectCartItems);
  const user = useAppSelector(selectCurrentUser);

  const hasPhysical = items.some((i) => i.fulfillment === "PHYSICAL");

  // ── Form ──────────────────────────────────────────────────────────
  const [email, setEmail] = useState(user?.email ?? "");
  const [subscribe, setSubscribe] = useState(true);
  const [firstName, setFirstName] = useState(user?.firstName ?? "");
  const [lastName, setLastName] = useState(user?.lastName ?? "");
  const [dial, setDial] = useState("+1");
  const [phone, setPhone] = useState(user?.phoneNumber ?? "");
  const [shipping, setShipping] = useState<ShopAddress>(() => {
    const country = user?.country || EMPTY_ADDRESS.country;
    return {
      ...EMPTY_ADDRESS,
      line1: user?.streetAddress ?? "",
      line2: "",
      city: user?.city ?? "",
      state: user?.stateRegion ?? "",
      postalCode: user?.zipCode ?? "",
      country,
      countryCode: countryCodeFor(country) || "US",
    };
  });
  const [billingSame, setBillingSame] = useState(true);
  const [billing, setBilling] = useState<ShopAddress>(EMPTY_ADDRESS);
  const [discountOpen, setDiscountOpen] = useState(false);
  const [discountInput, setDiscountInput] = useState("");
  const [appliedCode, setAppliedCode] = useState("");
  const [acceptedLicenses, setAcceptedLicenses] = useState<Set<string>>(
    new Set(),
  );
  const [openLicense, setOpenLicense] = useState<string | null>(null);

  // A download-only bag has nothing to ship, so it asks only for a billing address.
  const billingAddress = hasPhysical && billingSame ? shipping : billing;
  const taxAddress = hasPhysical ? shipping : billing;

  // ── Live pricing ──────────────────────────────────────────────────
  const [quoteCart, { isLoading: quoting }] = useQuoteCartMutation();
  const [quote, setQuote] = useState<ShopQuote | null>(null);
  const lineInputs = useMemo(
    () =>
      items.map((i) => ({
        productId: i.productId,
        variantId: i.variantId,
        quantity: i.quantity,
      })),
    [items],
  );
  const taxKey = isAddressComplete(taxAddress)
    ? JSON.stringify([
        taxAddress.line1,
        taxAddress.city,
        taxAddress.state,
        taxAddress.postalCode,
        taxAddress.countryCode,
      ])
    : "";
  const quoteSeq = useRef(0);

  useEffect(() => {
    if (lineInputs.length === 0) {
      setQuote(null);
      return;
    }
    const seq = ++quoteSeq.current;
    const t = setTimeout(async () => {
      try {
        const res = await quoteCart({
          items: lineInputs,
          discountCode: appliedCode || undefined,
          taxAddress: taxKey ? taxAddress : undefined,
        }).unwrap();
        // Only the latest request may update the summary.
        if (seq === quoteSeq.current) setQuote(res.data);
      } catch (e) {
        if (seq === quoteSeq.current)
          toast.error(errorMessage(e, "Could not update your bag."));
      }
    }, 400);
    return () => clearTimeout(t);
    // taxAddress is represented by taxKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lineInputs, appliedCode, taxKey, quoteCart]);

  useEffect(() => {
    if (appliedCode && quote?.discountMessage) {
      toast.error(quote.discountMessage);
      setAppliedCode("");
    }
  }, [quote?.discountMessage, appliedCode]);

  const problemFor = (productId: string, variantId: string | null) =>
    quote?.problems.find(
      (p) => p.productId === productId && p.variantId === variantId,
    )?.message;

  const licensedLines = (quote?.lines ?? []).filter((l) => l.requiresLicense);

  // ── Checkout ──────────────────────────────────────────────────────
  const [startCheckout, { isLoading: starting }] = useStartCheckoutMutation();
  const [cancelCheckout] = useCancelCheckoutMutation();
  const [checkout, setCheckout] = useState<CheckoutResult | null>(null);

  const validate = (): string | null => {
    if (!EMAIL_PATTERN.test(email.trim()))
      return "Enter a valid email address.";
    if (!firstName.trim() || !lastName.trim())
      return "Enter your first and last name.";
    if (hasPhysical && !isAddressComplete(shipping))
      return "Complete your shipping address.";
    if (!isAddressComplete(billingAddress))
      return "Complete your billing address.";
    if (quote?.problems.length) return quote.problems[0].message;
    const missing = licensedLines.find(
      (l) => !acceptedLicenses.has(l.productId),
    );
    if (missing) return `Please accept the license for "${missing.title}".`;
    return null;
  };

  const handleCheckout = async () => {
    const problem = validate();
    if (problem) {
      toast.error(problem);
      return;
    }
    try {
      const res = await startCheckout({
        items: lineInputs,
        email: email.trim(),
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim() ? `${dial} ${phone.trim()}` : undefined,
        subscribeToUpdates: subscribe,
        shippingAddress: hasPhysical ? shipping : undefined,
        billingAddress: hasPhysical && billingSame ? undefined : billing,
        discountCode: appliedCode || undefined,
        acceptedLicenseProductIds: [...acceptedLicenses],
      }).unwrap();
      setCheckout(res.data);
    } catch (e) {
      toast.error(errorMessage(e, "Checkout could not be started."));
    }
  };

  const closeCheckout = () => {
    // Closing without paying abandons that order; the bag stays as it was.
    if (checkout)
      cancelCheckout({ id: checkout.orderId, token: checkout.accessToken });
    setCheckout(null);
  };

  // Paid: the bag empties at once, so it can never be paid for twice. The
  // order page follows when the buyer is done with the thank-you card.
  const handlePaid = () => {
    dispatch(clearCart());
  };

  const showOrder = () => {
    if (!checkout) return;
    const { orderId, accessToken } = checkout;
    setCheckout(null);
    navigate(`/shop/order/${orderId}?token=${accessToken}&placed=1`, {
      replace: true,
    });
  };

  // ── Empty bag ─────────────────────────────────────────────────────
  if (items.length === 0 && !checkout) {
    return (
      <div className="w-full max-w-6xl mx-auto px-4 md:px-0 py-24 text-center">
        <p className="text-sm text-gray-700 mb-4">
          Your bag is empty
        </p>
        <Link to="/shop" className="text-sm underline">
          Continue shopping
        </Link>
      </div>
    );
  }

  const taxLabel =
    quote?.taxCalculated === true
      ? formatUsd(quote.tax)
      : quote?.taxCalculated === false
        ? formatUsd(0)
        : "Calculated with address";

  return (
    <div className="w-full max-w-6xl mx-auto mt-2 px-4 md:px-0 pb-24">
      <button
        type="button"
        onClick={() => navigate("/shop")}
        className="flex items-center gap-1 text-sm text-gray-700 hover:text-black mb-4 cursor-pointer"
      >
        <ChevronLeft className="h-4 w-4" /> Back to shop
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-10 lg:gap-16">
        {/* ── Left: details ───────────────────────────────────────── */}
        <div className="order-2 lg:order-1 max-w-md w-full space-y-8">
          <section>
            <h2 className={sectionTitle}>Contact information</h2>
            <label htmlFor="email" className={fieldLabel}>
              Email address
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`${fieldInput} normal-case`}
            />
            <label className="mt-3 flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={subscribe}
                onChange={(e) => setSubscribe(e.target.checked)}
                className="accent-black"
              />
              Subscribe to updates and notifications
            </label>
          </section>

          <section>
            <h2 className={sectionTitle}>
              {hasPhysical ? "Shipping address" : "Billing address"}
            </h2>
            <div className="grid grid-cols-2 gap-3 mb-4">
              <div>
                <label htmlFor="firstName" className={fieldLabel}>
                  First name
                </label>
                <input
                  id="firstName"
                  autoComplete="given-name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className={fieldInput}
                />
              </div>
              <div>
                <label htmlFor="lastName" className={fieldLabel}>
                  Last name
                </label>
                <input
                  id="lastName"
                  autoComplete="family-name"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className={fieldInput}
                />
              </div>
            </div>

            {hasPhysical ? (
              <AddressFields
                value={shipping}
                onChange={setShipping}
                idPrefix="shipping"
              />
            ) : (
              <AddressFields
                value={billing}
                onChange={setBilling}
                idPrefix="billing"
              />
            )}

            <div className="mt-4">
              <label htmlFor="phone" className={fieldLabel}>
                Phone number
              </label>
              <div className="flex gap-2">
                <select
                  aria-label="Country calling code"
                  value={dial}
                  onChange={(e) => setDial(e.target.value)}
                  className="h-10 rounded-md border border-gray-400 bg-white px-2 text-sm"
                >
                  {DIAL_CODES.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <input
                  id="phone"
                  type="tel"
                  autoComplete="tel-national"
                  placeholder="123 456 7890"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={fieldInput}
                />
              </div>
            </div>

            {hasPhysical && (
              <label className="mt-4 flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={billingSame}
                  onChange={(e) => setBillingSame(e.target.checked)}
                  className="accent-black"
                />
                Use shipping address as billing address
              </label>
            )}
          </section>

          {hasPhysical && !billingSame && (
            <section>
              <h2 className={sectionTitle}>Billing address</h2>
              <AddressFields
                value={billing}
                onChange={setBilling}
                idPrefix="billing"
              />
            </section>
          )}

          {licensedLines.length > 0 && (
            <section>
              <h2 className={sectionTitle}>Plan License Agreement</h2>
              <div className="space-y-3">
                {licensedLines.map((l) => (
                  <div key={l.productId} className="rounded-lg border border-gray-300 p-3">
                    <label className="flex items-start gap-2 text-sm text-gray-800 cursor-pointer">
                      <input
                        type="checkbox"
                        className="mt-0.5 accent-black"
                        checked={acceptedLicenses.has(l.productId)}
                        onChange={(e) =>
                          setAcceptedLicenses((prev) => {
                            const next = new Set(prev);
                            if (e.target.checked) next.add(l.productId);
                            else next.delete(l.productId);
                            return next;
                          })
                        }
                      />
                      <span>
                        I accept the single-construction-use license for "
                        {l.title}". Acceptance of this agreement constitutes a
                        digital signature from the purchaser.
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenLicense(
                          openLicense === l.productId ? null : l.productId,
                        )
                      }
                      className="mt-2 text-xs underline text-gray-600 cursor-pointer"
                    >
                      {openLicense === l.productId
                        ? "Hide license"
                        : "Read license"}
                    </button>
                    {openLicense === l.productId && (
                      <p className="mt-2 text-xs text-gray-700 whitespace-pre-line max-h-56 overflow-y-auto">
                        {l.licenseText}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          <button
            type="button"
            onClick={handleCheckout}
            disabled={starting || quoting || items.length === 0}
            className="w-full h-11 rounded-lg bg-gray-500 hover:bg-gray-800 text-white text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            {starting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Check out
          </button>
          <p className="text-xs text-gray-500 -mt-6">
            You'll enter payment details in the next step. By ordering you agree
            to our{" "}
            <Link to="/media-copyright" className="underline">
              Shop Policy
            </Link>
            .
          </p>
        </div>

        {/* ── Right: order summary ────────────────────────────────── */}
        <aside className="order-1 lg:order-2 w-full max-w-md lg:justify-self-start">
          <h2 className={sectionTitle}>Order summary</h2>
          <div className="space-y-5">
            {items.map((item) => {
              const problem = problemFor(item.productId, item.variantId);
              // The server's current price wins over the one saved in the bag.
              const priced = quote?.lines.find(
                (l) =>
                  l.productId === item.productId &&
                  l.variantId === item.variantId,
              );
              const lineTotal = priced
                ? priced.unitPrice * item.quantity
                : item.price * item.quantity;
              return (
                <div key={item.key} className="flex gap-4">
                  <Link
                    to={`/shop/${item.slug}`}
                    className="h-16 w-16 shrink-0 rounded-md bg-gray-100 overflow-hidden"
                  >
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="h-full w-full flex items-center justify-center">
                        <ImageIcon className="h-5 w-5 text-gray-300" />
                      </span>
                    )}
                  </Link>
                  <div className="flex-1 min-w-0 text-sm text-gray-800">
                    <div className="flex justify-between gap-3">
                      <span className="truncate">{item.title}</span>
                      <span className="tabular-nums">
                        {priced?.promotion &&
                          priced.regularUnitPrice > priced.unitPrice && (
                            <span className="line-through text-gray-400 mr-1.5">
                              {formatUsd(
                                priced.regularUnitPrice * item.quantity,
                              )}
                            </span>
                          )}
                        {formatUsd(lineTotal)}
                      </span>
                    </div>
                    {priced?.promotion && (
                      <div className="text-violet-700 normal-case">
                        {priced.promotion.title} · {priced.promotion.summary}
                      </div>
                    )}
                    {priced?.promotionNote && (
                      <div className="text-gray-500 normal-case">
                        {priced.promotionNote}
                      </div>
                    )}
                    {item.size && (
                      <div className="flex justify-between text-gray-600">
                        <span>Size</span>
                        <span>{item.size}</span>
                      </div>
                    )}
                    {item.color && (
                      <div className="flex justify-between text-gray-600">
                        <span>Color</span>
                        <span>{item.color}</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center text-gray-600 mt-1">
                      <span>Qty</span>
                      <span className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          disabled={item.quantity >= MAX_LINE_QUANTITY}
                          onClick={() =>
                            dispatch(
                              setQuantity({
                                key: item.key,
                                quantity: item.quantity + 1,
                              }),
                            )
                          }
                          className="disabled:opacity-30 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                        <span className="tabular-nums w-4 text-center">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() =>
                            item.quantity <= 1
                              ? dispatch(removeFromCart(item.key))
                              : dispatch(
                                  setQuantity({
                                    key: item.key,
                                    quantity: item.quantity - 1,
                                  }),
                                )
                          }
                          className="cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => dispatch(removeFromCart(item.key))}
                      className="mt-1 text-xs underline text-gray-500 hover:text-black cursor-pointer"
                    >
                      Remove
                    </button>
                    {problem && (
                      <p className="mt-1 text-red-600 normal-case">{problem}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-8 space-y-2 text-sm text-gray-800">
            <Row
              label="Subtotal"
              value={quote ? formatUsd(quote.subtotal) : "—"}
            />
            {quote && quote.discount > 0 && (
              <Row
                label={`Discount (${quote.discountCode})`}
                value={`−${formatUsd(quote.discount)}`}
              />
            )}
            {quote && quote.promotionDiscount > 0 && (
              <div className="text-violet-700 normal-case">
                You save {formatUsd(quote.promotionDiscount)} with promotional
                pricing (included above).
              </div>
            )}
            <Row
              label="Shipping"
              value={
                !hasPhysical
                  ? "Not required"
                  : quote
                    ? quote.shipping > 0
                      ? formatUsd(quote.shipping)
                      : "Free"
                    : "—"
              }
            />
            <Row label="Taxes" value={taxLabel} />
            <div className="pt-3">
              <Row
                label="Total"
                value={quote ? formatUsd(quote.total) : "—"}
                strong
              />
            </div>
            {quoting && (
              <p className="flex items-center gap-1 text-xs text-gray-500">
                <Loader2 className="h-3 w-3 animate-spin" /> Updating…
              </p>
            )}
          </div>

          {/* Discount code */}
          <div className="mt-4 text-sm">
            {appliedCode ? (
              <p className="text-gray-700">
                Code {appliedCode} applied ·{" "}
                <button
                  type="button"
                  onClick={() => setAppliedCode("")}
                  className="underline cursor-pointer"
                >
                  Remove
                </button>
              </p>
            ) : discountOpen ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (discountInput.trim())
                    setAppliedCode(discountInput.trim().toUpperCase());
                }}
                className="flex gap-2 max-w-xs"
              >
                <input
                  aria-label="Discount Code"
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  placeholder="Discount Code"
                  className={fieldInput}
                />
                <button
                  type="submit"
                  className="h-10 px-4 rounded-md border border-gray-400 text-sm hover:bg-black hover:text-white cursor-pointer"
                >
                  Apply
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setDiscountOpen(true)}
                className="underline text-gray-600 hover:text-black cursor-pointer"
              >
                Discount Code
              </button>
            )}
          </div>
        </aside>
      </div>

      <CheckoutModal
        checkout={checkout}
        email={email.trim()}
        name={`${firstName.trim()} ${lastName.trim()}`.trim()}
        onClose={closeCheckout}
        onPaid={handlePaid}
        onDone={showOrder}
      />
    </div>
  );
}

function Row({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div
      className={`flex justify-between gap-4 ${strong ? "font-semibold text-black" : ""}`}
    >
      <span>{label}</span>
      <span className="tabular-nums text-right">{value}</span>
    </div>
  );
}
