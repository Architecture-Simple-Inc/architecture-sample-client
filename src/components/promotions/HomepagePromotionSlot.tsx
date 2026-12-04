import { useGetFeaturedPromotionQuery } from "@/redux/api/promotionApi";
import PromotionCard from "./PromotionCard";

/**
 * The homepage's one promotional space, in the white band across the top of
 * the hero: the featured promotion, when there is one, and nothing otherwise.
 */
export default function HomepagePromotionSlot({ className = "" }: { className?: string }) {
  const { data: promotion, isLoading, isError } = useGetFeaturedPromotionQuery();

  if (isLoading || isError || !promotion) return null;

  return <PromotionCard promotion={promotion} className={className} />;
}
