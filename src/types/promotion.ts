import type { AssetCrop } from "@/utils/projectImage";

export type PromotionType = "ARCHITECTURAL" | "SHOP";
export type PromotionStatus =
  | "DRAFT"
  | "SCHEDULED"
  | "ACTIVE"
  | "CLOSED"
  | "EXPIRED";
export type PromotionPricingType = "FIXED_PRICE" | "PERCENT_OFF" | "AMOUNT_OFF";
export type PromotionLimitType = "QUANTITY" | "DATE_RANGE";

export interface PromotionImage {
  url: string;
  width: number | null;
  height: number | null;
  crop: AssetCrop | null;
}

export interface PromotionOffer {
  pricingType: PromotionPricingType;
  pricingValue: number;
  summary: string;
  regularPrice: number | null;
  promotionalPrice: number | null;
}

export interface Promotion extends PromotionOffer {
  id: string;
  /** What the offer applies to ("Design Services"); null for the standard wording. */
  summaryText: string | null;
  /** Shown on the View Details card, above the terms. */
  detailsText: string | null;
  code: string;
  name: string;
  type: PromotionType;
  status: PromotionStatus;
  reviewComplete: boolean;
  closedReason: string | null;
  publishedAt: string | null;
  closedAt: string | null;
  archivedAt: string | null;
  featured: boolean;
  title: string;
  description: string;
  ctaLabel: string;
  image: PromotionImage | null;
  allowCodeStacking: boolean;
  limitType: PromotionLimitType;
  quantityLimit: number | null;
  startsAt: string | null;
  endsAt: string | null;
  termsText: string;
  product: {
    id: string;
    slug: string;
    title: string;
    price: number;
    status: string;
    removed: boolean;
    imageUrl: string | null;
  } | null;
  acceptedCount: number;
  unitsSold: number;
  progressCount: number;
  pendingCount: number | null;
  resultsCount: number | null;
  hasActivity: boolean;
  createdAt: string;
  updatedAt: string;
  termsVersions?: { version: number; createdAt: string }[];
}

export interface PromotionInput {
  type?: PromotionType;
  code?: string;
  name?: string;
  title?: string;
  description?: string;
  ctaLabel?: string;
  pricingType?: PromotionPricingType;
  pricingValue?: number;
  summaryText?: string;
  allowCodeStacking?: boolean;
  limitType?: PromotionLimitType;
  quantityLimit?: number | null;
  startsAt?: string | null;
  endsAt?: string | null;
  termsText?: string;
  detailsText?: string;
  productId?: string | null;
}

/** The homepage space and the offer page: no internal fields. */
export interface PublicPromotion {
  code: string;
  type: PromotionType;
  title: string;
  description: string;
  ctaLabel: string;
  ctaUrl: string;
  detailsUrl: string;
  image: PromotionImage | null;
  offer: PromotionOffer;
  product: { slug: string; title: string; imageUrl: string | null } | null;
}

export interface PublicOfferDetails extends PublicPromotion {
  availability: "OPEN" | "UPCOMING" | "ENDED";
  isOpen: boolean;
  startsAt: string | null;
  endsAt: string | null;
  /** The promotion described, above the terms. */
  detailsText: string | null;
  termsText: string;
  termsVersion: number | null;
  timeZone: string;
}

export interface PromotionDefaults {
  ctaLabel: Record<PromotionType, string>;
  terms: Record<PromotionType, string>;
}

export type PromotionSubmissionStatus = "PENDING_REVIEW" | "ACCEPTED" | "DECLINED";

/** One project that came in through a promotion (promotion detail page). */
export interface PromotionSubmission {
  id: string;
  projectName: string;
  clientName: string;
  email: string;
  submittedAt: string;
  removed: boolean;
  status: string;
  inquiryStatus: string | null;
  promotionStatus: PromotionSubmissionStatus;
  identifier: string | null;
  decidedAt: string | null;
  termsAcceptedAt: string | null;
  termsVersion: number | null;
  contract: {
    id: string;
    proposalNumber: string;
    status: string;
    signed: boolean;
    totalAmount: number;
    promotionDiscount: number | null;
  } | null;
}

/** The promotion panel on a project. */
export interface ProjectPromotion {
  promotionId: string;
  code: string;
  name: string;
  title: string;
  promotionState: PromotionStatus;
  pricingType: PromotionPricingType;
  pricingValue: number;
  summary: string;
  status: PromotionSubmissionStatus | null;
  identifier: string | null;
  termsAcceptedAt: string | null;
  decidedAt: string | null;
  terms: { version: number; text: string } | null;
}

/** An order bought at a Shop promotion's price (promotion detail page). */
export interface PromotionOrder {
  id: string;
  orderNumber: string;
  createdAt: string;
  paidAt: string | null;
  status: string;
  customerName: string;
  email: string;
  units: number;
  revenue: number;
  promotionDiscount: number;
  refunded: boolean;
}
