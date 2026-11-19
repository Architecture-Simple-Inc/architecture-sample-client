import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ImageIcon } from "lucide-react";
import CatalogHeader, { FilterSelect } from "@/components/catalog/CatalogHeader";
import { useGetShopProductsQuery } from "@/redux/api/catalogApi";
import { ITEM_TYPE_LABELS, type ShopItemType } from "@/types/catalog";
import { formatUsd } from "@/lib/catalogUpload";

type SortOption = "order" | "name-asc" | "name-desc";

const TYPE_OPTIONS: { value: ShopItemType | ""; label: string }[] = [
  { value: "", label: "All Types" },
  { value: "DIGITAL", label: "Digital" },
  { value: "PLANS", label: "Plans" },
  { value: "MERCHANDISE", label: "Merchandise" },
];

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "order", label: "Featured" },
  { value: "name-asc", label: "Name (A–Z)" },
  { value: "name-desc", label: "Name (Z–A)" },
];

export default function Shop() {
  const [search, setSearch] = useState("");
  const [itemType, setItemType] = useState<ShopItemType | "">("");
  const [sort, setSort] = useState<SortOption>("order");

  const { data, isLoading, isError } = useGetShopProductsQuery({
    itemType: itemType || undefined,
    sort,
  });

  // Searching filters what is already loaded, so results update as you type.
  const products = useMemo(() => {
    const q = search.trim().toLowerCase();
    const all = data?.data ?? [];
    return q ? all.filter((p) => p.title.toLowerCase().includes(q)) : all;
  }, [data, search]);

  const activeFilterCount = (itemType ? 1 : 0) + (sort !== "order" ? 1 : 0);

  return (
    <div className="w-full max-w-6xl mx-auto mt-2 md:px-0 px-4 pb-24">
      <CatalogHeader
        title="Shop"
        search={search}
        onSearch={setSearch}
        searchPlaceholder="Search items..."
        activeFilterCount={activeFilterCount}
        onClear={() => {
          setSearch("");
          setItemType("");
          setSort("order");
        }}
      >
        <FilterSelect label="Item Type" value={itemType} onChange={setItemType} options={TYPE_OPTIONS} />
        <FilterSelect label="Sort by Name" value={sort} onChange={setSort} options={SORT_OPTIONS} />
      </CatalogHeader>

      {isLoading ? (
        <div className="flex justify-center py-24">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-black" />
        </div>
      ) : isError ? (
        <p className="text-center text-sm text-gray-500 py-24">
          The shop could not be loaded. Please try again shortly.
        </p>
      ) : products.length === 0 ? (
        <p className="text-center text-sm text-gray-500 py-24">
          {search || itemType ? "No items match your search." : "New items are coming soon."}
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-12 pt-10">
          {products.map((p) => (
            <Link
              key={p.id}
              to={`/shop/${p.slug}`}
              className="group flex flex-col items-center text-center"
            >
              <span className="text-sm text-gray-600 mb-2">{ITEM_TYPE_LABELS[p.itemType]}</span>
              <div className="relative w-full max-w-[280px] aspect-square border border-gray-300 bg-white overflow-hidden">
                {p.images[0] ? (
                  <img
                    src={p.images[0].url}
                    alt={p.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="h-full w-full flex items-center justify-center">
                    <ImageIcon className="h-8 w-8 text-gray-300" />
                  </div>
                )}
                {!p.inStock && (
                  <span className="absolute top-2 left-2 bg-black text-white text-[10px] font-semibold uppercase tracking-wide px-2 py-1">
                    Sold out
                  </span>
                )}
              </div>
              <span className="mt-2 text-sm text-gray-800 group-hover:underline">{p.title}</span>
              <span className="text-sm text-gray-600">USD {formatUsd(p.price)}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
