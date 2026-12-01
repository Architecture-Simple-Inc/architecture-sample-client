// Catalog: Shop products and From the Studio videos.

export type ShopItemType = "DIGITAL" | "PLANS" | "MERCHANDISE";
export type ProductFulfillment = "PHYSICAL" | "DIGITAL";
export type ProductStatus = "DRAFT" | "ACTIVE" | "INACTIVE";

export const ITEM_TYPE_LABELS: Record<ShopItemType, string> = {
  DIGITAL: "Digital",
  PLANS: "Plans",
  MERCHANDISE: "Merchandise",
};

export const PRODUCT_STATUS_LABELS: Record<ProductStatus, string> = {
  DRAFT: "Draft",
  ACTIVE: "Active",
  INACTIVE: "Inactive",
};

export interface ProductImage {
  id: string;
  url: string;
  width?: number | null;
  height?: number | null;
}

export interface AdminProductVariant {
  id: string;
  size: string | null;
  color: string | null;
  sku: string | null;
  inventory: number;
  isActive: boolean;
  order: number;
}

export interface AdminProductFile {
  id: string;
  fileName: string;
  publicId: string;
  resourceType: string;
  format: string | null;
  size: number;
}

export interface AdminProduct {
  id: string;
  slug: string;
  title: string;
  description: string;
  itemType: ShopItemType;
  fulfillment: ProductFulfillment;
  status: ProductStatus;
  price: number;
  unitCost: number;
  requiresLicense: boolean;
  licenseText: string | null;
  taxCode: string | null;
  displayOrder: number;
  isFeatured: boolean;
  images: (ProductImage & { publicId: string; order: number })[];
  variants: AdminProductVariant[];
  files: AdminProductFile[];
  /** Order lines of any status — whether removing it has history to keep. */
  orderCount: number;
  /** Units on paid orders. */
  soldCount: number;
  totalInventory: number;
  /** The Shop expense that bought the stock; the unit cost comes from it. */
  shopExpense: {
    id: string;
    date: string;
    category: string;
    description: string;
    amount: number;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublicProductVariant {
  id: string;
  size: string | null;
  color: string | null;
  inStock: boolean;
}

export interface PublicProduct {
  id: string;
  slug: string;
  title: string;
  description: string;
  itemType: ShopItemType;
  fulfillment: ProductFulfillment;
  price: number;
  requiresLicense: boolean;
  licenseText: string | null;
  isFeatured: boolean;
  images: ProductImage[];
  variants: PublicProductVariant[];
  files: { fileName: string; format: string | null; size: number }[];
  sizes: string[];
  colors: string[];
  inStock: boolean;
  createdAt: string;
  /** The live Shop promotion while it has units at the offer price. */
  promotion: ProductPromotion | null;
}

/** A Shop promotion as the storefront shows it. Checkout decides the charge. */
export interface ProductPromotion {
  code: string;
  title: string;
  summary: string;
  regularPrice: number;
  promotionalPrice: number;
  endsAt: string | null;
  limitedQuantity: boolean;
  allowCodeStacking: boolean;
  termsText: string;
  termsVersion: number | null;
  detailsUrl: string;
}

/** The promotion an order line was bought under, frozen at purchase. */
export interface OrderLinePromotion {
  code: string | null;
  regularUnitPrice: number | null;
  discount: number;
  termsText: string | null;
}

export interface ProductVariantInput {
  id?: string;
  size?: string | null;
  color?: string | null;
  sku?: string | null;
  inventory: number;
  isActive?: boolean;
}

export interface ProductInput {
  title: string;
  description: string;
  itemType: ShopItemType;
  fulfillment?: ProductFulfillment;
  price: number;
  unitCost?: number;
  /** Physical items: the Shop expense that bought the stock. */
  shopExpenseId?: string | null;
  status?: ProductStatus;
  requiresLicense?: boolean;
  licenseText?: string | null;
  displayOrder?: number;
  isFeatured?: boolean;
  variants?: ProductVariantInput[];
}

export type ProductSort = "newest" | "oldest" | "name-asc" | "name-desc" | "order";

// ── From the Studio ─────────────────────────────────────────────

export type StudioVideoCategory = "DRAWING_LESSON" | "BLOG_POST" | "PROJECT_TIMELINE";
export type StudioVideoSource = "UPLOAD" | "LINK";
export type StudioVideoStatus = "DRAFT" | "PUBLISHED";

export const VIDEO_CATEGORY_LABELS: Record<StudioVideoCategory, string> = {
  DRAWING_LESSON: "Drawing Lesson",
  BLOG_POST: "Blog Post",
  PROJECT_TIMELINE: "Project Timeline",
};

export interface StudioVideo {
  id: string;
  title: string;
  description: string | null;
  category: StudioVideoCategory;
  source: StudioVideoSource;
  videoUrl: string;
  videoPublicId?: string | null;
  duration: number | null;
  thumbnailUrl: string | null;
  thumbnailPublicId?: string | null;
  uploadDate: string;
  displayOrder: number;
  status?: StudioVideoStatus;
  publishedAt?: string | null;
  /** Set while the video is on the home page hero. */
  homeFeaturedAt?: string | null;
  /** The frame of the video the hero shows. */
  homeFrameUrl?: string | null;
  /** For an upload, the second that frame was taken from. */
  homeFrameTime?: number | null;
}

export interface StudioVideoInput {
  title?: string;
  description?: string | null;
  category?: StudioVideoCategory;
  source?: StudioVideoSource;
  videoPublicId?: string;
  externalUrl?: string;
  status?: StudioVideoStatus;
  displayOrder?: number;
  uploadDate?: string;
}

export type VideoSort = "order" | "newest" | "oldest" | "name-asc" | "name-desc";

/** What `POST /catalog/uploads/sign` returns. */
export interface UploadSignature {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  type: "upload" | "authenticated";
  resourceType: string;
  uploadUrl: string;
}

// ── Shop checkout & orders ─────────────────────────────────────

export interface ShopAddress {
  name?: string;
  line1: string;
  line2?: string;
  city: string;
  state?: string;
  postalCode: string;
  country: string;
  countryCode: string;
}

export interface CartLineInput {
  productId: string;
  variantId?: string | null;
  quantity: number;
}

export interface QuoteLine {
  productId: string;
  variantId: string | null;
  slug: string;
  title: string;
  itemType: ShopItemType;
  fulfillment: ProductFulfillment;
  size: string | null;
  color: string | null;
  imageUrl: string | null;
  unitPrice: number;
  regularUnitPrice: number;
  quantity: number;
  lineTotal: number;
  requiresLicense: boolean;
  licenseText: string | null;
  promotion: {
    code: string;
    title: string;
    summary: string;
    termsText: string;
    allowCodeStacking: boolean;
  } | null;
  /** Why a live promotion did not apply to this line. */
  promotionNote: string | null;
}

export interface ShopQuote {
  lines: QuoteLine[];
  problems: { productId: string; variantId: string | null; message: string }[];
  subtotal: number;
  discount: number;
  /** Savings already included in the line prices. */
  promotionDiscount: number;
  discountCode: string | null;
  discountMessage: string | null;
  shipping: number;
  hasPhysical: boolean;
  tax: number;
  /** null: no address yet, or tax is not switched on. */
  taxCalculated: boolean | null;
  total: number;
}

export interface CheckoutInput {
  items: CartLineInput[];
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  subscribeToUpdates?: boolean;
  shippingAddress?: ShopAddress;
  billingAddress?: ShopAddress;
  discountCode?: string;
  acceptedLicenseProductIds?: string[];
}

export interface CheckoutResult extends ShopQuote {
  orderId: string;
  orderNumber: string;
  accessToken: string;
  clientSecret: string;
}

export type ShopOrderStatus =
  | "PENDING_PAYMENT"
  /** Paid by bank and still clearing (about 4 business days). */
  | "PAYMENT_PROCESSING"
  | "PAID"
  | "SHIPPED"
  | "DOWNLOADED"
  | "REFUND_REQUESTED"
  | "REFUNDED"
  | "CANCELED";

export const ORDER_STATUS_LABELS: Record<ShopOrderStatus, string> = {
  PENDING_PAYMENT: "Awaiting payment",
  PAYMENT_PROCESSING: "Bank payment processing",
  PAID: "Paid",
  SHIPPED: "Shipped",
  DOWNLOADED: "Downloaded",
  REFUND_REQUESTED: "Refund requested",
  REFUNDED: "Refunded",
  CANCELED: "Canceled",
};

export interface ShopOrderItem {
  id: string;
  title: string;
  itemType: ShopItemType;
  fulfillment: ProductFulfillment;
  size: string | null;
  color: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  promotion: OrderLinePromotion | null;
  slug: string | null;
  imageUrl: string | null;
  licenseText: string | null;
  licenseAcceptedAt: string | null;
  downloaded: boolean;
  files: { id: string; fileName: string; size: number }[];
}

export interface ShopOrder {
  id: string;
  orderNumber: string;
  accessToken: string;
  status: ShopOrderStatus;
  email: string;
  customerName: string;
  phone: string | null;
  shippingAddress: ShopAddress | null;
  billingAddress: ShopAddress | null;
  subtotal: number;
  discount: number;
  discountCode: string | null;
  promotionDiscount: number;
  shipping: number;
  tax: number;
  total: number;
  refunded: number;
  trackingNumber: string | null;
  carrier: string | null;
  createdAt: string;
  paidAt: string | null;
  shippedAt: string | null;
  refundedAt: string | null;
  items: ShopOrderItem[];
  refundRequests: {
    id: string;
    status: "PENDING" | "APPROVED" | "REJECTED";
    amount: number;
    reason: string;
    createdAt: string;
    reviewedAt: string | null;
  }[];
  refund: { eligible: boolean; amount: number; reason: string | null };
}

export type DiscountType = "PERCENT" | "FIXED";

export interface DiscountCode {
  id: string;
  code: string;
  type: DiscountType;
  value: number;
  isActive: boolean;
  startsAt: string | null;
  expiresAt: string | null;
  maxRedemptions: number | null;
  timesRedeemed: number;
  minSubtotal: number | null;
  orderCount: number;
  createdAt: string;
}

export interface DiscountCodeInput {
  code?: string;
  type?: DiscountType;
  value?: number;
  isActive?: boolean;
  startsAt?: string | null;
  expiresAt?: string | null;
  maxRedemptions?: number | null;
  minSubtotal?: number | null;
}

// ── Shop admin: orders, refunds, money ─────────────────────────

export interface AdminShopOrderItem {
  id: string;
  title: string;
  itemType: ShopItemType;
  fulfillment: ProductFulfillment;
  size: string | null;
  color: string | null;
  unitPrice: number;
  quantity: number;
  lineSubtotal: number;
  lineDiscount: number;
  lineTax: number;
  promotion: OrderLinePromotion | null;
  licenseAcceptedAt: string | null;
  downloadCount: number;
  firstDownloadedAt: string | null;
}

export interface AdminShopOrder {
  id: string;
  orderNumber: string;
  status: ShopOrderStatus;
  paymentStatus: "Paid" | "Refunded" | "Partially refunded";
  fulfillmentStatus: string;
  hasPhysical: boolean;
  customerName: string;
  email: string;
  phone: string | null;
  shippingAddress: ShopAddress | null;
  billingAddress: ShopAddress | null;
  subtotal: number;
  discount: number;
  discountCode: string | null;
  promotionDiscount: number;
  shipping: number;
  tax: number;
  total: number;
  refunded: number;
  refundable: number;
  costOfGoods: number;
  stripeFee: number;
  trackingNumber: string | null;
  carrier: string | null;
  createdAt: string;
  paidAt: string;
  shippedAt: string | null;
  downloadedAt: string | null;
  refundedAt: string | null;
  items: AdminShopOrderItem[];
  refundRequests: {
    id: string;
    status: "PENDING" | "APPROVED" | "REJECTED";
    amount: number;
    reason: string;
    adminNote: string | null;
    createdAt: string;
    reviewedAt: string | null;
    reviewedBy: string | null;
  }[];
}

export interface ShopFinancials {
  orderCount: number;
  grossSales: number;
  discounts: number;
  /** Shop promotion savings, already reflected in sales (informational). */
  promotionDiscounts: number;
  refunds: number;
  revenue: number;
  shippingRevenue: number;
  salesTaxCollected: number;
  cost: { goods: number; processingFees: number; expenses: number; total: number };
  profit: number;
  paymentsReceived: number;
  refundsPaid: number;
}

export interface ShopPeriod {
  from: string;
  to: string;
  /** The period's first and last calendar days, YYYY-MM-DD, as the server means them. */
  fromDay: string;
  toDay: string;
  label: string;
}

export interface ShopReport {
  period: ShopPeriod;
  generatedAt: string;
  orders: AdminShopOrder[];
  totals: ShopFinancials;
}

/** Either a year or a from/to range of YYYY-MM-DD dates. */
export interface OrderRange {
  year?: number;
  from?: string;
  to?: string;
}

export const SHOP_EXPENSE_CATEGORIES = {
  MERCHANDISE: "Merchandise",
  PRODUCTION: "Production",
  PACKAGING: "Packaging",
  SHIPPING: "Shipping supplies & postage",
  PAYMENT_PROCESSING: "Payment processing (other)",
  OTHER: "Other",
} as const;

export type ShopExpenseCategory = keyof typeof SHOP_EXPENSE_CATEGORIES;

export interface ShopExpense {
  id: string;
  date: string;
  category: ShopExpenseCategory;
  description: string;
  amount: number;
  createdBy?: { name: string | null; email: string } | null;
  /** Products whose stock this expense bought. */
  products?: { id: string; title: string }[];
  /**
   * Linked to a product: stock, counted in Shop Cost as the items sell
   * rather than as an expense.
   */
  isStock?: boolean;
}

/** A Shop expense offered as a product's stock purchase. */
export interface StockExpenseOption {
  id: string;
  date: string;
  category: string;
  description: string;
  amount: number;
  products: { id: string; title: string }[];
}

/** The plan agreement new plans start from. */
export interface PlanLicenseDefault {
  text: string;
  /** The architect saved their own version as the default. */
  isCustom: boolean;
  standardText: string;
}
