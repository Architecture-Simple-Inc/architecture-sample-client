import type { ShopOrderStatus } from "@/types/catalog";

export const ORDER_STATUS_STYLE: Record<ShopOrderStatus, string> = {
  PENDING_PAYMENT: "bg-gray-100 text-gray-700",
  PAYMENT_PROCESSING: "bg-amber-50 text-amber-800",
  PAID: "bg-blue-100 text-blue-800",
  SHIPPED: "bg-green-100 text-green-800",
  DOWNLOADED: "bg-teal-100 text-teal-800",
  REFUND_REQUESTED: "bg-amber-100 text-amber-800",
  REFUNDED: "bg-red-100 text-red-700",
  CANCELED: "bg-gray-200 text-gray-600",
};
