import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  CheckCircle2,
  Crop,
  ImageIcon,
  Loader2,
  Upload,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import ProjectPhoto from "@/components/Common/ProjectPhoto";
import ImageCropEditor from "@/components/Common/ImageCropEditor";
import { HERO_BAND } from "@/components/homeComponent/HeroFeatureItem";
import {
  useGetHomeImagesQuery,
  useSetHomeImageMutation,
  useSignHomeImageUploadMutation,
  useUpdateMediaAssetMutation,
} from "@/redux/features/Media/mediaApi";
import { uploadToCloudinary } from "@/lib/catalogUpload";
import { errorMessage } from "@/lib/errorMessage";
import { toAssetCrop, type AssetCrop } from "@/utils/projectImage";
import type {
  HomeDevice,
  HomeImage,
  HomeImageCheck,
  HomeImageRequirement,
  HomeImagesReport,
} from "@/types/homeImages";

/**
 * The preview frames: the shapes the hero really is (a 1920×1080 desktop
 * less the navbar, and an upright phone), not the requirement's nominal
 * 16:9, so what is shown here is what visitors see.
 */
const FRAME_CLASS: Record<HomeDevice, string> = {
  desktop: "aspect-[1.89] w-full",
  mobile: "aspect-[9/19] w-[7.5rem]",
};

const SOURCE_LABEL: Record<HomeImage["source"], string> = {
  cover: "Cover photo",
  photo: "Project photo",
  upload: "Uploaded for the home page",
};

/** The resolved image as ProjectPhoto takes it: its crop applies whatever the frame. */
const asProjectImage = (image: HomeImage) => ({
  url: image.url,
  width: image.width,
  height: image.height,
  crop: image.crop ? { wide: image.crop, tall: image.crop } : null,
});

/** Reads a file's pixel size before it is sent, to warn early. */
const readImageSize = (file: File) =>
  new Promise<{ width: number; height: number } | null>((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      resolve(null);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });

/**
 * Homepage eligibility for one project: a desktop and a mobile preview, each
 * checked against the homepage image requirements, with ways to fix what
 * fails (adjust the crop, pick another of the project's photos, or upload an
 * image just for the home page). Only homepage eligibility: none of this
 * affects the project in the portfolio.
 */
