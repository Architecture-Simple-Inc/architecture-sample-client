/** Mirrors eric-architecture src/modules/media/home-images.ts. */
import type { CropRect } from "@/utils/projectImage";

export type HomeDevice = "desktop" | "mobile";

export interface HomeImageRequirement {
  label: string;
  aspect: number;
  aspectLabel: string;
  aspectTolerance: number;
  maxCroppedArea: number;
  minWidth: number;
  minHeight: number;
  idealWidth: number;
  idealHeight: number;
}

export interface HomeImage {
  source: "cover" | "photo" | "upload";
  assetId: string | null;
  url: string;
  width: number | null;
  height: number | null;
  crop: CropRect | null;
}

export interface HomeImageCheck {
  device: HomeDevice;
  image: HomeImage | null;
  region: { width: number; height: number } | null;
  aspect: number | null;
  croppedArea: number | null;
  /** Anything here blocks featuring: missing image, wrong shape, or too small. */
  problems: string[];
  ok: boolean;
}

/** On each featured item in the media lists. */
export interface HomeImagesSummary {
  desktop: HomeImageCheck;
  mobile: HomeImageCheck;
  eligible: boolean;
}

export interface HomeImagesReport extends HomeImagesSummary {
  requirements: Record<HomeDevice, HomeImageRequirement>;
  photos: {
    id: string;
    url: string;
    width: number | null;
    height: number | null;
    crop: unknown;
  }[];
}
