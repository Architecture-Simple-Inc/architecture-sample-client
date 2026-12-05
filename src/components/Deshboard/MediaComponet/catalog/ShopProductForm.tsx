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
  useGetPlanLicenseQuery,
  useGetStockExpensesQuery,
  useSavePlanLicenseMutation,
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
  /** "Other" chosen: the value is typed rather than picked. */
  sizeOther: boolean;
  colorOther: boolean;
  inventory: string;
}

const SIZE_OPTIONS = ["XS", "S", "M", "L", "XL", "XXL"];
const COLOR_OPTIONS = ["Black", "White", "Red"];
/** Select values for "no size/colour" and "type my own". Never stored. */
const NONE = "__none__";
const OTHER = "__other__";

/** A stored value as the dropdown shows it: a listed option, or Other. */
const fromStored = (value: string | null, options: string[]) => {
  const v = value?.trim() ?? "";
  const listed = options.find((o) => o.toLowerCase() === v.toLowerCase());
  return listed
    ? { value: listed, other: false }
    : { value: v, other: v !== "" };
};

const newRow = (): VariantRow => ({
  key: Math.random().toString(36).slice(2),
  size: "",
  color: "",
  sizeOther: false,
  colorOther: false,
  inventory: "0",
});

const usd2 = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD" });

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
  // The Shop expense that bought this item's stock. The unit cost is worked
  // out from it: amount ÷ units in stock.
  const [shopExpenseId, setShopExpenseId] = useState(
    product?.shopExpense?.id ?? "",
  );
  // An item already on file keeps the unit cost it was saved with until the
  // expense or the stock is changed here — after some have sold, the stock
  // left is no longer what the expense bought.
  const [costDirty, setCostDirty] = useState(!product);
  const [itemType, setItemType] = useState<ShopItemType | "">(
    product?.itemType ?? "",
  );
  // Delivery follows the type: merchandise ships; plans and digital items
  // download.
  const [fulfillment, setFulfillment] = useState<ProductFulfillment>(
    product ? defaultFulfillment(product.itemType) : "PHYSICAL",
  );
  const [description, setDescription] = useState(product?.description ?? "");
  const [licenseText, setLicenseText] = useState(product?.licenseText ?? "");
  // The default agreement is loaded into the box once, then it is the
  // architect's to edit.
  const licensePrefilled = useRef(Boolean(product?.licenseText));
  const [status, setStatus] = useState<ProductStatus>(
    product?.status ?? "DRAFT",
  );
  // Clothing is stocked by size and colour; other merchandise (books,
  // rulers, hats) is one count.
  const [stockKind, setStockKind] = useState<"CLOTHING" | "GENERAL">(() =>
    product?.variants.some((v) => v.isActive && (v.size || v.color))
      ? "CLOTHING"
      : "GENERAL",
  );
  const [variants, setVariants] = useState<VariantRow[]>(() =>
    product?.variants.filter((v) => v.isActive).length
      ? product.variants
          .filter((v) => v.isActive)
          .map((v) => {
            const size = fromStored(v.size, SIZE_OPTIONS);
            const color = fromStored(v.color, COLOR_OPTIONS);
            return {
              key: v.id,
              id: v.id,
              size: size.value,
              sizeOther: size.other,
              color: color.value,
              colorOther: color.other,
              inventory: String(v.inventory),
            };
          })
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
  const isPlan = itemType === "PLANS";

  const { data: stockExpensesRes } = useGetStockExpensesQuery(undefined, {
    skip: !isPhysical,
  });
  const { data: planLicenseRes } = useGetPlanLicenseQuery(undefined, {
    skip: !isPlan,
  });
  const [savePlanLicense, { isLoading: savingLicense }] =
    useSavePlanLicenseMutation();
  const planLicense = planLicenseRes?.data;

  // Plans open with the default agreement already in the box.
  useEffect(() => {
    if (!isPlan || licensePrefilled.current || !planLicense?.text) return;
    licensePrefilled.current = true;
    setLicenseText((t) => t || planLicense.text);
  }, [isPlan, planLicense?.text]);

  const stockExpenses = stockExpensesRes?.data ?? [];
  const selectedExpense =
    stockExpenses.find((e) => e.id === shopExpenseId) ??
    (product?.shopExpense?.id === shopExpenseId
      ? product.shopExpense
      : undefined);
  const totalStock = variants.reduce(
    (s, v) => s + (Number(v.inventory) || 0),
    0,
  );
  const derivedCost =
    selectedExpense && totalStock > 0
      ? Math.round((selectedExpense.amount / totalStock) * 100) / 100
      : null;
  // Downloads cost nothing to deliver, so they carry no unit cost.
  const unitCost = !isPhysical
    ? 0
    : costDirty
      ? derivedCost
      : (product?.unitCost ?? derivedCost);
  const priceNum = Number(price);
  const profitability =
    unitCost !== null && priceNum > 0
      ? ((priceNum - unitCost) / priceNum) * 100
      : null;

  const updateRow = (i: number, patch: Partial<VariantRow>) =>
    setVariants((rows) =>
      rows.map((r, j) => (j === i ? { ...r, ...patch } : r)),
    );

  const existingImages = product?.images ?? [];
  const imageCount = existingImages.length + newImages.length;

  const previews = useMemo(
    () => newImages.map((f) => URL.createObjectURL(f)),
    [newImages],
  );
  useEffect(
    () => () => previews.forEach((u) => URL.revokeObjectURL(u)),
    [previews],
  );

  const chooseType = (t: ShopItemType) => {
    setItemType(t);
    setFulfillment(defaultFulfillment(t));
  };

  const saveLicenseAsDefault = async () => {
    if (!licenseText.trim()) return toast.error("The agreement is empty.");
    try {
      await savePlanLicense(licenseText.trim()).unwrap();
      toast.success("Saved. New plans will start with this agreement.");
    } catch (e) {
      toast.error(errorMessage(e, "Could not save the agreement."));
    }
  };

  // ── Images ──────────────────────────────────────────────────────
  const addImages = async (files: File[]) => {
    const images = files.filter((f) =>
      /^image\/(jpeg|png|webp|gif)$/.test(f.type),
    );
    if (images.length < files.length)
      toast.error("Only JPEG, PNG, WebP or GIF images can be added.");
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
    if (
      !confirm(
        "Remove this file? Customers who already bought it keep their access.",
      )
    )
      return;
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
    if (!price || !Number.isFinite(p) || p < 0.5)
      return "Enter a price of at least $0.50.";
    if (!description.trim()) return "Enter a description.";
    if (isPhysical) {
      for (const v of variants) {
        if (!/^\d+$/.test(v.inventory))
          return "Inventory must be a whole number of 0 or more.";
        if (v.sizeOther && !v.size.trim())
          return "Type the size, or pick one from the list.";
        if (v.colorOther && !v.color.trim())
          return "Type the color, or pick one from the list.";
      }
      const keys = variants.map(
        (v) => `${v.size.trim().toLowerCase()}|${v.color.trim().toLowerCase()}`,
      );
      if (new Set(keys).size !== keys.length)
        return "Each size/colour combination can only be listed once.";
      if (publishing && !shopExpenseId)
        return "Select the Shop expense that bought this item's stock before publishing.";
      if (shopExpenseId && costDirty && totalStock === 0)
        return "Enter how many are in stock: the unit cost is the expense divided by the units in stock.";
    }
    if (publishing) {
      if (imageCount === 0) return "Add at least one image before publishing.";
      const fileCount = (product?.files.length ?? 0) + newFiles.length;
      if (!isPhysical && fileCount === 0)
        return "Add the downloadable file before publishing a digital item.";
    }
    return null;
  };

  // Mirrors the server's rule: only plans carry the plan license.
  const licenseOn = isPlan;

  const payload = (): ProductInput => ({
    title: title.trim(),
    description: description.trim(),
    itemType: itemType as ShopItemType,
    fulfillment,
    price: Math.round(Number(price) * 100) / 100,
    unitCost: unitCost ?? 0,
    shopExpenseId: isPhysical ? shopExpenseId || null : null,
    requiresLicense: licenseOn,
    licenseText: licenseOn ? licenseText.trim() || null : null,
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
      if (newImages.length)
        await uploadImages({ id: createdId, files: newImages }).unwrap();
      for (const f of newFiles) await uploadFile(createdId, f);
      if (publish)
        await updateProduct({
          id: createdId,
          data: { status: "ACTIVE" },
        }).unwrap();

      toast.success(
        publish ? "Item is live in the Shop." : "Item saved as a draft.",
      );
      setTitle("");
      setPrice("");
      setShopExpenseId("");
      setCostDirty(true);
      setItemType("");
      setFulfillment("PHYSICAL");
      setDescription("");
      setLicenseText("");
      licensePrefilled.current = false;
      setVariants([newRow()]);
      setStockKind("GENERAL");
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
      await updateProduct({
        id: product!.id,
        data: { ...payload(), status },
      }).unwrap();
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
      {/* Type + price first, then the title */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr_160px] gap-4">
        <div>
          <label className={label}>
            Item Type <span className="text-red-500">*</span>
          </label>
          <Select
            value={itemType}
            onValueChange={(v) => chooseType(v as ShopItemType)}
          >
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
          <label className={label}>
            Price <span className="text-red-500">*</span>
          </label>
          <div className="flex items-center rounded-md border border-gray-300 bg-white focus-within:ring-2 focus-within:ring-blue-200">
            <span className="pl-3 text-sm text-gray-500 whitespace-nowrap">
              USD $
            </span>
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
            Item Title <span className="text-red-500">*</span>
          </label>
          <Input
            placeholder="Enter the item title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="border-gray-300"
          />
        </div>
        {isPhysical && (
          <div className="space-y-3">
            <div>
              <label className={label}>Unit Cost</label>
              <div
                title="Worked out from the Shop expense below"
                className="flex items-center h-9 rounded-md border border-gray-300 bg-gray-50 px-3 text-sm"
              >
                <span className="text-gray-500 whitespace-nowrap mr-1">
                  USD $
                </span>
                <span className="tabular-nums">
                  {unitCost !== null ? unitCost.toFixed(2) : "—"}
                </span>
              </div>
            </div>
            <div>
              <label className={label}>Profitability</label>
              <div
                title="(Price − Unit Cost) ÷ Price"
                className="flex items-center h-9 rounded-md border border-gray-300 bg-gray-50 px-3 text-sm tabular-nums"
              >
                {profitability !== null ? `${profitability.toFixed(1)}%` : "—"}
              </div>
            </div>
          </div>
        )}
      </div>
      {isPhysical && (
        <p className="text-[11px] text-gray-500 -mt-2">
          Unit cost = the Shop expense ÷ units in stock
          {selectedExpense && totalStock > 0 && costDirty
            ? ` (${usd2(selectedExpense.amount)} ÷ ${totalStock} = ${usd2(derivedCost ?? 0)})`
            : ""}
          . Profitability = (price − unit cost) ÷ price. Neither is shown to
          customers.
        </p>
      )}

      {itemType && (
        <div>
          <label className={label}>Delivery</label>
          <span className="inline-flex rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white">
            {isPhysical ? "Physical (shipped)" : "Digital (download)"}
          </span>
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

      {/* Physical: the expense that bought the stock */}
      {itemType && isPhysical && (
        <div>
          <label className={label}>
            Select Shop Expense <span className="text-red-500">*</span>
          </label>
          <Select
            value={shopExpenseId || NONE}
            onValueChange={(v) => {
              setShopExpenseId(v === NONE ? "" : v);
              setCostDirty(true);
            }}
          >
            <SelectTrigger className="border-gray-300 w-full">
              <SelectValue placeholder="Shop Expense: Expense Name" />
            </SelectTrigger>
            <SelectContent className="bg-white max-h-72">
              <SelectItem value={NONE} className="cursor-pointer text-gray-500">
                Select the expense that bought this stock
              </SelectItem>
              {stockExpenses.map((e) => {
                const others = e.products.filter((p) => p.id !== product?.id);
                return (
                  <SelectItem
                    key={e.id}
                    value={e.id}
                    className="cursor-pointer"
                  >
                    {e.description} · {usd2(e.amount)} ·{" "}
                    {new Date(e.date).toLocaleDateString()}
                    {others.length
                      ? ` · also stock for ${others.map((p) => p.title).join(", ")}`
                      : ""}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
          <p className="text-[11px] text-gray-500 mt-1">
            Required to publish. Record the purchase first as a Shop expense
            (Orders → Expenses, or Financials → Accountant's Control → Update
            Overhead). It counts in Shop Cost in full the day it is bought; here
            it works out the unit cost and profitability.
          </p>
        </div>
      )}

      {/* Physical: sizes / colours / stock */}
      {itemType && isPhysical && (
        <div>
          <label className={label}>Inventory</label>
          <Select
            value={stockKind}
            onValueChange={(v) => {
              const kind = v as "CLOTHING" | "GENERAL";
              setStockKind(kind);
              // Merchandise is one count: the rows fold into the first, with
              // their stock added together.
              if (kind === "GENERAL") {
                setVariants((rows) => [
                  {
                    ...rows[0],
                    size: "",
                    color: "",
                    sizeOther: false,
                    colorOther: false,
                    inventory: String(
                      rows.reduce((s, r) => s + (Number(r.inventory) || 0), 0),
                    ),
                  },
                ]);
              }
            }}
          >
            <SelectTrigger className="border-gray-300 w-full mb-3">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="bg-white">
              <SelectItem value="CLOTHING" className="cursor-pointer">
                Clothing
              </SelectItem>
              <SelectItem value="GENERAL" className="cursor-pointer">
                Merchandise
              </SelectItem>
            </SelectContent>
          </Select>
          {stockKind === "GENERAL" ? (
            <div className="space-y-2">
              <label
                className="block text-[11px] font-medium text-gray-500"
                htmlFor="stock-quantity"
              >
                Quantity in stock
              </label>
              <Input
                id="stock-quantity"
                inputMode="numeric"
                value={variants[0]?.inventory ?? "0"}
                onChange={(e) => {
                  updateRow(0, {
                    inventory: e.target.value.replace(/\D/g, ""),
                  });
                  setCostDirty(true);
                }}
                className="border-gray-300 h-9 w-40"
              />
              <p className="text-[11px] text-gray-500">Shipping is free.</p>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="grid grid-cols-[1fr_1fr_90px_28px] gap-2 text-[11px] font-medium text-gray-500 px-0.5">
                <span>Size (optional)</span>
                <span>Color (optional)</span>
                <span>In stock</span>
                <span />
              </div>
              {variants.map((v, i) => (
                <div
                  key={v.key}
                  className="grid grid-cols-[1fr_1fr_90px_28px] gap-2 items-start"
                >
                  <ChoiceCell
                    options={SIZE_OPTIONS}
                    value={v.size}
                    other={v.sizeOther}
                    noneLabel="None"
                    otherPlaceholder="Type the size"
                    onChange={(value, other) =>
                      updateRow(i, { size: value, sizeOther: other })
                    }
                  />
                  <ChoiceCell
                    options={COLOR_OPTIONS}
                    value={v.color}
                    other={v.colorOther}
                    noneLabel="None"
                    otherPlaceholder="Type the color"
                    onChange={(value, other) =>
                      updateRow(i, { color: value, colorOther: other })
                    }
                  />
                  <Input
                    inputMode="numeric"
                    value={v.inventory}
                    onChange={(e) => {
                      updateRow(i, {
                        inventory: e.target.value.replace(/\D/g, ""),
                      });
                      setCostDirty(true);
                    }}
                    className="border-gray-300 h-9"
                  />
                  <button
                    type="button"
                    disabled={variants.length === 1}
                    onClick={() => {
                      setVariants((rows) => rows.filter((_, j) => j !== i));
                      setCostDirty(true);
                    }}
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
              <p className="text-xs font-medium text-gray-700">
                Total in stock:{" "}
                <span className="tabular-nums">{totalStock}</span>
              </p>
              <p className="text-[11px] text-gray-500">
                Add a row for each size and color you stock, e.g. 25 medium
                black and 25 large white. Shipping is free.
              </p>
            </div>
          )}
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
                onRemove={() =>
                  setNewFiles((prev) => prev.filter((_, j) => j !== i))
                }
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
              <p className="text-xs text-gray-500">
                Uploading file… {fileProgress}%
              </p>
            )}
            <p className="text-[11px] text-gray-500">
              Stored privately. Buyers get a download link after payment; nobody
              else can open these files.
            </p>
          </div>
        </div>
      )}

      {/* Plans: the agreement the buyer accepts. Plans only. */}
      {isPlan && (
        <div className="rounded-lg border border-gray-200 bg-white/60 p-3 space-y-2">
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <Checkbox checked disabled />
            Buyer must accept the single-construction-use license before
            purchase
            <span className="text-xs text-gray-500">(always, for plans)</span>
          </label>
          <Textarea
            placeholder={planLicense ? "" : "Loading the agreement…"}
            value={licenseText}
            onChange={(e) => setLicenseText(e.target.value)}
            className="border-gray-300 min-h-64 text-xs leading-5"
          />
          <p className="text-[11px] text-gray-500">
            Edit it for this plan before publishing if you need to. To use your
            edited agreement for every new plan from now on, save it as the
            default.
          </p>
          <div className="flex flex-wrap items-center justify-end gap-2">
            {planLicense?.isCustom && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setLicenseText(planLicense.standardText)}
                className="text-xs text-gray-600 cursor-pointer"
              >
                Restore the standard agreement
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={savingLicense || !licenseText.trim()}
              onClick={saveLicenseAsDefault}
              className="text-xs border-gray-300 bg-white cursor-pointer"
            >
              {savingLicense ? "Saving…" : "Save as default agreement"}
            </Button>
          </div>
        </div>
      )}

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
        <p className="text-xs text-gray-500 mt-1">
          Click or drag and drop images here
        </p>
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
              onRemove={() =>
                setNewImages((prev) => prev.filter((_, j) => j !== i))
              }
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
            <Select
              value={status}
              onValueChange={(v) => setStatus(v as ProductStatus)}
            >
              <SelectTrigger className="border-gray-300 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-white">
                <SelectItem value="DRAFT" className="cursor-pointer">
                  Draft
                </SelectItem>
                <SelectItem value="ACTIVE" className="cursor-pointer">
                  Active (on sale)
                </SelectItem>
                <SelectItem value="INACTIVE" className="cursor-pointer">
                  Inactive (hidden)
                </SelectItem>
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

/** A size or colour: picked from the list, none, or typed under "Other". */
function ChoiceCell({
  options,
  value,
  other,
  noneLabel,
  otherPlaceholder,
  onChange,
}: {
  options: string[];
  value: string;
  other: boolean;
  noneLabel: string;
  otherPlaceholder: string;
  onChange: (value: string, other: boolean) => void;
}) {
  const selected = other ? OTHER : value || NONE;
  return (
    <div className="space-y-1.5 min-w-0">
      <Select
        value={selected}
        onValueChange={(v) => {
          if (v === OTHER) onChange("", true);
          else onChange(v === NONE ? "" : v, false);
        }}
      >
        <SelectTrigger className="border-gray-300 w-full h-9">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="bg-white">
          <SelectItem value={NONE} className="cursor-pointer text-gray-500">
            {noneLabel}
          </SelectItem>
          {options.map((o) => (
            <SelectItem key={o} value={o} className="cursor-pointer">
              {o}
            </SelectItem>
          ))}
          <SelectItem value={OTHER} className="cursor-pointer">
            Other
          </SelectItem>
        </SelectContent>
      </Select>
      {other && (
        <Input
          autoFocus
          placeholder={otherPlaceholder}
          value={value}
          onChange={(e) => onChange(e.target.value, true)}
          className="border-gray-300 h-9"
        />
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
      <span className="text-xs text-gray-500 shrink-0">
        {formatBytes(size)}
      </span>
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