export default function HomeImagesReview({
  mediaId,
  canEdit,
}: {
  mediaId: string;
  canEdit: boolean;
}) {
  const { data: report, isLoading, isFetching, error } = useGetHomeImagesQuery(mediaId);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-sm text-gray-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Checking the homepage images…
      </div>
    );
  }
  if (!report) {
    return (
      <p className="py-8 text-center text-sm text-red-600">
        {errorMessage(error, "Could not check this project's images.")}
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div
        className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${
          report.eligible
            ? "border-green-200 bg-green-50 text-green-800"
            : "border-red-200 bg-red-50 text-red-800"
        }`}
      >
        {report.eligible ? (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
        ) : (
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
        )}
        <p>
          {report.eligible
            ? "Both images meet the homepage requirements."
            : "This project can't go on the home page until both images below meet the requirements. Adjust crop fixes the shape; a photo that is too small needs a larger version uploaded. It can still be published in the portfolio."}
        </p>
        {isFetching && <Loader2 className="ml-auto h-4 w-4 animate-spin" />}
      </div>

      <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
        {(["desktop", "mobile"] as const).map((device) => (
          <DeviceSlot
            key={device}
            mediaId={mediaId}
            device={device}
            check={report[device]}
            requirement={report.requirements[device]}
            photos={report.photos}
            canEdit={canEdit}
          />
        ))}
      </div>

      <p className="text-[11px] leading-4 text-gray-500">
        Requirements: desktop {report.requirements.desktop.aspectLabel}, mobile{" "}
        {report.requirements.mobile.aspectLabel}, each within{" "}
        {Math.round(report.requirements.desktop.aspectTolerance * 100)}% of its shape
        (no more than {Math.round(report.requirements.desktop.maxCroppedArea * 100)}% cropped
        away), large enough to fill the screen without being enlarged, and never stretched.
      </p>
    </div>
  );
}

function DeviceSlot({
  mediaId,
  device,
  check,
  requirement,
  photos,
  canEdit,
}: {
  mediaId: string;
  device: HomeDevice;
  check: HomeImageCheck;
  requirement: HomeImageRequirement;
  photos: HomeImagesReport["photos"];
  canEdit: boolean;
}) {
  const [picking, setPicking] = useState(false);
  const [cropping, setCropping] = useState(false);
  const [uploading, setUploading] = useState<number | null>(null);
  const fileInput = useRef<HTMLInputElement | null>(null);
  const [setHomeImage, { isLoading: saving }] = useSetHomeImageMutation();
  const [signUpload] = useSignHomeImageUploadMutation();
  const [updateAsset, { isLoading: savingCrop }] = useUpdateMediaAssetMutation();

  const image = check.image;
  const photo = image?.assetId ? photos.find((p) => p.id === image.assetId) : undefined;
  const busy = saving || uploading !== null;

  const choose = async (
    body: { assetId: string } | { publicId: string } | { reset: true },
    done: string,
  ) => {
    try {
      const next = await setHomeImage({ id: mediaId, device, body }).unwrap();
      const result = next[device];
      if (result.ok) toast.success(done);
      else toast.warning(`${done} It doesn't meet the ${requirement.label.toLowerCase()} requirements yet.`);
    } catch (e) {
      toast.error(errorMessage(e, "Could not change the image."));
    }
  };

  const onFile = async (file: File) => {
    const size = await readImageSize(file);
    if (size) {
      const tooSmall =
        Math.min(size.width / requirement.minWidth, size.height / requirement.minHeight) < 1;
      // It could never pass, so don't upload it: say why and what is needed.
      if (tooSmall) {
        toast.error(
          `This image is ${size.width} × ${size.height} px, smaller than the ${requirement.minWidth} × ${requirement.minHeight} px the ${requirement.label.toLowerCase()} frame needs (ideally ${requirement.idealWidth} × ${requirement.idealHeight}). Please choose a larger image.`,
          { duration: 8000 },
        );
        return;
      }
    }
    try {
      setUploading(0);
      const sig = await signUpload().unwrap();
      const uploaded = await uploadToCloudinary(file, sig, setUploading);
      await choose({ publicId: uploaded.publicId }, "Image uploaded.");
    } catch (e) {
      toast.error(errorMessage(e, "Upload failed."));
    } finally {
      setUploading(null);
    }
  };

  const saveCrop = async (crop: AssetCrop | null) => {
    if (!photo) return;
    try {
      await updateAsset({ mediaId, assetId: photo.id, data: { crop } }).unwrap();
      toast.success("Crop saved.");
      setCropping(false);
    } catch (e) {
      toast.error(errorMessage(e, "Could not save the crop."));
    }
  };

  return (
    <div className={`min-w-0 space-y-2 ${device === "mobile" ? "sm:w-56" : ""}`}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-semibold text-gray-800">{requirement.label}</p>
        <p className="text-[10px] text-gray-500">
          ideal {requirement.idealWidth} × {requirement.idealHeight}
        </p>
      </div>

      {/* How the hero shows it, band included. */}
      <div
        className={`relative overflow-hidden rounded-md border border-gray-200 bg-gray-100 ${FRAME_CLASS[device]}`}
      >
        {image ? (
          <>
            <ProjectPhoto
              image={asProjectImage(image)}
              alt=""
              sizes={device === "desktop" ? "400px" : "120px"}
              className="absolute inset-0"
            />
            <div className={`absolute inset-x-0 top-0 h-1/5 ${HERO_BAND}`} />
          </>
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <ImageIcon className="h-5 w-5 text-gray-400" />
          </div>
        )}
        {uploading !== null && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/70 text-xs text-gray-700">
            <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> {uploading}%
          </div>
        )}
      </div>

      {image && (
        <p className="text-[11px] text-gray-500">
          {SOURCE_LABEL[image.source]}
          {check.region && (
            <>
              {" "}
              • {check.region.width} × {check.region.height} px
              {image.crop ? " (cropped)" : ""}
            </>
          )}
        </p>
      )}

      {check.ok ? (
        <p className="flex items-center gap-1 text-xs text-green-700">
          <CheckCircle2 className="h-3.5 w-3.5" />{" "}
          Meets the requirements
        </p>
      ) : (
        <ul className="space-y-1 text-xs text-red-700">
          {check.problems.map((p) => (
            <li key={p} className="flex gap-1">
              <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> <span>{p}</span>
            </li>
          ))}
        </ul>
      )}

      {canEdit && (
        <div className="flex flex-wrap gap-1.5">
          {photo && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => setCropping(true)}
              className="h-7 text-[11px] cursor-pointer"
            >
              <Crop className="mr-1 h-3 w-3" /> Adjust crop
            </Button>
          )}
          {photos.length > 1 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => setPicking((v) => !v)}
              className="h-7 text-[11px] cursor-pointer"
            >
              <ImageIcon className="mr-1 h-3 w-3" /> Choose photo
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => fileInput.current?.click()}
            className="h-7 text-[11px] cursor-pointer"
          >
            <Upload className="mr-1 h-3 w-3" /> Upload {requirement.label.toLowerCase()} image
          </Button>
          {image && image.source !== "cover" && photos.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={busy}
              onClick={() => choose({ reset: true }, "Back to the cover photo.")}
              className="h-7 text-[11px] text-gray-600 cursor-pointer"
            >
              Use cover photo
            </Button>
          )}
          <input
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) onFile(file);
            }}
          />
        </div>
      )}

      {picking && (
        <div className="grid grid-cols-4 gap-1.5 rounded-md border border-gray-200 p-1.5">
          {photos.map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={busy}
              onClick={async () => {
                await choose({ assetId: p.id }, "Photo chosen.");
                setPicking(false);
              }}
              className={`relative aspect-square overflow-hidden rounded cursor-pointer ring-offset-1 hover:ring-2 hover:ring-blue-400 ${
                p.id === image?.assetId ? "ring-2 ring-blue-600" : ""
              }`}
              title={p.width && p.height ? `${p.width} × ${p.height} px` : "Size unknown"}
            >
              <img src={p.url} alt="" className="h-full w-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {cropping && photo && (
        <ImageCropEditor
          key={photo.id}
          open
          onClose={() => setCropping(false)}
          imageUrl={photo.url}
          imageWidth={photo.width}
          imageHeight={photo.height}
          initialCrop={toAssetCrop(photo.crop)}
          onSave={saveCrop}
          isSaving={savingCrop}
        />
      )}
    </div>
  );
}
