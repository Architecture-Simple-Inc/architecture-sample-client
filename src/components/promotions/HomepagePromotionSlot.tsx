import FeaturedShopItem from "@/components/catalog/FeaturedShopItem";
import { useGetFeaturedPromotionQuery } from "@/redux/api/promotionApi";
import PromotionCard from "./PromotionCard";

/**
 * The homepage's one promotional space, in the hero's bottom-right corner.
 *
 * A featured promotion takes the space; otherwise it falls back to the Shop
 * items marked "Feature on home page", exactly as before promotions existed.
 * Nothing renders while the promotion request is in flight, so the Shop card
 * never flashes up only to be replaced.
 */
export default function HomepagePromotionSlot() {
  const { data: promotion, isLoading, isError } = useGetFeaturedPromotionQuery();

  if (isLoading) return null;
  if (!promotion || isError) return <FeaturedShopItem />;

  return (
    <div className="absolute z-20 bottom-6 right-4 md:right-12">
      <PromotionCard promotion={promotion} />
    </div>
  );
}
