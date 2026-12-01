import type { CropSide } from "@/components/Common/ImageCropEditor";

/**
 * The crop frames for the promotion card: a wide image across the top of the
 * card on desktops, a small square thumbnail beside the text on phones.
 */
export const PROMOTION_CROP_SIDES: CropSide[] = [
  {
    key: "wide",
    label: "Desktop",
    hint: "Image across the top of the card",
    frameAspect: 16 / 9,
    recommendedWidth: 640,
  },
  {
    key: "tall",
    label: "Mobile",
    hint: "Square thumbnail on phones",
    frameAspect: 1,
    recommendedWidth: 240,
  },
];
