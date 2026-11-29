import { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Cloud,
  FileText,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { errorMessage } from "@/lib/errorMessage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useCreateProductMutation,
  useRecordProductFileMutation,
  useRemoveProductFileMutation,
  useRemoveProductImageMutation,
  useReorderProductImagesMutation,
  useSignCatalogUploadMutation,
  useUpdateProductMutation,
  useUploadProductImagesMutation,
} from "@/redux/api/catalogApi";
import {
  ITEM_TYPE_LABELS,
  type AdminProduct,
  type ProductFulfillment,
  type ProductInput,
  type ProductStatus,
  type ShopItemType,
} from "@/types/catalog";
import { formatBytes, uploadToCloudinary } from "@/lib/catalogUpload";

const label = "block text-sm font-medium text-gray-700 mb-2";
const MAX_IMAGES = 10;

interface VariantRow {
  key: string;
  id?: string;
  size: string;
  color: string;
  inventory: string;
}

const newRow = (): VariantRow => ({
  key: Math.random().toString(36).slice(2),
  size: "",
  color: "",
  inventory: "0",
});

const defaultFulfillment = (t: ShopItemType): ProductFulfillment =>
  t === "MERCHANDISE" ? "PHYSICAL" : "DIGITAL";

interface Props {
  /** Edit this product; omit to create a new one. */
  product?: AdminProduct;
  onDone?: () => void;
}

/**
 * Create or edit a Shop item. Physical items carry sizes/colours and stock;
 * digital items carry the files delivered after payment; plans add the
 * single-construction-use license the buyer accepts at checkout.
 */
