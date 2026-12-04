import { useGetFeaturedPromotionQuery } from "@/redux/api/promotionApi";
import PromotionCard from "./PromotionCard";

/**
 * The homepage's one promotional space, in the hero's bottom-right corner:
 * the featured promotion, when there is one, and nothing otherwise. (Shop
 * items used to fill it when no promotion was featured; that card is gone.)
 */
export default function HomepagePromotionSlot() {
  const { data: promotion, isLoading, isError } = useGetFeaturedPromotionQuery();

  if (isLoading || isError || !promotion) return null;

  return (
    <div className="absolute z-20 bottom-44 md:bottom-6 right-4 md:right-12">
      <PromotionCard promotion={promotion} />
    </div>
  );
}
