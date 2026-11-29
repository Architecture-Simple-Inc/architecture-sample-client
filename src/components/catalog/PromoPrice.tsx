import { formatUsd } from "@/lib/catalogUpload";

/**
 * A price, with the regular price struck through when a promotion lowers it.
 * Display only — what is charged is always decided at checkout.
 */
export default function PromoPrice({
  price,
  promotionalPrice,
  className = "",
}: {
  price: number;
  promotionalPrice?: number | null;
  className?: string;
}) {
  const reduced =
    promotionalPrice !== undefined &&
    promotionalPrice !== null &&
    promotionalPrice < price;
  if (!reduced) return <span className={className}>USD {formatUsd(price)}</span>;
  return (
    <span className={className}>
      <span className="line-through text-gray-400 mr-1.5">
        USD {formatUsd(price)}
      </span>
      <span>USD {formatUsd(promotionalPrice)}</span>
    </span>
  );
}