export default function ShopProductForm({ product, onDone }: Props) {
  const isEdit = Boolean(product);

  const [title, setTitle] = useState(product?.title ?? "");
  const [price, setPrice] = useState(product ? product.price.toFixed(2) : "");
  const [unitCost, setUnitCost] = useState(
    product ? product.unitCost.toFixed(2) : "",
  );
  const [itemType, setItemType] = useState<ShopItemType | "">(product?.itemType ?? "");
  const [fulfillment, setFulfillment] = useState<ProductFulfillment>(
    product?.fulfillment ?? "PHYSICAL",
  );
  const [description, setDescription] = useState(product?.description ?? "");
  const [requiresLicense, setRequiresLicense] = useState(
    product?.requiresLicense ?? false,
  );
  const [licenseText, setLicenseText] = useState(product?.licenseText ?? "");
  const [isFeatured, setIsFeatured] = useState(product?.isFeatured ?? false);
  const [status, setStatus] = useState<ProductStatus>(product?.status ?? "DRAFT");
  const [variants, setVariants] = useState<VariantRow[]>(() =>
    product?.variants.filter((v) => v.isActive).length
      ? product.variants
          .filter((v) => v.isActive)
          .map((v) => ({
            key: v.id,
            id: v.id,
            size: v.size ?? "",
            color: v.color ?? "",
            inventory: String(v.inventory),
          }))
      : [newRow()],
  );

  // Files queued on the create form (the edit form uploads them straight away).
  const [newImages, setNewImages] = useState<File[]>([]);
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [fileProgress, setFileProgress] = useState<number | null>(null);

  const imageInput = useRef<HTMLInputElement | null>(null);
  const fileInput = useRef<HTMLInputElement | null>(null);

  const [createProduct] = useCreateProductMutation();
  const [updateProduct] = useUpdateProductMutation();
  const [uploadImages] = useUploadProductImagesMutation();
  const [reorderImages] = useReorderProductImagesMutation();
  const [removeImage] = useRemoveProductImageMutation();
  const [signUpload] = useSignCatalogUploadMutation();
  const [recordFile] = useRecordProductFileMutation();
  const [removeFile] = useRemoveProductFileMutation();

  const isPhysical = fulfillment === "PHYSICAL";
  const existingImages = product?.images ?? [];
  const imageCount = existingImages.length + newImages.length;

  const previews = useMemo(() => newImages.map((f) => URL.createObjectURL(f)), [newImages]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  const chooseType = (t: ShopItemType) => {
    setItemType(t);
    // Start from the type's natural delivery and license; both can still be
    // changed below (e.g. printed plan sets shipped as a physical item).
    setFulfillment(defaultFulfillment(t));
    setRequiresLicense(t === "PLANS");
  };

  // ── Images ──────────────────────────────────────────────────────
  const addImages = async (files: File[]) => {
    const images = files.filter((f) => /^image\/(jpeg|png|webp|gif)$/.test(f.type));
    if (images.length < files.length) toast.error("Only JPEG, PNG, WebP or GIF images can be added.");
    if (!images.length) return;
    if (imageCount + images.length > MAX_IMAGES) {
      toast.error(`A product can have at most ${MAX_IMAGES} images.`);
      return;
    }
    if (!isEdit) {
      setNewImages((prev) => [...prev, ...images]);
      return;
    }
    setBusy("images");
    try {
      await uploadImages({ id: product!.id, files: images }).unwrap();
      toast.success("Images added.");
    } catch (e) {
      toast.error(errorMessage(e, "Could not upload the images."));
    } finally {
      setBusy(null);
    }
  };

  const moveQueued = (i: number, dir: -1 | 1) =>
    setNewImages((prev) => {
      const to = i + dir;
      if (to < 0 || to >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[to]] = [next[to], next[i]];
      return next;
    });

  const moveExisting = async (i: number, dir: -1 | 1) => {
    const ids = existingImages.map((img) => img.id);
    const to = i + dir;
    if (to < 0 || to >= ids.length) return;
    [ids[i], ids[to]] = [ids[to], ids[i]];
    try {
      await reorderImages({ id: product!.id, ids }).unwrap();
    } catch (e) {
      toast.error(errorMessage(e, "Could not reorder the images."));
    }
  };

  const deleteExistingImage = async (imageId: string) => {
    if (!confirm("Remove this image?")) return;
    try {
      await removeImage({ id: product!.id, imageId }).unwrap();
    } catch (e) {
      toast.error(errorMessage(e, "Could not remove the image."));
    }
  };

  // ── Downloadable files ─────────────────────────────────────────
  const uploadFile = async (productId: string, file: File) => {
    const sig = await signUpload("product-file").unwrap();
    setFileProgress(0);
    const uploaded = await uploadToCloudinary(file, sig.data, setFileProgress);
    await recordFile({
      id: productId,
      publicId: uploaded.publicId,
      resourceType: uploaded.resourceType,
      fileName: file.name,
    }).unwrap();
    setFileProgress(null);
  };

  const addFiles = async (files: File[]) => {
    if (!files.length) return;
    if (!isEdit) {
      setNewFiles((prev) => [...prev, ...files]);
      return;
    }
    setBusy("files");
    try {
      for (const f of files) await uploadFile(product!.id, f);
      toast.success(files.length > 1 ? "Files uploaded." : "File uploaded.");
    } catch (e) {
      toast.error(errorMessage(e, "Could not upload the file."));
    } finally {
      setBusy(null);
      setFileProgress(null);
    }
  };

  const deleteExistingFile = async (fileId: string) => {
    if (!confirm("Remove this file? Customers who already bought it keep their access.")) return;
    try {
      await removeFile({ id: product!.id, fileId }).unwrap();
    } catch (e) {
      toast.error(errorMessage(e, "Could not remove the file."));
    }
  };

  // ── Save ───────────────────────────────────────────────────────
  const validate = (publishing: boolean) => {
    if (!title.trim()) return "Enter the item title.";
    if (!itemType) return "Choose the item type.";
    const p = Number(price);
    if (!price || !Number.isFinite(p) || p < 0.5) return "Enter a price of at least $0.50.";
    if (unitCost && (!Number.isFinite(Number(unitCost)) || Number(unitCost) < 0))
      return "Unit cost must be zero or more.";
    if (!description.trim()) return "Enter a description.";
    if (isPhysical) {
      for (const v of variants) {
        if (!/^\d+$/.test(v.inventory)) return "Inventory must be a whole number of 0 or more.";
      }
      const keys = variants.map((v) => `${v.size.trim().toLowerCase()}|${v.color.trim().toLowerCase()}`);
      if (new Set(keys).size !== keys.length) return "Each size/colour combination can only be listed once.";
    }
    if (publishing) {
      if (imageCount === 0) return "Add at least one image before publishing.";
      const fileCount = (product?.files.length ?? 0) + newFiles.length;
      if (!isPhysical && fileCount === 0)
        return "Add the downloadable file before publishing a digital item.";
    }
    return null;
  };

  // Mirrors the server's rule: plans always carry the plan license,
  // merchandise never does, other digital items follow the checkbox.
  const licenseOn =
    itemType === "PLANS" || (itemType !== "MERCHANDISE" && requiresLicense);

  const payload = (): ProductInput => ({
    title: title.trim(),
    description: description.trim(),
    itemType: itemType as ShopItemType,
    fulfillment,
    price: Math.round(Number(price) * 100) / 100,
    unitCost: unitCost ? Math.round(Number(unitCost) * 100) / 100 : 0,
    requiresLicense: licenseOn,
    licenseText: licenseOn ? licenseText.trim() || null : null,
    isFeatured,
    ...(isPhysical
      ? {
          variants: variants.map((v) => ({
            ...(v.id ? { id: v.id } : {}),
            size: v.size.trim() || null,
            color: v.color.trim() || null,
            inventory: Number(v.inventory),
          })),
        }
      : {}),
  });

  const handleCreate = async (publish: boolean) => {
    const problem = validate(publish);
    if (problem) return toast.error(problem);
    setBusy(publish ? "publish" : "draft");
    let createdId: string | null = null;
    try {
      const created = await createProduct(payload()).unwrap();
      createdId = created.data.id;
      if (newImages.length) await uploadImages({ id: createdId, files: newImages }).unwrap();
      for (const f of newFiles) await uploadFile(createdId, f);
      if (publish) await updateProduct({ id: createdId, data: { status: "ACTIVE" } }).unwrap();

      toast.success(publish ? "Item is live in the Shop." : "Item saved as a draft.");
      setTitle("");
      setPrice("");
      setUnitCost("");
      setItemType("");
      setFulfillment("PHYSICAL");
      setDescription("");
      setRequiresLicense(false);
      setLicenseText("");
      setIsFeatured(false);
      setVariants([newRow()]);
      setNewImages([]);
      setNewFiles([]);
      onDone?.();
    } catch (e) {
      const msg = errorMessage(e, "Could not save the item.");
      // The draft exists even if an upload failed; say so rather than invite a duplicate.
      toast.error(
        createdId
          ? `${msg} The item was saved as a draft — finish it from the Shop list.`
          : msg,
      );
    } finally {
      setBusy(null);
      setFileProgress(null);
    }
  };

  const handleSave = async () => {
    const problem = validate(status === "ACTIVE");
    if (problem) return toast.error(problem);
    setBusy("save");
    try {
      await updateProduct({ id: product!.id, data: { ...payload(), status } }).unwrap();
      toast.success("Item updated.");
      onDone?.();
    } catch (e) {
      toast.error(errorMessage(e, "Could not save the item."));
    } finally {
      setBusy(null);
    }
  };

  const disabled = busy !== null;

  return (
    <div className="space-y-4">
      {/* Title + price, side by side as in the mock-up */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr_160px] gap-4">
        <div>
          <label className={label}>
            Item Title <span className="text-red-500">*</span>
          </label>
          <Input
            placeholder="Enter the item title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="border-gray-300"
          />
        </div>
        <div>
          <label className={label}>
            Price <span className="text-red-500">*</span>
          </label>
          <div className="flex items-center rounded-md border border-gray-300 bg-white focus-within:ring-2 focus-within:ring-blue-200">
            <span className="pl-3 text-sm text-gray-500 whitespace-nowrap">USD $</span>
            <input
              inputMode="decimal"
              placeholder="0.00"
              value={price}
              onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))}
              onBlur={() => price && setPrice(Number(price).toFixed(2))}
              className="w-full bg-transparent px-1 py-2 text-sm outline-none"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-[1fr_160px] gap-4">
        <div>
          <label className={label}>
            Item Type <span className="text-red-500">*</span>
          </label>
          <Select value={itemType} onValueChange={(v) => chooseType(v as ShopItemType)}>
            <SelectTrigger className="border-gray-300 w-full">
              <SelectValue placeholder="Select item type" />
            </SelectTrigger>
            <SelectContent className="bg-white">
              {(Object.keys(ITEM_TYPE_LABELS) as ShopItemType[]).map((t) => (
                <SelectItem key={t} value={t} className="cursor-pointer">
                  {ITEM_TYPE_LABELS[t]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className={label}>Unit Cost</label>
          <div className="flex items-center rounded-md border border-gray-300 bg-white focus-within:ring-2 focus-within:ring-blue-200">
            <span className="pl-3 text-sm text-gray-500 whitespace-nowrap">USD $</span>
            <input
              inputMode="decimal"
              placeholder="0.00"
              value={unitCost}
              onChange={(e) => setUnitCost(e.target.value.replace(/[^\d.]/g, ""))}
              onBlur={() => unitCost && setUnitCost(Number(unitCost).toFixed(2))}
              className="w-full bg-transparent px-1 py-2 text-sm outline-none"
            />
          </div>
        </div>
      </div>
      <p className="text-[11px] text-gray-500 -mt-2">
        Unit cost is what one item costs the studio to make. It feeds Shop Cost
        in Financials and is never shown to customers.
      </p>

      {itemType && (
        <div>
          <label className={label}>Delivery</label>
          <div className="inline-flex rounded-md border border-gray-300 bg-white p-0.5">
            {(["PHYSICAL", "DIGITAL"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFulfillment(f)}
                className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
                  fulfillment === f ? "bg-blue-600 text-white" : "text-gray-600 hover:bg-gray-50"
                }`}
              >
                {f === "PHYSICAL" ? "Physical (shipped)" : "Digital (download)"}
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <label className={label}>
          Description <span className="text-red-500">*</span>
        </label>
        <Textarea
          placeholder="Describe the item"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="border-gray-300 min-h-48"
        />
      </div>

      {/* Physical: sizes / colours / stock */}
      {itemType && isPhysical && (
        <div>
          <label className={label}>Sizes, Colors &amp; Inventory</label>
          <div className="space-y-2">
            <div className="grid grid-cols-[1fr_1fr_90px_28px] gap-2 text-[11px] font-medium text-gray-500 px-0.5">
              <span>Size (optional)</span>
              <span>Color (optional)</span>
              <span>In stock</span>
              <span />
            </div>
            {variants.map((v, i) => (
              <div key={v.key} className="grid grid-cols-[1fr_1fr_90px_28px] gap-2 items-center">
                <Input
                  placeholder="e.g. M"
                  value={v.size}
                  onChange={(e) =>
                    setVariants((rows) =>
                      rows.map((r, j) => (j === i ? { ...r, size: e.target.value } : r)),
                    )
                  }
                  className="border-gray-300 h-9"
                />
                <Input
                  placeholder="e.g. Black"
                  value={v.color}
                  onChange={(e) =>
                    setVariants((rows) =>
                      rows.map((r, j) => (j === i ? { ...r, color: e.target.value } : r)),
                    )
                  }
                  className="border-gray-300 h-9"
                />
                <Input
                  inputMode="numeric"
                  value={v.inventory}
                  onChange={(e) =>
                    setVariants((rows) =>
                      rows.map((r, j) =>
                        j === i ? { ...r, inventory: e.target.value.replace(/\D/g, "") } : r,
                      ),
                    )
                  }
                  className="border-gray-300 h-9"
                />
                <button
                  type="button"
                  disabled={variants.length === 1}
                  onClick={() => setVariants((rows) => rows.filter((_, j) => j !== i))}
                  className="text-gray-400 hover:text-red-500 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                  title="Remove"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setVariants((rows) => [...rows, newRow()])}
              className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add size / color
            </button>
            <p className="text-[11px] text-gray-500">
              Leave size and color blank for items that come in one version.
              Shipping is a flat $17 per order.
            </p>
          </div>
        </div>
      )}

      {/* Digital: files delivered after payment */}
      {itemType && !isPhysical && (
        <div>
          <label className={label}>
            Downloadable Files <span className="text-red-500">*</span>
          </label>
          <input
            ref={fileInput}
            type="file"
            multiple
            className="hidden"
            onChange={(e) => {
              addFiles(Array.from(e.target.files ?? []));
              e.target.value = "";
            }}
          />
          <div className="space-y-2">
            {product?.files.map((f) => (
              <FileChip
                key={f.id}
                name={f.fileName}
                size={f.size}
                onRemove={() => deleteExistingFile(f.id)}
              />
            ))}
            {newFiles.map((f, i) => (
              <FileChip
                key={`${f.name}-${i}`}
                name={f.name}
                size={f.size}
                onRemove={() => setNewFiles((prev) => prev.filter((_, j) => j !== i))}
              />
            ))}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled}
              onClick={() => fileInput.current?.click()}
              className="text-xs border-gray-300 bg-white cursor-pointer"
            >
              {busy === "files" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
              ) : (
                <Plus className="h-3.5 w-3.5 mr-1" />
              )}
              Add file
            </Button>
            {fileProgress !== null && (
              <p className="text-xs text-gray-500">Uploading file… {fileProgress}%</p>
            )}
            <p className="text-[11px] text-gray-500">
              Stored privately. Buyers get a download link after payment;
              nobody else can open these files.
            </p>
          </div>
        </div>
      )}

      {/* Plans: license acknowledgment (never for merchandise) */}
      {itemType && itemType !== "MERCHANDISE" && (
        <div className="rounded-lg border border-gray-200 bg-white/60 p-3 space-y-2">
          <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
            <Checkbox
              checked={licenseOn}
              disabled={itemType === "PLANS"}
              onCheckedChange={(c) => setRequiresLicense(Boolean(c))}
            />
            Buyer must accept the single-construction-use license before purchase
            {itemType === "PLANS" && (
              <span className="text-xs text-gray-500">(always, for plans)</span>
            )}
          </label>
          {licenseOn && (
            <Textarea
              placeholder="Leave blank to use the standard plan license from the Shop Policy."
              value={licenseText}
              onChange={(e) => setLicenseText(e.target.value)}
              className="border-gray-300 min-h-20 text-xs"
            />
          )}
        </div>
      )}

      <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
        <Checkbox checked={isFeatured} onCheckedChange={(c) => setIsFeatured(Boolean(c))} />
        Feature this item on the home page
      </label>

      {/* Images */}
      <input
        ref={imageInput}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={(e) => {
          addImages(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      <div
        onClick={() => !disabled && imageInput.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          addImages(Array.from(e.dataTransfer.files ?? []));
        }}
        className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center cursor-pointer hover:border-blue-400 transition-colors"
      >
        {busy === "images" ? (
          <Loader2 className="mx-auto h-8 w-8 text-gray-400 mb-2 animate-spin" />
        ) : (
          <Cloud className="mx-auto h-8 w-8 text-gray-400 mb-2" />
        )}
        <p className="text-sm text-gray-600">Upload images</p>
        <p className="text-xs text-gray-500 mt-1">Click or drag and drop images here</p>
      </div>
      <p
        className={`text-xs font-medium ${
          imageCount === 0 ? "text-red-500" : "text-green-600"
        }`}
      >
        {imageCount} / {MAX_IMAGES} photos
        {imageCount === 0 && " (at least 1 needed to publish)"}
      </p>

      {(existingImages.length > 0 || newImages.length > 0) && (
        <div className="flex flex-wrap gap-2">
          {existingImages.map((img, i) => (
            <Thumb
              key={img.id}
              src={img.url}
              index={i}
              total={existingImages.length}
              onMove={(dir) => moveExisting(i, dir)}
              onRemove={() => deleteExistingImage(img.id)}
            />
          ))}
          {newImages.map((_, i) => (
            <Thumb
              key={previews[i]}
              src={previews[i]}
              index={i}
              total={newImages.length}
              onMove={(dir) => moveQueued(i, dir)}
              onRemove={() => setNewImages((prev) => prev.filter((_, j) => j !== i))}
            />
          ))}
        </div>
      )}
      {isEdit && (
        <p className="text-[11px] text-gray-500">
          Image and file changes are saved as soon as you make them.
        </p>
      )}

      {isEdit ? (
        <>
          <div>
            <label className={label}>Status</label>
            <Select value={status} onValueChange={(v) => setStatus(v as ProductStatus)}>
              <SelectTrigger className="border-gray-300 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white">
                <SelectItem value="DRAFT" className="cursor-pointer">Draft</SelectItem>
                <SelectItem value="ACTIVE" className="cursor-pointer">Active (on sale)</SelectItem>
                <SelectItem value="INACTIVE" className="cursor-pointer">Inactive (hidden)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button
            onClick={handleSave}
            disabled={disabled}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 cursor-pointer disabled:opacity-50"
          >
            {busy === "save" ? "Saving…" : "Save Changes"}
          </Button>
        </>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            onClick={() => handleCreate(false)}
            disabled={disabled}
            className="border-blue-600 text-blue-600 bg-white hover:bg-blue-50 font-semibold cursor-pointer"
          >
            {busy === "draft" ? "Saving…" : "Save as Draft"}
          </Button>
          <Button
            onClick={() => handleCreate(true)}
            disabled={disabled}
            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer disabled:opacity-50"
          >
            {busy === "publish"
              ? fileProgress !== null
                ? `Uploading… ${fileProgress}%`
                : "Publishing…"
              : "Publish to Shop"}
          </Button>
        </div>
      )}
    </div>
  );
}

function Thumb({
  src,
  index,
  total,
  onMove,
  onRemove,
}: {
  src: string;
  index: number;
  total: number;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}) {
  return (
    <div className="relative w-24 rounded-md border border-gray-300 bg-white overflow-hidden">
      <img src={src} alt="" className="h-20 w-full object-cover" />
      {index === 0 && (
        <span className="absolute top-1 left-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-blue-600 text-white">
          Cover
        </span>
      )}
      <div className="flex items-center justify-between px-1 py-0.5">
        <button
          type="button"
          disabled={index === 0}
          onClick={() => onMove(-1)}
          className="text-gray-500 hover:text-gray-900 disabled:opacity-25 cursor-pointer"
          title="Move earlier"
        >
          <ChevronLeft size={14} />
        </button>
        <button
          type="button"
          onClick={onRemove}
          className="text-gray-500 hover:text-red-500 cursor-pointer"
          title="Remove"
        >
          <X size={14} />
        </button>
        <button
          type="button"
          disabled={index === total - 1}
          onClick={() => onMove(1)}
          className="text-gray-500 hover:text-gray-900 disabled:opacity-25 cursor-pointer"
          title="Move later"
        >
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
}

function FileChip({
  name,
  size,
  onRemove,
}: {
  name: string;
  size: number;
  onRemove: () => void;
}) {
  return (
    <div className="flex items-center gap-2 bg-white rounded-md px-3 py-2 text-sm border border-gray-300">
      <FileText className="h-4 w-4 text-gray-500 shrink-0" />
      <span className="truncate flex-1">{name}</span>
      <span className="text-xs text-gray-500 shrink-0">{formatBytes(size)}</span>
      <button
        type="button"
        onClick={onRemove}
        className="text-gray-500 hover:text-red-500 cursor-pointer"
        title="Remove"
      >
        <X size={16} />
      </button>
    </div>
  );
}
