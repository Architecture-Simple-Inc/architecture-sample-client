import type { Promotion, PublicPromotion } from "@/types/promotion";
import { formatInZone } from "@/utils/zonedTime";

export const TYPE_LABEL = {
  ARCHITECTURAL: "Architectural Special",
  SHOP: "Shop Promotion",
} as const;

/**
 * The status as the dashboard shows it. An architectural promotion that has
 * stopped taking submissions still has applicants to decide on, so CLOSED and
 * EXPIRED read "Closed to New Submissions" until review is marked complete.
 */
export function statusLabel(p: Promotion): string {
  if (p.archivedAt) return "Archived";
  switch (p.status) {
    case "DRAFT":
      return "Draft";
    case "SCHEDULED":
      return "Scheduled";
    case "ACTIVE":
      return "Active";
    case "CLOSED":
    case "EXPIRED":
      if (p.type === "ARCHITECTURAL") {
        return p.reviewComplete ? "Review Complete" : "Closed to New Submissions";
      }
      return p.status === "EXPIRED" ? "Expired" : "Closed";
  }
}

export function statusClass(p: Promotion): string {
  if (p.archivedAt) return "bg-gray-100 text-gray-500";
  switch (p.status) {
    case "DRAFT":
      return "bg-gray-100 text-gray-700";
    case "SCHEDULED":
      return "bg-blue-50 text-blue-700";
    case "ACTIVE":
      return "bg-green-50 text-green-700";
    default:
      return p.type === "ARCHITECTURAL" && !p.reviewComplete
        ? "bg-amber-50 text-amber-800"
        : "bg-gray-100 text-gray-600";
  }
}

export function limitLabel(p: Promotion, timeZone: string): string {
  if (p.limitType === "QUANTITY") {
    if (!p.quantityLimit) return "Quantity — not set";
    return p.type === "ARCHITECTURAL"
      ? `${p.quantityLimit} accepted projects`
      : `${p.quantityLimit} units`;
  }
  if (!p.startsAt || !p.endsAt) return "Date range — not set";
  return `${formatInZone(p.startsAt, timeZone, false)} – ${formatInZone(p.endsAt, timeZone, false)}`;
}

function timeLeft(endsAt: string): string {
  const ms = new Date(endsAt).getTime() - Date.now();
  if (ms <= 0) return "Ended";
  const hours = Math.floor(ms / 3_600_000);
  if (hours < 24) return `${hours}h left`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} left`;
}

export function progressLabel(p: Promotion): string {
  const unit = p.type === "ARCHITECTURAL" ? "accepted" : "sold";
  if (p.limitType === "QUANTITY") {
    return `${p.progressCount} / ${p.quantityLimit ?? "—"} ${unit}`;
  }
  const count = `${p.progressCount} ${unit}`;
  if (p.status === "ACTIVE" && p.endsAt) return `${count} · ${timeLeft(p.endsAt)}`;
  if (p.status === "SCHEDULED") return `${count} · not started`;
  return count;
}

/** The public shape of an admin record, for the preview card. */
export function toPublicPreview(p: Promotion): PublicPromotion {
  return {
    code: p.code,
    type: p.type,
    title: p.title || "Promotion title",
    description: p.description || "A short description of the offer.",
    ctaLabel: p.ctaLabel,
    ctaUrl: "#",
    detailsUrl: "#",
    image: p.image,
    offer: {
      pricingType: p.pricingType,
      pricingValue: p.pricingValue,
      summary: p.summary,
      regularPrice: p.regularPrice,
      promotionalPrice: p.promotionalPrice,
    },
    product: p.product
      ? { slug: p.product.slug, title: p.product.title, imageUrl: p.product.imageUrl }
      : null,
  };
}
