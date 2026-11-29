import { useEffect, useMemo, useState } from "react";
import PromoPrice from "@/components/catalog/PromoPrice";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, FileText, ImageIcon, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { useAppDispatch } from "@/hooks/useRedux";
import { useGetShopProductQuery } from "@/redux/api/catalogApi";
import { addToCart, MAX_LINE_QUANTITY } from "@/redux/features/cart/cartSlice";
import { ITEM_TYPE_LABELS } from "@/types/catalog";
import { formatBytes, formatUsd } from "@/lib/catalogUpload";

export default function ShopProduct() {
  const { slug = "" } = useParams();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { data, isLoading, isError } = useGetShopProductQuery(slug);
  const product = data?.data;

  const [slide, setSlide] = useState(0);
  const [size, setSize] = useState<string | null>(null);
  const [color, setColor] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    setSlide(0);
    setSize(null);
    setColor(null);
    setQuantity(1);
  }, [product?.id]);

  // A product with one version needs no choice; otherwise the visitor picks.
  const variant = useMemo(() => {
    if (!product || product.fulfillment !== "PHYSICAL") return null;
    if (product.variants.length === 1) return product.variants[0];
    return (
      product.variants.find(
        (v) =>
          (product.sizes.length === 0 || v.size === size) &&
          (product.colors.length === 0 || v.color === color),
      ) ?? null
    );
  }, [product, size, color]);

  /** Whether choosing this size (with the current colour, if any) is possible. */
  const sizeAvailable = (s: string) =>
    product?.variants.some(
      (v) => v.size === s && v.inStock && (!color || !product.colors.length || v.color === color),
    ) ?? false;
  const colorAvailable = (c: string) =>
    product?.variants.some(
      (v) => v.color === c && v.inStock && (!size || !product.sizes.length || v.size === size),
    ) ?? false;

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-32">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-black" />
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="w-full max-w-6xl mx-auto px-4 py-24 text-center">
        <p className="text-gray-600 mb-4">This item is no longer available.</p>
        <Link to="/shop" className="underline text-sm">
          Back to the Shop
        </Link>
      </div>
    );
  }

  const images = product.images;
  const isPhysical = product.fulfillment === "PHYSICAL";
  const needsChoice = isPhysical && product.variants.length > 1;
  const soldOut = !product.inStock;

  const handleAdd = () => {
    if (needsChoice && !variant) {
      toast.error(
        product.sizes.length && !size
          ? "Choose a size."
          : product.colors.length && !color
            ? "Choose a color."
            : "That combination is not available.",
      );
      return;
    }
    if (variant && !variant.inStock) {
      toast.error("That option is sold out.");
      return;
    }
    dispatch(
      addToCart({
        productId: product.id,
        variantId: variant?.id ?? null,
        slug: product.slug,
        title: product.title,
        itemType: product.itemType,
        fulfillment: product.fulfillment,
        price: product.price,
        imageUrl: images[0]?.url ?? null,
        size: variant?.size ?? null,
        color: variant?.color ?? null,
        quantity,
        requiresLicense: product.requiresLicense,
      }),
    );
    toast.success("Added to your bag.", {
      action: { label: "View bag", onClick: () => navigate("/cart") },
    });
  };

  return (
    <div className="w-full max-w-6xl mx-auto mt-2 px-4 md:px-0 pb-24 relative">
      {/* Header: back to the Shop on the left, the item type on the right —
          the same rule and scale as the Shop's own header. */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-gray-300">
        <Link
          to="/shop"
          className="group inline-flex items-center gap-1.5 min-w-0 text-[22px] md:text-[32px] leading-tight text-black"
        >
          <ChevronLeft className="h-5 w-5 md:h-6 md:w-6 shrink-0 transition-transform group-hover:-translate-x-0.5" />
          <span className="truncate">
            Back to the <span className="font-bold">Shop</span>
          </span>
        </Link>
        <span className="shrink-0 text-sm md:text-base text-gray-700">
          {ITEM_TYPE_LABELS[product.itemType]}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-14 pt-10">
        {/* Gallery */}
        <div className="flex flex-col items-center">
          <div className="flex items-center gap-3 w-full justify-center">
            <button
              type="button"
              aria-label="Previous image"
              disabled={images.length < 2}
              onClick={() => setSlide((s) => (s - 1 + images.length) % images.length)}
              className="p-1 disabled:invisible cursor-pointer"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <div className="w-full max-w-[380px] aspect-square rounded-xl border border-gray-300 bg-white overflow-hidden">
              {images[slide] ? (
                <img
                  src={images[slide].url}
                  alt={`${product.title} — image ${slide + 1}`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="h-full w-full flex items-center justify-center">
                  <ImageIcon className="h-10 w-10 text-gray-300" />
                </div>
              )}
            </div>
            <button
              type="button"
              aria-label="Next image"
              disabled={images.length < 2}
              onClick={() => setSlide((s) => (s + 1) % images.length)}
              className="p-1 disabled:invisible cursor-pointer"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </div>
          {images.length > 1 && (
            <div className="flex gap-2 mt-4">
              {images.map((img, i) => (
                <button
                  key={img.id}
                  type="button"
                  aria-label={`Show image ${i + 1}`}
                  onClick={() => setSlide(i)}
                  className={`h-2 w-2 rounded-full cursor-pointer ${
                    i === slide ? "bg-black" : "bg-gray-300"
                  }`}
                />
              ))}
            </div>
          )}
        </div>

        {/* Details */}
        <div className="flex flex-col gap-5 max-w-md">
          <div>
            <h1 className="text-2xl font-bold text-black mb-3 break-words">
              {product.title}
            </h1>
            <h2 className="text-sm font-semibold text-gray-800 mb-1">Description:</h2>
            <p className="text-sm text-gray-700 whitespace-pre-line break-words">
              {product.description}
            </p>
          </div>

          {!isPhysical && product.files.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-gray-800 mb-1">Included downloads:</h2>
              <ul className="space-y-1">
                {product.files.map((f, i) => (
                  <li key={i} className="flex items-center gap-2 text-sm text-gray-700">
                    <FileText className="h-4 w-4 text-gray-500" />
                    <span className="truncate">{f.fileName}</span>
                    <span className="text-xs text-gray-500">{formatBytes(f.size)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {product.sizes.length > 0 && (
            <div className="flex flex-col items-center">
              <h2 className="text-sm text-gray-800 mb-2">Sizes</h2>
              <div className="flex flex-wrap justify-center gap-3">
                {product.sizes.map((s) => {
                  const available = sizeAvailable(s);
                  return (
                    <button
                      key={s}
                      type="button"
                      disabled={!available}
                      onClick={() => setSize(s === size ? null : s)}
                      className={`min-w-10 h-10 px-2 rounded-full border text-sm cursor-pointer disabled:cursor-not-allowed disabled:opacity-35 disabled:line-through ${
                        size === s
                          ? "bg-black text-white border-black"
                          : "border-gray-500 hover:border-black"
                      }`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {product.colors.length > 0 && (
            <div className="flex flex-col items-center">
              <h2 className="text-sm text-gray-800 mb-2">Colors</h2>
              <div className="flex flex-wrap justify-center gap-2">
                {product.colors.map((c) => {
                  const available = colorAvailable(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      disabled={!available}
                      onClick={() => setColor(c === color ? null : c)}
                      className={`h-9 px-3 rounded-full border text-sm cursor-pointer disabled:cursor-not-allowed disabled:opacity-35 disabled:line-through ${
                        color === c
                          ? "bg-black text-white border-black"
                          : "border-gray-500 hover:border-black"
                      }`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity */}
          <div className="flex justify-center">
            <div className="inline-flex items-stretch rounded-lg border border-gray-500 overflow-hidden">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="px-4 py-2 border-r border-gray-500 disabled:opacity-30 cursor-pointer"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-16 flex items-center justify-center text-sm tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                disabled={quantity >= MAX_LINE_QUANTITY}
                onClick={() => setQuantity((q) => Math.min(MAX_LINE_QUANTITY, q + 1))}
                className="px-4 py-2 border-l border-gray-500 disabled:opacity-30 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {product.promotion ? (
            <div className="text-center space-y-1">
              <p className="text-[11px] uppercase tracking-wider text-gray-500">
                {product.promotion.title} · {product.promotion.summary}
              </p>
              <PromoPrice
                price={product.price}
                promotionalPrice={product.promotion.promotionalPrice}
                className="text-lg"
              />
              {product.promotion.limitedQuantity && (
                <p className="text-xs text-gray-500">
                  Limited number available at this price.
                </p>
              )}
            </div>
          ) : (
            <p className="text-center text-lg">USD {formatUsd(product.price)}</p>
          )}

          <button
            type="button"
            onClick={handleAdd}
            disabled={soldOut}
            className="w-full rounded-lg border border-black py-3 text-base hover:bg-black hover:text-white transition-colors disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-current disabled:cursor-not-allowed cursor-pointer"
          >
            {soldOut ? "Sold Out" : "Add To Bag"}
          </button>

          {/* Policy note by item type: plans carry the construction license;
              merchandise is under the shipping, return and exchange policy. */}
          {product.itemType === "MERCHANDISE" ? (
            <p className="text-xs text-gray-500 text-center">
              Merchandise is subject to our shipping, return, and exchange
              policies, which you can review and accept in our{" "}
              <Link to="/media-copyright#delivery-returns" className="underline">
                Shop Policy
              </Link>
              .
            </p>
          ) : (
            (product.itemType === "PLANS" || product.requiresLicense) && (
              <p className="text-xs text-gray-500 text-center">
                Plans are sold under a single-construction-use license, which
                you'll review and accept at checkout. See the{" "}
                <Link to="/media-copyright#plan-license" className="underline">
                  Shop Policy
                </Link>
                .
              </p>
            )
          )}
          {product.promotion && (
            <details className="text-xs text-gray-600 border-t border-gray-200 pt-3">
              <summary className="cursor-pointer text-center">
                Promotion terms
              </summary>
              <div className="mt-2 whitespace-pre-line leading-5">
                {product.promotion.termsText}
              </div>
              <p className="mt-2">
                {product.promotion.allowCodeStacking
                  ? "Discount codes can be combined with this offer."
                  : "Discount codes can't be combined with this offer."}{" "}
                <Link to={product.promotion.detailsUrl} className="underline">
                  View Offer Details
                </Link>
              </p>
            </details>
          )}
        </div>
      </div>
    </div>
  );
}
