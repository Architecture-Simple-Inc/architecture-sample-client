import { Link } from "react-router-dom";
import { ImageIcon } from "lucide-react";
import { useGetMyShopOrdersQuery } from "@/redux/api/shopApi";
import { ORDER_STATUS_LABELS } from "@/types/catalog";
import { formatUsd } from "@/lib/catalogUpload";

/**
 * The signed-in client's Shop orders — those placed while logged in, and any
 * guest orders made with their (verified) email. Each opens its order page,
 * where downloads, tracking and refund requests live.
 */
export default function ClientShopOrdersTab({ searchQuery = "" }: { searchQuery?: string }) {
  const { data, isLoading, isError } = useGetMyShopOrdersQuery();
  const q = searchQuery.trim().toLowerCase();
  const orders = (data?.data ?? []).filter(
    (o) =>
      !q ||
      o.orderNumber.toLowerCase().includes(q) ||
      o.items.some((i) => i.title.toLowerCase().includes(q)),
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-40">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }
  if (isError) {
    return <p className="text-sm text-gray-500 py-8 text-center">Your orders could not be loaded.</p>;
  }
  if (orders.length === 0) {
    return (
      <div className="py-12 text-center text-sm text-gray-500">
        {q ? "No orders match your search." : "You haven't ordered from the Shop yet."}{" "}
        {!q && (
          <Link to="/shop" className="text-blue-600 underline">
            Visit the Shop
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="divide-y divide-gray-200 border border-gray-200 rounded-lg bg-white">
      {orders.map((o) => (
        <Link
          key={o.id}
          to={`/shop/order/${o.id}?token=${o.accessToken}`}
          className="flex items-center gap-4 p-4 hover:bg-gray-50"
        >
          <div className="h-14 w-14 shrink-0 rounded bg-gray-100 overflow-hidden flex items-center justify-center">
            {o.items[0]?.imageUrl ? (
              <img src={o.items[0].imageUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <ImageIcon className="h-5 w-5 text-gray-300" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-800">
              Order {o.orderNumber}
              <span className="ml-2 text-xs font-normal text-gray-500">
                {new Date(o.paidAt ?? o.createdAt).toLocaleDateString()}
              </span>
            </p>
            <p className="text-xs text-gray-600 truncate">
              {o.items.map((i) => `${i.title}${i.quantity > 1 ? ` × ${i.quantity}` : ""}`).join(", ")}
            </p>
          </div>
          <div className="text-right shrink-0">
            <p className="text-sm tabular-nums">{formatUsd(o.total)}</p>
            <p className="text-xs text-gray-500">{ORDER_STATUS_LABELS[o.status]}</p>
          </div>
        </Link>
      ))}
    </div>
  );
}
