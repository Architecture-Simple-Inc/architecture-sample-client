import { Tag } from "lucide-react";

export interface ProjectPromotionFields {
  promotionStatus?: "PENDING_REVIEW" | "ACCEPTED" | "DECLINED" | null;
  promotionIdentifier?: string | null;
  promotion?: { code: string; name: string } | null;
}

/**
 * Marks a project that came in through a promotion: its acceptance number
 * once accepted (FOUNDING20-003), else the code and where review stands.
 */
export default function PromotionBadge({
  project,
  size = "sm",
}: {
  project: ProjectPromotionFields;
  size?: "sm" | "md";
}) {
  if (!project.promotion && !project.promotionIdentifier) return null;
  const code = project.promotion?.code ?? "";
  const label =
    project.promotionStatus === "ACCEPTED" && project.promotionIdentifier
      ? project.promotionIdentifier
      : project.promotionStatus === "DECLINED"
        ? `${code} · declined`
        : `${code} · pending review`;
  const tone =
    project.promotionStatus === "ACCEPTED"
      ? "bg-violet-50 text-violet-800 border-violet-200"
      : project.promotionStatus === "DECLINED"
        ? "bg-gray-50 text-gray-500 border-gray-200"
        : "bg-amber-50 text-amber-800 border-amber-200";
  return (
    <span
      title={project.promotion?.name ? `Promotion: ${project.promotion.name}` : "Promotion"}
      className={`inline-flex items-center gap-1 border rounded-md font-medium ${tone} ${
        size === "md" ? "px-3 py-1 text-sm" : "px-1.5 py-0.5 text-[10px]"
      }`}
    >
      <Tag className={size === "md" ? "w-3.5 h-3.5" : "w-3 h-3"} />
      {label}
    </span>
  );
}
