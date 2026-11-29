import { useState } from "react";
import { Loader2, Truck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useApproveShopRefundMutation,
  useIssueShopRefundMutation,
  useMarkOrderShippedMutation,
  useRejectShopRefundMutation,
} from "@/redux/api/shopApi";
import {
  ITEM_TYPE_LABELS,
  ORDER_STATUS_LABELS,
  type AdminShopOrder,
  type ShopAddress,
} from "@/types/catalog";
import { formatUsd } from "@/lib/catalogUpload";
import { errorMessage } from "@/lib/errorMessage";
import { ORDER_STATUS_STYLE } from "./orderStatusStyle";

const label = "block text-xs font-medium text-gray-700 mb-1";

/** One order, with what can be done to it: ship it, and refund it. */
export default function OrderDetailDialog({
  order,
  canEdit,
  onClose,
}: {
  order: AdminShopOrder | null;
  canEdit: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog open={Boolean(order)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto bg-white">
        {order && <Body key={order.id} order={order} canEdit={canEdit} />}
      </DialogContent>
    </Dialog>
  );
}

function Body({ order, canEdit }: { order: AdminShopOrder; canEdit: boolean }) {
  const pending = order.refundRequests.find((r) => r.status === "PENDING");
  const shippable =
    order.hasPhysical && ["PAID", "DOWNLOADED", "SHIPPED"].includes(order.status);

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 flex-wrap">
          Order {order.orderNumber}
          <Badge className={`text-[10px] ${ORDER_STATUS_STYLE[order.status]}`}>
            {ORDER_STATUS_LABELS[order.status]}
          </Badge>
        </DialogTitle>
        <DialogDescription>
          Paid {new Date(order.paidAt).toLocaleString()} · {order.paymentStatus} ·{" "}
          {order.fulfillmentStatus}
        </DialogDescription>
      </DialogHeader>

      <div className="grid sm:grid-cols-2 gap-4 text-sm">
        <div>
          <p className={label}>Customer</p>
          <p>{order.customerName}</p>
          <a href={`mailto:${order.email}`} className="text-blue-600 break-all">
            {order.email}
          </a>
          {order.phone && <p className="text-gray-600">{order.phone}</p>}
        </div>
        <div>
          <p className={label}>{order.shippingAddress ? "Ship to" : "Billing address"}</p>
          <Address a={order.shippingAddress ?? order.billingAddress} />
        </div>
      </div>

      <div className="border-t border-gray-200 pt-3 space-y-2">
        {order.items.map((i) => (
          <div key={i.id} className="flex justify-between gap-3 text-sm">
            <div className="min-w-0">
              <p className="truncate">{i.title}</p>
              <p className="text-xs text-gray-500">
                {[
                  ITEM_TYPE_LABELS[i.itemType],
                  i.size && `Size ${i.size}`,
                  i.color,
                  `Qty ${i.quantity}`,
                  i.fulfillment === "DIGITAL"
                    ? i.downloadCount > 0
                      ? `Downloaded ${i.downloadCount}×`
                      : "Not downloaded"
                    : null,
                  i.licenseAcceptedAt && "License accepted",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              {i.promotion && (
                <p className="text-xs text-violet-700">
                  Promotion {i.promotion.code}
                  {i.promotion.regularUnitPrice !== null &&
                    ` · regular ${formatUsd(i.promotion.regularUnitPrice)} each`}
                  {i.promotion.discount > 0 && ` · saved ${formatUsd(i.promotion.discount)}`}
                </p>
              )}
            </div>
            <span className="tabular-nums shrink-0">{formatUsd(i.lineSubtotal)}</span>
          </div>
        ))}
      </div>

      <div className="border-t border-gray-200 pt-3 grid sm:grid-cols-2 gap-4 text-sm">
        <div className="space-y-1">
          <Row k="Subtotal" v={formatUsd(order.subtotal)} />
          {order.discount > 0 && (
            <Row k={`Discount (${order.discountCode})`} v={`−${formatUsd(order.discount)}`} />
          )}
          {order.promotionDiscount > 0 && (
            <Row
              k="Promotional savings (in subtotal)"
              v={formatUsd(order.promotionDiscount)}
            />
          )}
          {order.hasPhysical && <Row k="Shipping" v={formatUsd(order.shipping)} />}
          <Row k="Sales tax" v={formatUsd(order.tax)} />
          <Row k="Total paid" v={formatUsd(order.total)} bold />
          {order.refunded > 0 && <Row k="Refunded" v={`−${formatUsd(order.refunded)}`} />}
        </div>
        <div className="space-y-1 text-gray-600">
          <Row k="Cost of goods" v={formatUsd(order.costOfGoods)} />
          <Row k="Stripe fee" v={formatUsd(order.stripeFee)} />
          {order.trackingNumber && (
            <p className="text-xs pt-1">
              Shipped {order.shippedAt ? new Date(order.shippedAt).toLocaleDateString() : ""}
              {order.carrier ? ` · ${order.carrier}` : ""} · {order.trackingNumber}
            </p>
          )}
        </div>
      </div>

      {order.refundRequests.length > 0 && (
        <div className="border-t border-gray-200 pt-3 space-y-2">
          <p className={label}>Refunds</p>
          {order.refundRequests.map((r) => (
            <div key={r.id} className="text-sm rounded-md bg-gray-50 p-2">
              <p>
                <strong>{formatUsd(r.amount)}</strong> ·{" "}
                {r.status === "PENDING" ? "Requested" : r.status === "APPROVED" ? "Refunded" : "Rejected"}{" "}
                {new Date(r.reviewedAt ?? r.createdAt).toLocaleDateString()}
                {r.reviewedBy ? ` by ${r.reviewedBy}` : ""}
              </p>
              <p className="text-xs text-gray-600 whitespace-pre-line">{r.reason}</p>
              {r.adminNote && <p className="text-xs text-gray-500 mt-1">Note: {r.adminNote}</p>}
            </div>
          ))}
        </div>
      )}

      {canEdit && (
        <div className="space-y-4 border-t border-gray-200 pt-4">
          {shippable && <ShipForm order={order} />}
          {pending && <RefundDecision order={order} requestId={pending.id} requested={pending.amount} />}
          {!pending && order.refundable > 0 && <IssueRefund order={order} />}
          {order.status === "REFUND_REQUESTED" && !pending && (
            <p className="text-xs text-gray-500">No open request.</p>
          )}
        </div>
      )}
    </>
  );
}

function ShipForm({ order }: { order: AdminShopOrder }) {
  const [tracking, setTracking] = useState(order.trackingNumber ?? "");
  const [carrier, setCarrier] = useState(order.carrier ?? "");
  const [ship, { isLoading }] = useMarkOrderShippedMutation();

  const submit = async () => {
    if (tracking.trim().length < 3) return toast.error("Enter the tracking number.");
    try {
      await ship({ id: order.id, trackingNumber: tracking.trim(), carrier: carrier.trim() || undefined }).unwrap();
      toast.success("Marked as shipped. The customer has been emailed the tracking number.");
    } catch (e) {
      toast.error(errorMessage(e, "Could not mark the order shipped."));
    }
  };

  return (
    <div className="rounded-lg border border-gray-200 p-3 space-y-2">
      <p className="text-sm font-medium flex items-center gap-1.5">
        <Truck className="h-4 w-4" /> {order.trackingNumber ? "Update tracking" : "Mark as shipped"}
      </p>
      <div className="grid sm:grid-cols-[1fr_140px_auto] gap-2">
        <Input
          placeholder="Tracking number"
          value={tracking}
          onChange={(e) => setTracking(e.target.value)}
          className="border-gray-300"
        />
        <Input
          placeholder="Carrier (USPS…)"
          value={carrier}
          onChange={(e) => setCarrier(e.target.value)}
          className="border-gray-300"
        />
        <Button onClick={submit} disabled={isLoading} className="bg-blue-600 hover:bg-blue-700 text-white cursor-pointer">
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
        </Button>
      </div>
    </div>
  );
}

function RefundDecision({
  order,
  requestId,
  requested,
}: {
  order: AdminShopOrder;
  requestId: string;
  requested: number;
}) {
  const [amount, setAmount] = useState(requested.toFixed(2));
  const [restock, setRestock] = useState(order.hasPhysical);
  const [note, setNote] = useState("");
  const [approve, { isLoading: approving }] = useApproveShopRefundMutation();
  const [reject, { isLoading: rejecting }] = useRejectShopRefundMutation();

  const doApprove = async () => {
    const v = Number(amount);
    if (!v || v <= 0 || v > order.refundable + 0.0001)
      return toast.error(`Enter an amount up to ${formatUsd(order.refundable)}.`);
    if (!confirm(`Refund ${formatUsd(v)} to the customer's card through Stripe?`)) return;
    try {
      await approve({ requestId, amount: Math.round(v * 100) / 100, restock, note: note.trim() || undefined }).unwrap();
      toast.success("Refund issued. Order and financials updated.");
    } catch (e) {
      toast.error(errorMessage(e, "The refund could not be issued."));
    }
  };

  const doReject = async () => {
    if (note.trim().length < 3) return toast.error("Add a note for the customer explaining why.");
    try {
      await reject({ requestId, note: note.trim() }).unwrap();
      toast.success("Request rejected. The customer has been emailed.");
    } catch (e) {
      toast.error(errorMessage(e, "Could not reject the request."));
    }
  };

  return (
    <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 space-y-2">
      <p className="text-sm font-medium">Refund requested — {formatUsd(requested)}</p>
      <div className="grid sm:grid-cols-[140px_1fr] gap-2 items-center">
        <div>
          <label className={label}>Refund amount ($)</label>
          <Input
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
            className="border-gray-300 bg-white"
          />
        </div>
        {order.hasPhysical && (
          <label className="flex items-center gap-2 text-sm mt-4 cursor-pointer">
            <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} />
            Return items to stock
          </label>
        )}
      </div>
      <Textarea
        placeholder="Note to the customer (required to reject)"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        className="border-gray-300 bg-white min-h-16"
      />
      <div className="flex gap-2">
        <Button onClick={doApprove} disabled={approving || rejecting} className="bg-green-600 hover:bg-green-700 text-white cursor-pointer">
          {approving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Approve & refund"}
        </Button>
        <Button variant="outline" onClick={doReject} disabled={approving || rejecting} className="border-red-300 text-red-600 bg-white cursor-pointer">
          {rejecting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Reject"}
        </Button>
      </div>
    </div>
  );
}

function IssueRefund({ order }: { order: AdminShopOrder }) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(order.refundable.toFixed(2));
  const [reason, setReason] = useState("");
  const [restock, setRestock] = useState(false);
  const [issue, { isLoading }] = useIssueShopRefundMutation();

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-sm text-red-600 underline cursor-pointer">
        Issue a refund or cancel this order…
      </button>
    );
  }

  const submit = async () => {
    const v = Number(amount);
    if (!v || v <= 0 || v > order.refundable + 0.0001)
      return toast.error(`Enter an amount up to ${formatUsd(order.refundable)}.`);
    if (reason.trim().length < 3) return toast.error("Add the reason (the customer will see it in the email).");
    if (!confirm(`Refund ${formatUsd(v)} to the customer's card through Stripe?`)) return;
    try {
      await issue({ id: order.id, amount: Math.round(v * 100) / 100, reason: reason.trim(), restock }).unwrap();
      toast.success("Refund issued. Order and financials updated.");
      setOpen(false);
    } catch (e) {
      toast.error(errorMessage(e, "The refund could not be issued."));
    }
  };

  return (
    <div className="rounded-lg border border-gray-200 p-3 space-y-2">
      <p className="text-sm font-medium">Issue a refund</p>
      <div className="grid sm:grid-cols-[140px_1fr] gap-2 items-center">
        <div>
          <label className={label}>Amount (max {formatUsd(order.refundable)})</label>
          <Input
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
            className="border-gray-300"
          />
        </div>
        {order.hasPhysical && (
          <label className="flex items-center gap-2 text-sm mt-4 cursor-pointer">
            <input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} />
            Return items to stock
          </label>
        )}
      </div>
      <Textarea
        placeholder="Reason (e.g. order cancelled, item damaged)"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        className="border-gray-300 min-h-16"
      />
      <div className="flex gap-2">
        <Button onClick={submit} disabled={isLoading} className="bg-red-600 hover:bg-red-700 text-white cursor-pointer">
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Refund"}
        </Button>
        <Button variant="outline" onClick={() => setOpen(false)} className="cursor-pointer">
          Cancel
        </Button>
      </div>
    </div>
  );
}

function Address({ a }: { a: ShopAddress | null }) {
  if (!a) return <p className="text-gray-500">—</p>;
  return (
    <p className="text-gray-700">
      {[a.name, a.line1, a.line2, [a.city, a.state, a.postalCode].filter(Boolean).join(", "), a.country]
        .filter(Boolean)
        .map((l, i) => (
          <span key={i} className="block">
            {l}
          </span>
        ))}
    </p>
  );
}

function Row({ k, v, bold = false }: { k: string; v: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between ${bold ? "font-semibold" : ""}`}>
      <span>{k}</span>
      <span className="tabular-nums">{v}</span>
    </div>
  );
}
