import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { CheckCircle2, Download, ImageIcon, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  useConfirmShopOrderMutation,
  useGetOrderDownloadMutation,
  useGetShopOrderQuery,
  useRequestShopRefundMutation,
} from "@/redux/api/shopApi";
import { ORDER_STATUS_LABELS, type ShopAddress, type ShopOrder } from "@/types/catalog";
import { formatBytes, formatUsd } from "@/lib/catalogUpload";
import { errorMessage } from "@/lib/errorMessage";

// The site's own type: small, medium-weight sentence case for section labels.
const label = "text-sm font-semibold text-gray-900";

/**
 * One order, reached from the receipt email's private link (or straight after
 * paying). Shows the receipt, downloads, tracking and refund requests.
 */
export default function ShopOrderPage() {
  const { id = "" } = useParams();
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const justPlaced = params.get("placed") === "1";

  const { data, isLoading, isError, refetch } = useGetShopOrderQuery(
    { id, token },
    { skip: !id || !token },
  );
  const [confirm] = useConfirmShopOrderMutation();
  const order = data?.data;

  // Right after paying, the webhook may not have landed yet. Ask the API to
  // check with Stripe, a few times, until the order shows as paid.
  const tries = useRef(0);
  useEffect(() => {
    if (!order || order.status !== "PENDING_PAYMENT" || tries.current >= 8) return;
    const t = setTimeout(async () => {
      tries.current += 1;
      try {
        await confirm({ id, token }).unwrap();
      } catch {
        /* the next attempt, or the webhook, will catch up */
      }
      refetch();
    }, tries.current === 0 ? 0 : 2500);
    return () => clearTimeout(t);
  }, [order, confirm, id, token, refetch]);

  if (!token) {
    return <Message text="This order link is incomplete. Please use the link from your receipt email." />;
  }
  if (isLoading) {
    return (
      <div className="flex justify-center py-32">
        <Loader2 className="h-8 w-8 animate-spin text-gray-500" />
      </div>
    );
  }
  if (isError || !order) {
    return <Message text="We couldn't find that order. Please check the link from your receipt email." />;
  }

  const pending = order.status === "PENDING_PAYMENT";
  // Paid by bank and still clearing: nothing ships or downloads until it does.
  const clearing = order.status === "PAYMENT_PROCESSING";
  const isPaidish = ["PAID", "SHIPPED", "DOWNLOADED", "REFUND_REQUESTED", "REFUNDED"].includes(order.status);

  return (
    <div className="w-full max-w-6xl mx-auto mt-2 px-4 md:px-0 pb-24">
      <div className="max-w-3xl">
        {(justPlaced || pending || clearing) && order.status !== "CANCELED" && (
          <div className="flex items-start gap-3 rounded-xl border border-gray-300 bg-white p-5 mb-8">
            {pending ? (
              <Loader2 className="h-6 w-6 animate-spin text-gray-500 shrink-0" />
            ) : (
              <CheckCircle2 className="h-6 w-6 text-green-600 shrink-0" />
            )}
            <div>
              <h1 className="text-xl">
                {pending ? "Confirming your payment…" : "Thank you for your order!"}
              </h1>
              <p className="text-sm text-gray-600 mt-1">
                {pending
                  ? "This usually takes a few seconds."
                  : clearing
                    ? `Your bank payment is processing and usually clears in 4 business days. We'll email your receipt to ${order.email} then, and ship or release your downloads as soon as it clears.`
                    : `A receipt has been sent to ${order.email}. Keep it — its link brings you back to this page.`}
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-gray-300">
          <h2 className="text-lg">Order {order.orderNumber}</h2>
          <span className="text-xs font-medium px-2.5 py-1 rounded-full border border-gray-400">
            {ORDER_STATUS_LABELS[order.status]}
          </span>
        </div>
        <p className="text-sm text-gray-500 mt-2">
          Placed {new Date(order.createdAt).toLocaleDateString()}
          {order.paidAt ? ` · Paid ${new Date(order.paidAt).toLocaleDateString()}` : ""}
        </p>

        {order.status === "CANCELED" && (
          <p className="mt-6 text-sm text-gray-700">
            This checkout was not completed and no payment was taken.{" "}
            <Link to="/shop" className="underline">
              Back to the Shop
            </Link>
          </p>
        )}

        {/* Items */}
        <div className="mt-6 space-y-5">
          {order.items.map((item) => (
            <OrderItemRow key={item.id} order={order} item={item} token={token} />
          ))}
        </div>

        {/* Totals */}
        <div className="mt-8 max-w-sm ml-auto space-y-1.5 text-sm text-gray-800">
          <Row label="Subtotal" value={formatUsd(order.subtotal)} />
          {order.discount > 0 && (
            <Row label={`Discount (${order.discountCode})`} value={`−${formatUsd(order.discount)}`} />
          )}
          {order.promotionDiscount > 0 && (
            <div className="text-violet-700 normal-case">
              You saved {formatUsd(order.promotionDiscount)} with promotional pricing.
            </div>
          )}
          {order.items.some((i) => i.fulfillment === "PHYSICAL") && (
            <Row
              label="Shipping"
              value={order.shipping > 0 ? formatUsd(order.shipping) : "Free"}
            />
          )}
          <Row label="Taxes" value={formatUsd(order.tax)} />
          <div className="pt-2 font-semibold text-black">
            <Row label={isPaidish ? "Total paid" : "Total"} value={formatUsd(order.total)} />
          </div>
          {order.refunded > 0 && <Row label="Refunded" value={`−${formatUsd(order.refunded)}`} />}
          {isPaidish && (
            <a
              href={`${import.meta.env.VITE_API_BASE_URL}/shop/orders/${order.id}/receipt?token=${encodeURIComponent(token)}`}
              className="mt-3 inline-flex items-center gap-1.5 text-sm underline text-gray-700 hover:text-black"
            >
              <Download className="h-4 w-4" /> Download receipt (PDF)
            </a>
          )}
        </div>

        {/* Shipping */}
        {order.shippingAddress && (
          <div className="mt-10 grid sm:grid-cols-2 gap-6">
            <div>
              <h3 className={`${label} mb-2`}>Shipping to</h3>
              <AddressBlock address={order.shippingAddress} />
            </div>
            <div>
              <h3 className={`${label} mb-2`}>Delivery</h3>
              {order.trackingNumber ? (
                <p className="text-sm text-gray-700">
                  Shipped {order.shippedAt ? new Date(order.shippedAt).toLocaleDateString() : ""}
                  {order.carrier ? ` via ${order.carrier}` : ""}
                  <br />
                  Tracking number: <span className="font-medium">{order.trackingNumber}</span>
                </p>
              ) : (
                <p className="text-sm text-gray-600">
                  {isPaidish
                    ? "We'll email your tracking number as soon as it ships."
                    : "—"}
                </p>
              )}
            </div>
          </div>
        )}

        {isPaidish && <RefundSection order={order} token={token} />}

        <p className="mt-12 text-xs text-gray-500">
          Questions about your order? Email{" "}
          <a href="mailto:contactus@architecturesimple.com" className="underline">
            contactus@architecturesimple.com
          </a>{" "}
          with your order number. See our{" "}
          <Link to="/media-copyright" className="underline">
            Shop Policy
          </Link>
          .
        </p>
      </div>
    </div>
  );
}

function OrderItemRow({
  order,
  item,
  token,
}: {
  order: ShopOrder;
  item: ShopOrder["items"][number];
  token: string;
}) {
  const [getDownload] = useGetOrderDownloadMutation();
  const [busyFile, setBusyFile] = useState<string | null>(null);
  const [showLicense, setShowLicense] = useState(false);

  const download = async (fileId: string) => {
    setBusyFile(fileId);
    try {
      const res = await getDownload({ id: order.id, token, itemId: item.id, fileId }).unwrap();
      // The link expires in minutes; follow it straight away.
      window.location.href = res.data.url;
    } catch (e) {
      toast.error(errorMessage(e, "The download could not be started."));
    } finally {
      setBusyFile(null);
    }
  };

  const options = [item.size && `Size ${item.size}`, item.color].filter(Boolean).join(" · ");

  return (
    <div className="flex gap-4">
      <div className="h-20 w-20 shrink-0 rounded-md bg-gray-100 overflow-hidden">
        {item.imageUrl ? (
          <img src={item.imageUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="h-full w-full flex items-center justify-center">
            <ImageIcon className="h-5 w-5 text-gray-300" />
          </span>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex justify-between gap-3">
          <div className="min-w-0">
            {item.slug ? (
              <Link to={`/shop/${item.slug}`} className="text-sm hover:underline">
                {item.title}
              </Link>
            ) : (
              <span className="text-sm">{item.title}</span>
            )}
            <p className="text-xs text-gray-600">
              {[options, `Qty ${item.quantity}`].filter(Boolean).join(" · ")}
            </p>
            {item.promotion && (
              <p className="text-xs text-violet-700">
                Promotional price
                {item.promotion.regularUnitPrice !== null &&
                  ` · regular ${formatUsd(item.promotion.regularUnitPrice)} each`}
              </p>
            )}
            {item.promotion?.termsText && (
              <details className="text-xs text-gray-600 mt-1">
                <summary className="cursor-pointer">Promotion terms</summary>
                <div className="mt-1 whitespace-pre-line">{item.promotion.termsText}</div>
              </details>
            )}
          </div>
          <span className="text-sm tabular-nums">{formatUsd(item.lineTotal)}</span>
        </div>

        {item.files.length > 0 && (
          <div className="mt-2 space-y-1.5">
            {item.files.map((f) => (
              <button
                key={f.id}
                type="button"
                disabled={busyFile !== null}
                onClick={() => download(f.id)}
                className="flex items-center gap-2 rounded-lg border border-black px-3 py-1.5 text-xs hover:bg-black hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
              >
                {busyFile === f.id ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                {f.fileName}
                <span className="text-gray-500">({formatBytes(f.size)})</span>
              </button>
            ))}
            {!item.downloaded && (
              <p className="text-[11px] text-gray-500">
                Digital items can't be refunded once downloaded.
              </p>
            )}
          </div>
        )}
        {item.fulfillment === "DIGITAL" && order.status === "REFUND_REQUESTED" && (
          <p className="mt-2 text-xs text-gray-600">
            Downloads are paused while your refund request is reviewed.
          </p>
        )}

        {item.licenseText && (
          <div className="mt-2">
            <button
              type="button"
              onClick={() => setShowLicense((s) => !s)}
              className="text-[11px] underline text-gray-600 cursor-pointer"
            >
              {showLicense ? "Hide license" : "View your plan license"}
            </button>
            {showLicense && (
              <p className="mt-2 text-xs text-gray-700 whitespace-pre-line border-l-2 border-gray-300 pl-3">
                {item.licenseText}
                {item.licenseAcceptedAt &&
                  `\n\nAccepted ${new Date(item.licenseAcceptedAt).toLocaleString()}.`}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function RefundSection({ order, token }: { order: ShopOrder; token: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [requestRefund, { isLoading }] = useRequestShopRefundMutation();

  const submit = async () => {
    if (reason.trim().length < 5) {
      toast.error("Please tell us briefly why you'd like a refund.");
      return;
    }
    try {
      await requestRefund({ id: order.id, token, reason: reason.trim() }).unwrap();
      toast.success("Refund request sent. We'll email you once it's reviewed.");
      setOpen(false);
      setReason("");
    } catch (e) {
      toast.error(errorMessage(e, "Your request could not be sent."));
    }
  };

  return (
    <section id="refund" className="mt-12 pt-6 border-t border-gray-300">
      <h3 className={`${label} mb-3`}>Refunds</h3>

      {order.refundRequests.map((r) => (
        <p key={r.id} className="text-sm text-gray-700 mb-2">
          Refund of {formatUsd(r.amount)} requested {new Date(r.createdAt).toLocaleDateString()} —{" "}
          <span className="font-medium">
            {r.status === "PENDING" ? "under review" : r.status === "APPROVED" ? "approved" : "declined"}
          </span>
        </p>
      ))}

      {order.refund.eligible ? (
        open ? (
          <div className="max-w-md space-y-3">
            <p className="text-sm text-gray-700">
              Refund amount: <strong>{formatUsd(order.refund.amount)}</strong>
              {order.refund.reason ? ` (${order.refund.reason})` : ""}
            </p>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Why would you like a refund?"
              rows={4}
              className="w-full rounded-md border border-gray-400 p-2 text-sm outline-none focus:border-black"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={submit}
                disabled={isLoading}
                className="px-4 py-2 rounded-lg bg-gray-800 text-white text-sm font-medium hover:bg-black disabled:opacity-50 cursor-pointer"
              >
                {isLoading ? "Sending…" : "Send request"}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-4 py-2 rounded-lg border border-gray-400 text-sm cursor-pointer"
              >
                Cancel
              </button>
            </div>
            <p className="text-[11px] text-gray-500">
              Physical items should be returned unused in their original packaging. We'll
              reply with return instructions.
            </p>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="text-sm underline cursor-pointer"
          >
            Request a refund
          </button>
        )
      ) : (
        order.refundRequests.length === 0 &&
        order.refund.reason && <p className="text-sm text-gray-600">{order.refund.reason}</p>
      )}
    </section>
  );
}

function AddressBlock({ address }: { address: ShopAddress }) {
  return (
    <p className="text-sm text-gray-700">
      {[
        address.name,
        address.line1,
        address.line2,
        [address.city, address.state, address.postalCode].filter(Boolean).join(", "),
        address.country,
      ]
        .filter(Boolean)
        .map((line, i) => (
          <span key={i} className="block">
            {line}
          </span>
        ))}
    </p>
  );
}

function Row({ label: text, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <span>{text}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}

function Message({ text }: { text: string }) {
  return (
    <div className="w-full max-w-6xl mx-auto px-4 py-24 text-center">
      <p className="text-gray-600 mb-4">{text}</p>
      <Link to="/shop" className="underline text-sm">
        Back to the Shop
      </Link>
    </div>
  );
}
