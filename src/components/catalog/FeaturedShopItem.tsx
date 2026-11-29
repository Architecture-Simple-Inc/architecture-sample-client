import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useGetShopProductsQuery } from "@/redux/api/catalogApi";
import PromoPrice from "@/components/catalog/PromoPrice";

/**
 * Shop items marked "Feature on home page", shown as a small card over the
 * hero with a button through to the item. Several featured items take turns.
 * Renders nothing when none are featured.
 */
export default function FeaturedShopItem() {
  const navigate = useNavigate();
  const { data } = useGetShopProductsQuery({ featured: true });
  const items = data?.data ?? [];
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (items.length < 2) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % items.length), 6000);
    return () => clearInterval(t);
  }, [items.length]);

  const item = items[index % Math.max(items.length, 1)];
  if (!item) return null;

  return (
    <div className="absolute z-20 bottom-6 right-4 md:right-12 w-[min(18rem,calc(100vw-2rem))] bg-white/95 backdrop-blur-sm shadow-lg border border-gray-200 flex gap-3 p-3">
      {item.images[0] && (
        <img
          src={item.images[0].url}
          alt=""
          className="h-20 w-20 shrink-0 object-cover border border-gray-200"
        />
      )}
      <div className="flex min-w-0 flex-col justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-gray-500">From the Shop</p>
          <p className="text-sm text-gray-900 line-clamp-2">{item.title}</p>
          <PromoPrice
            price={item.price}
            promotionalPrice={item.promotion?.promotionalPrice}
            className="text-xs text-gray-600"
          />
        </div>
        <button
          type="button"
          onClick={() => navigate(`/shop/${item.slug}`)}
          className="self-start mt-1 text-xs border border-black px-3 py-1 hover:bg-black hover:text-white transition-colors cursor-pointer"
        >
          View item
        </button>
      </div>
    </div>
  );
}
