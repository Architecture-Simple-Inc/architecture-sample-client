import { useEffect, useMemo, useRef, useState } from "react";
import { HERO_BAND } from "@/components/homeComponent/HeroFeatureItem";
import { useConfirm } from "@/components/ui/useConfirm";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowLeft, ImagePlus, Loader2, Star } from "lucide-react";
import {
  useArchivePromotionMutation,
  useCreatePromotionMutation,
  useDeletePromotionMutation,
  useDuplicatePromotionMutation,
  useGetBusinessTimezoneQuery,
  useGetPromotionDefaultsQuery,
  useGetPromotionQuery,
  usePublishPromotionMutation,
  useRemovePromotionImageMutation,
  useSetFeaturedPromotionMutation,
  useSetPromotionImageCropMutation,
  useSetReviewCompleteMutation,
  useUnarchivePromotionMutation,
  useUnpublishPromotionMutation,
  useUpdateBusinessTimezoneMutation,
  useUpdatePromotionMutation,
  useUploadPromotionImageMutation,
} from "@/redux/api/promotionApi";
import { useGetAdminProductsQuery } from "@/redux/api/catalogApi";
import { useDashboardAccess } from "@/hooks/useDashboardAccess";
import ImageCropEditor from "@/components/Common/ImageCropEditor";
import PromotionCard from "@/components/promotions/PromotionCard";
import PromotionSubmissionsTable from "@/components/promotions/PromotionSubmissionsTable";
import PromotionOrdersTable from "@/components/promotions/PromotionOrdersTable";
import { PROMOTION_CROP_SIDES } from "@/components/promotions/promotionCrop";
import {
  statusClass,
  statusLabel,
  TYPE_LABEL,
} from "@/components/promotions/promotionLabels";
import type {
  Promotion,
  PromotionInput,
  PromotionLimitType,
  PromotionOffer,
  PromotionPricingType,
  PromotionType,
  PublicPromotion,
} from "@/types/promotion";
import { toAssetCrop } from "@/utils/projectImage";
import {
  formatInZone,
  isoToZonedInput,
  zonedInputToIso,
} from "@/utils/zonedTime";
import { errorMessage } from "@/lib/errorMessage";

const WRITERS = ["SUPER_ADMIN", "ADMIN"];
const DESCRIPTION_MAX = 280;
const CODE_PATTERN = /^[A-Z0-9][A-Z0-9-]{1,23}$/;

const TIME_ZONES = [
  "America/Los_Angeles",
  "America/Denver",
  "America/Phoenix",
  "America/Chicago",
  "America/New_York",
  "America/Anchorage",
  "Pacific/Honolulu",
  "UTC",
];

interface FormState {
  type: PromotionType;
  code: string;
  name: string;
  title: string;
  description: string;
  ctaLabel: string;
  pricingType: PromotionPricingType;
  pricingValue: string;
  /** The offer in words; empty to word it from the pricing. */
  summaryText: string;
  allowCodeStacking: boolean;
  limitType: PromotionLimitType;
  quantityLimit: string;
  startsAt: string;
  endsAt: string;
  termsText: string;
  /** Shown on the View Details card, above the terms. */
  detailsText: string;
  productId: string;
}

const fromPromotion = (p: Promotion, tz: string): FormState => ({
  type: p.type,
  code: p.code,
  name: p.name,
  title: p.title,
  description: p.description,
  ctaLabel: p.ctaLabel,
  pricingType: p.pricingType,
  pricingValue: p.pricingValue ? String(p.pricingValue) : "",
  summaryText: p.summaryText ?? "",
  allowCodeStacking: p.allowCodeStacking,
  limitType: p.limitType,
  quantityLimit: p.quantityLimit ? String(p.quantityLimit) : "",
  startsAt: isoToZonedInput(p.startsAt, tz),
  endsAt: isoToZonedInput(p.endsAt, tz),
  termsText: p.termsText,
  detailsText: p.detailsText ?? "",
  productId: p.product?.id ?? "",
});

const usd = (n: number) =>
  `$${n.toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;

/**
 * The offer in a few words, as the server words it. The price is always in
 * it; `subject` ("Design Services") names what it applies to:
 * "Design Services for $5,000", "15% off Design Services".
 */
function offerSummary(
  type: PromotionType,
  pricingType: PromotionPricingType,
  value: number,
  subject: string,
): string {
  const own = subject.trim();
  const fallback = type === "ARCHITECTURAL" ? "architectural services" : "";
  if (pricingType === "FIXED_PRICE") {
    if (own) return `${own} for ${usd(value)}`;
    return type === "ARCHITECTURAL"
      ? `Architectural Services for ${usd(value)}`
      : `Now ${usd(value)}`;
  }
  const amount = pricingType === "PERCENT_OFF" ? `${value}%` : usd(value);
  return `${amount} off ${own || fallback}`.trim();
}

/** Mirrors the server's pricing, so the preview matches what will publish. */
function computeOffer(
  type: PromotionType,
  pricingType: PromotionPricingType,
  value: number,
  regular: number | null,
  custom: string,
): PromotionOffer {
  const summary = offerSummary(type, pricingType, value, custom);

  let promotionalPrice: number | null = null;
  if (regular !== null) {
    const cents = Math.round(regular * 100);
    let price =
      pricingType === "FIXED_PRICE"
        ? Math.round(value * 100)
        : pricingType === "PERCENT_OFF"
          ? cents - Math.round((cents * value) / 100)
          : cents - Math.round(value * 100);
    price = Math.max(0, Math.min(price, cents));
    promotionalPrice = price / 100;
  }
  return {
    pricingType,
    pricingValue: value,
    summary,
    regularPrice: regular,
    promotionalPrice,
  };
}

const field =
  "w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-black disabled:bg-gray-50 disabled:text-gray-500";
const label = "text-xs font-medium text-gray-700";
const hint = "text-[11px] text-gray-500";

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="border border-gray-200 rounded-xl bg-white p-5 space-y-4">
      <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
      {children}
    </section>
  );
}

export default function PromotionEditor() {
  const { confirm, dialog: confirmDialog } = useConfirm();
  const { id } = useParams();
  const isNew = !id || id === "new";
  const navigate = useNavigate();
  const { user } = useDashboardAccess();
  const canWrite = WRITERS.includes(user?.role || "");

  const { data: promotion, isLoading } = useGetPromotionQuery(id!, {
    skip: isNew,
  });
  const { data: defaults } = useGetPromotionDefaultsQuery();
  const { data: timeZone = "America/Los_Angeles" } =
    useGetBusinessTimezoneQuery();
  const { data: productsData } = useGetAdminProductsQuery({ status: "ACTIVE" });
  const products = productsData?.data ?? [];

  const [create, { isLoading: isCreating }] = useCreatePromotionMutation();
  const [update, { isLoading: isSaving }] = useUpdatePromotionMutation();
  const [publish, { isLoading: isPublishing }] = usePublishPromotionMutation();
  const [unpublish] = useUnpublishPromotionMutation();
  const [archive] = useArchivePromotionMutation();
  const [unarchive] = useUnarchivePromotionMutation();
  const [duplicate] = useDuplicatePromotionMutation();
  const [remove] = useDeletePromotionMutation();
  const [setFeatured] = useSetFeaturedPromotionMutation();
  const [setReviewComplete] = useSetReviewCompleteMutation();
  const [uploadImage, { isLoading: isUploading }] =
    useUploadPromotionImageMutation();
  const [setCrop, { isLoading: isSavingCrop }] =
    useSetPromotionImageCropMutation();
  const [removeImage] = useRemovePromotionImageMutation();
  const [updateTimezone] = useUpdateBusinessTimezoneMutation();

  const [form, setForm] = useState<FormState | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const [previewLayout, setPreviewLayout] = useState<"desktop" | "mobile">(
    "desktop",
  );
  const fileRef = useRef<HTMLInputElement | null>(null);

  // Load the record into the form, and again whenever the server returns a
  // newer version (after a save or an action).
  useEffect(() => {
    if (promotion) setForm(fromPromotion(promotion, timeZone));
  }, [promotion, timeZone]);

  // A new promotion starts as an architectural special with the standard terms.
  useEffect(() => {
    if (isNew && !form && defaults) {
      setForm({
        type: "ARCHITECTURAL",
        code: "",
        name: "",
        title: "",
        description: "",
        ctaLabel: defaults.ctaLabel.ARCHITECTURAL,
        pricingType: "PERCENT_OFF",
        pricingValue: "",
        summaryText: "",
        allowCodeStacking: false,
        limitType: "QUANTITY",
        quantityLimit: "",
        startsAt: "",
        endsAt: "",
        termsText: defaults.terms.ARCHITECTURAL,
        detailsText: "",
        productId: "",
      });
    }
  }, [isNew, form, defaults]);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => (f ? { ...f, [key]: value } : f));

  /** Only what changed — finished or locked promotions reject untouched fields too. */
  const changes = useMemo((): PromotionInput => {
    if (!form) return {};
    const base = promotion ? fromPromotion(promotion, timeZone) : null;
    const out: PromotionInput = {};
    const differs = (k: keyof FormState) => !base || form[k] !== base[k];
    const toIso = (v: string) => (v ? zonedInputToIso(v, timeZone) : null);

    if (isNew) out.type = form.type;
    if (differs("code")) out.code = form.code.trim().toUpperCase();
    if (differs("name")) out.name = form.name;
    if (differs("title")) out.title = form.title;
    if (differs("description")) out.description = form.description;
    if (differs("ctaLabel")) out.ctaLabel = form.ctaLabel;
    if (differs("pricingType")) out.pricingType = form.pricingType;
    if (differs("pricingValue") && form.pricingValue !== "")
      out.pricingValue = Number(form.pricingValue);
    if (differs("summaryText")) out.summaryText = form.summaryText;
    if (differs("allowCodeStacking"))
      out.allowCodeStacking = form.allowCodeStacking;
    if (differs("limitType")) out.limitType = form.limitType;
    if (differs("quantityLimit"))
      out.quantityLimit = form.quantityLimit
        ? Number(form.quantityLimit)
        : null;
    if (differs("startsAt")) out.startsAt = toIso(form.startsAt);
    if (differs("endsAt")) out.endsAt = toIso(form.endsAt);
    if (differs("termsText")) out.termsText = form.termsText;
    if (differs("detailsText")) out.detailsText = form.detailsText;
    if (differs("productId") && form.type === "SHOP")
      out.productId = form.productId || null;
    return out;
  }, [form, promotion, timeZone, isNew]);

  const dirty = Object.keys(changes).some((k) => k !== "type");

  const selectedProduct =
    products.find((p) => p.id === form?.productId) ??
    (promotion?.product && promotion.product.id === form?.productId
      ? promotion.product
      : null);

  const previewPromotion = useMemo((): PublicPromotion | null => {
    if (!form) return null;
    const regular =
      form.type === "SHOP" && selectedProduct
        ? Number(selectedProduct.price)
        : null;
    return {
      code: form.code || "CODE",
      type: form.type,
      title: form.title || "Promotion title",
      description: form.description || "A short description of the offer.",
      ctaLabel: form.ctaLabel || "Learn more",
      ctaUrl: "#",
      detailsUrl: "#",
      image: promotion?.image ?? null,
      offer: computeOffer(
        form.type,
        form.pricingType,
        Number(form.pricingValue) || 0,
        regular,
        form.summaryText,
      ),
      product:
        form.type === "SHOP" && selectedProduct
          ? {
              slug: selectedProduct.slug,
              title: selectedProduct.title,
              imageUrl:
                "images" in selectedProduct
                  ? ((selectedProduct as { images?: { url: string }[] })
                      .images?.[0]?.url ?? null)
                  : (selectedProduct.imageUrl ?? null),
            }
          : null,
    };
  }, [form, promotion, selectedProduct]);

  if ((!isNew && isLoading) || !form) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
      </div>
    );
  }

  // ── What may still change ───────────────────────────────────
  const published = !!promotion?.publishedAt;
  const status = promotion?.status ?? "DRAFT";
  const live = status === "SCHEDULED" || status === "ACTIVE";
  const finished = status === "CLOSED" || status === "EXPIRED";
  const hasActivity = !!promotion?.hasActivity;
  const readOnly = !canWrite;
  const lockIdentity = readOnly || published;
  const lockOffer = readOnly || finished;
  const lockPricing = lockOffer || hasActivity;
  const isShop = form.type === "SHOP";
  const startsInFuture =
    !!form.startsAt &&
    (zonedInputToIso(form.startsAt, timeZone) ?? "") > new Date().toISOString();

  const fail = (err: unknown, fallback: string) =>
    toast.error(errorMessage(err, fallback));

  const handleTypeChange = (type: PromotionType) => {
    if (!defaults) return;
    setForm((f) =>
      f
        ? {
            ...f,
            type,
            ctaLabel: defaults.ctaLabel[type],
            termsText: defaults.terms[type],
            allowCodeStacking: false,
            productId: "",
          }
        : f,
    );
  };

  const save = async (): Promise<Promotion | null> => {
    if (changes.code !== undefined && !CODE_PATTERN.test(changes.code)) {
      toast.error(
        "Code must be 2–24 characters: capital letters, numbers and hyphens.",
      );
      return null;
    }
    try {
      if (isNew) {
        if (!form.name.trim() || !form.code.trim()) {
          toast.error("Give the promotion a name and a code.");
          return null;
        }
        const created = await create(changes).unwrap();
        toast.success("Draft saved.");
        navigate(`/dashboard/media/promotions/${created.id}`, {
          replace: true,
        });
        return created;
      }
      if (!dirty) return promotion!;
      const saved = await update({ id: promotion!.id, body: changes }).unwrap();
      toast.success("Changes saved.");
      return saved;
    } catch (err) {
      fail(err, "Could not save the promotion.");
      return null;
    }
  };

  const handlePublish = async () => {
    const verb = startsInFuture ? "Schedule" : "Publish";
    if (
      !(await confirm({
        title: `${verb} "${form.name}"?`,
        description: `${
          startsInFuture
            ? `It will start ${formatInZone(zonedInputToIso(form.startsAt, timeZone), timeZone)}.`
            : "It goes live now."
        } Feature it on the homepage separately when you're ready.`,
        confirmLabel: verb,
      }))
    )
      return;
    const saved = await save();
    if (!saved || isNew) return;
    try {
      await publish(promotion!.id).unwrap();
      toast.success(
        startsInFuture ? "Promotion scheduled." : "Promotion is live.",
      );
    } catch (err) {
      fail(err, "Could not publish.");
    }
  };

  /**
   * Delete from the dashboard. A draft goes for good; a published promotion
   * is ended (if running), taken off the homepage and hidden, while the
   * projects, proposals and orders that used it keep their record.
   */
  const handleDelete = async () => {
    if (!promotion) return;
    const isDraft = !promotion.publishedAt;
    if (
      !(await confirm({
        title: isDraft ? "Delete this draft?" : `Delete "${promotion.name}"?`,
        description: isDraft
          ? "The draft is removed for good."
          : [
              live &&
                (isShop
                  ? "It ends now and the regular price returns immediately."
                  : "It ends now: new submissions stop, and submitted projects stay in review."),
              "Projects, proposals and orders that used it keep their record of it.",
            ]
              .filter(Boolean)
              .join(" "),
        confirmLabel: "Delete promotion",
        destructive: true,
      }))
    )
      return;
    try {
      await remove(promotion.id).unwrap();
      toast.success(isDraft ? "Draft deleted." : "Promotion deleted.");
      navigate("/dashboard/media/promotions");
    } catch (err) {
      fail(err, "Could not delete.");
    }
  };

  const act = async (fn: () => Promise<unknown>, done: string) => {
    try {
      await fn();
      toast.success(done);
    } catch (err) {
      fail(err, "Something went wrong.");
    }
  };

  const handleImage = async (file: File | undefined) => {
    if (!file || !promotion) return;
    await act(
      () => uploadImage({ id: promotion.id, file }).unwrap(),
      "Image uploaded. Adjust the desktop and mobile crops if needed.",
    );
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-10 py-4 space-y-5">
      {confirmDialog}
      <div className="space-y-2">
        <Link
          to="/dashboard/media/promotions"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 hover:text-black"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Promotions
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold text-gray-900">
            {isNew ? "New promotion" : promotion!.name}
          </h1>
          {promotion && (
            <span
              className={`text-xs px-2 py-0.5 rounded-full ${statusClass(promotion)}`}
            >
              {statusLabel(promotion)}
            </span>
          )}
          {promotion?.featured && (
            <span className="inline-flex items-center gap-1 text-xs text-amber-700">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" /> On
              the homepage
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-5 items-start">
        {/* ─────────────── Form ─────────────── */}
        <div className="space-y-5 min-w-0">
          <Section title="Promotion">
            <div className="grid sm:grid-cols-2 gap-3">
              {(["ARCHITECTURAL", "SHOP"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  disabled={lockIdentity || !isNew}
                  onClick={() => handleTypeChange(t)}
                  className={`text-left border rounded-lg p-3 text-sm disabled:cursor-not-allowed ${
                    form.type === t
                      ? "border-black ring-1 ring-black"
                      : "border-gray-200 hover:border-gray-400"
                  } ${!isNew && form.type !== t ? "opacity-40" : ""}`}
                >
                  <span className="font-medium">{TYPE_LABEL[t]}</span>
                  <span className="block text-[11px] text-gray-500 mt-0.5">
                    {t === "ARCHITECTURAL"
                      ? "Links to the New Project form"
                      : "Reprices one Shop product"}
                  </span>
                </button>
              ))}
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className={label} htmlFor="promo-name">
                  Internal name
                </label>
                <input
                  id="promo-name"
                  className={field}
                  value={form.name}
                  disabled={readOnly}
                  onChange={(e) => set("name", e.target.value)}
                  placeholder="Founding 20"
                />
              </div>
              <div className="space-y-1">
                <label className={label} htmlFor="promo-code">
                  Code
                </label>
                <input
                  id="promo-code"
                  className={`${field} uppercase`}
                  value={form.code}
                  disabled={lockIdentity}
                  onChange={(e) =>
                    set("code", e.target.value.toUpperCase().replace(/\s/g, ""))
                  }
                  placeholder="FOUNDING20"
                />
                <p className={hint}>
                  Used in links and project identifiers (e.g.{" "}
                  {form.code || "FOUNDING20"}
                  -001). Fixed once published.
                </p>
              </div>
            </div>
          </Section>

          <Section title="Homepage content">
            <div className="space-y-1">
              <label className={label} htmlFor="promo-title">
                Title
              </label>
              <input
                id="promo-title"
                className={field}
                value={form.title}
                disabled={readOnly}
                maxLength={120}
                onChange={(e) => set("title", e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className={label} htmlFor="promo-desc">
                Short description
              </label>
              <textarea
                id="promo-desc"
                className={`${field} min-h-[70px]`}
                value={form.description}
                disabled={readOnly}
                maxLength={DESCRIPTION_MAX}
                onChange={(e) => set("description", e.target.value)}
              />
              <p className={hint}>
                {form.description.length}/{DESCRIPTION_MAX}. Keep it brief —
                detailed rules go in the terms below.
              </p>
            </div>
            <div className="space-y-1 max-w-xs">
              <label className={label} htmlFor="promo-cta">
                Button label
              </label>
              <input
                id="promo-cta"
                className={field}
                value={form.ctaLabel}
                disabled={readOnly}
                maxLength={40}
                onChange={(e) => set("ctaLabel", e.target.value)}
              />
              <p className={hint}>
                {isShop
                  ? "Opens the product's Shop page."
                  : "Opens the New Project form with this promotion applied."}
              </p>
            </div>

            {/* Special promotions show no photo on the homepage; only Shop
                promotions take an image. */}
            {isShop && (
            <div className="space-y-2">
              <span className={label}>Image (optional)</span>
              {isNew ? (
                <p className={hint}>Save the draft first, then add an image.</p>
              ) : promotion?.image ? (
                <div className="flex flex-wrap items-center gap-3">
                  <img
                    src={promotion.image.url}
                    alt=""
                    className="h-20 w-32 object-cover border border-gray-200 rounded"
                  />
                  {canWrite && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setCropOpen(true)}
                        className="text-xs border border-gray-300 rounded-md px-3 py-1.5 hover:bg-gray-50 cursor-pointer"
                      >
                        Adjust desktop / mobile crops
                      </button>
                      <button
                        type="button"
                        onClick={() => fileRef.current?.click()}
                        className="text-xs border border-gray-300 rounded-md px-3 py-1.5 hover:bg-gray-50 cursor-pointer"
                      >
                        Replace
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          act(
                            () => removeImage(promotion.id).unwrap(),
                            "Image removed.",
                          )
                        }
                        className="text-xs text-red-600 px-2 py-1.5 hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              ) : canWrite ? (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={isUploading}
                  className="inline-flex items-center gap-2 text-xs border border-dashed border-gray-300 rounded-md px-4 py-3 hover:bg-gray-50 cursor-pointer"
                >
                  {isUploading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ImagePlus className="w-4 h-4" />
                  )}
                  Upload image
                </button>
              ) : (
                <p className={hint}>No image.</p>
              )}
              {isShop && !promotion?.image && (
                <p className={hint}>
                  Without one, the product's photo is used.
                </p>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  handleImage(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </div>
            )}
          </Section>

          {isShop && (
            <Section title="Shop product">
              <select
                className={field}
                value={form.productId}
                disabled={lockIdentity}
                onChange={(e) => set("productId", e.target.value)}
              >
                <option value="">Choose a product…</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} — USD {Number(p.price).toFixed(2)}
                  </option>
                ))}
                {promotion?.product &&
                  !products.some((p) => p.id === promotion.product!.id) && (
                    <option value={promotion.product.id}>
                      {promotion.product.title}
                      {promotion.product.removed
                        ? " (removed)"
                        : " (not active)"}
                    </option>
                  )}
              </select>
              <p className={hint}>
                Only active products are listed. Removing the promotion from the
                homepage does not stop the discount — end the promotion to do
                that.
              </p>
            </Section>
          )}

          <Section title="Pricing">
            {hasActivity && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-md p-2">
                Pricing is locked: projects have been accepted or units sold at
                this price.
              </p>
            )}
            <div className="grid sm:grid-cols-3 gap-2">
              {(
                [
                  ["FIXED_PRICE", "Fixed promotional price"],
                  ["PERCENT_OFF", "Percentage discount"],
                  ["AMOUNT_OFF", "Fixed-dollar discount"],
                ] as const
              ).map(([value, text]) => (
                <label
                  key={value}
                  className={`flex items-center gap-2 border rounded-md px-3 py-2 text-sm ${
                    form.pricingType === value
                      ? "border-black"
                      : "border-gray-200"
                  } ${lockPricing ? "opacity-60" : "cursor-pointer"}`}
                >
                  <input
                    type="radio"
                    name="pricingType"
                    checked={form.pricingType === value}
                    disabled={lockPricing}
                    onChange={() => set("pricingType", value)}
                  />
                  {text}
                </label>
              ))}
            </div>
            <div className="flex items-end gap-3">
              <div className="space-y-1 w-40">
                <label className={label} htmlFor="promo-value">
                  {form.pricingType === "PERCENT_OFF"
                    ? "Percent off"
                    : form.pricingType === "FIXED_PRICE"
                      ? "Price (USD)"
                      : "Amount off (USD)"}
                </label>
                <input
                  id="promo-value"
                  type="number"
                  min={0}
                  max={form.pricingType === "PERCENT_OFF" ? 100 : undefined}
                  step="0.01"
                  className={field}
                  value={form.pricingValue}
                  disabled={lockPricing}
                  onChange={(e) => set("pricingValue", e.target.value)}
                />
              </div>
              {/* The offer as the homepage words it. Left empty, it follows
                  the pricing (the placeholder); typing replaces that wording. */}
              <div className="space-y-1 min-w-0 flex-1">
                <label className={label} htmlFor="promo-summary">
                  Offer text
                </label>
                <div className="flex items-center gap-2">
                  {form.pricingType !== "FIXED_PRICE" && (
                    <span className="text-sm text-gray-700 whitespace-nowrap">
                      {form.pricingType === "PERCENT_OFF"
                        ? `${Number(form.pricingValue) || 0}%`
                        : usd(Number(form.pricingValue) || 0)}{" "}
                      off
                    </span>
                  )}
                  <input
                    id="promo-summary"
                    type="text"
                    maxLength={60}
                    className={field}
                    value={form.summaryText}
                    placeholder={isShop ? "e.g. Design Plans" : "Architectural Services"}
                    onChange={(e) => set("summaryText", e.target.value)}
                  />
                  {form.pricingType === "FIXED_PRICE" && (
                    <span className="text-sm text-gray-700 whitespace-nowrap">
                      for {usd(Number(form.pricingValue) || 0)}
                    </span>
                  )}
                </div>
              </div>
              {isShop &&
                previewPromotion &&
                previewPromotion.offer.regularPrice !== null &&
                previewPromotion.offer.promotionalPrice !== null && (
                  <p className="text-sm text-gray-700 pb-2 whitespace-nowrap">
                    {`${usd(previewPromotion.offer.regularPrice)} → ${usd(previewPromotion.offer.promotionalPrice)}`}
                  </p>
                )}
            </div>
            <p className={hint}>
              Offer text: what the offer is for, e.g. “Design Services”. The
              price is added for you. Leave it empty for the standard wording.
            </p>
            <p className={hint}>
              {isShop
                ? "Applied to the product price at checkout. Never below $0."
                : "Applied by the architect to the final architectural services fee in the contract — never to construction, permit, consultant or third-party costs."}
            </p>
            {isShop && (
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={form.allowCodeStacking}
                  disabled={lockOffer}
                  onChange={(e) => set("allowCodeStacking", e.target.checked)}
                />
                <span>
                  Allow discount codes on top of this promotion
                  <span className={`block ${hint}`}>
                    Off by default: while this promotion applies, discount codes
                    can't be used on this product.
                  </span>
                </span>
              </label>
            )}
          </Section>

          <Section title="Limit">
            <div className="grid sm:grid-cols-2 gap-2">
              {(
                [
                  [
                    "QUANTITY",
                    isShop
                      ? "Quantity of units"
                      : "Number of accepted projects",
                  ],
                  ["DATE_RANGE", "Date range"],
                ] as const
              ).map(([value, text]) => (
                <label
                  key={value}
                  className={`flex items-center gap-2 border rounded-md px-3 py-2 text-sm ${
                    form.limitType === value
                      ? "border-black"
                      : "border-gray-200"
                  } ${lockPricing ? "opacity-60" : "cursor-pointer"}`}
                >
                  <input
                    type="radio"
                    name="limitType"
                    checked={form.limitType === value}
                    disabled={lockPricing}
                    onChange={() =>
                      setForm((f) =>
                        f
                          ? {
                              ...f,
                              limitType: value,
                              // One limit or the other, never both.
                              quantityLimit:
                                value === "QUANTITY" ? f.quantityLimit : "",
                              endsAt: value === "DATE_RANGE" ? f.endsAt : "",
                            }
                          : f,
                      )
                    }
                  />
                  {text}
                </label>
              ))}
            </div>

            {form.limitType === "QUANTITY" && (
              <div className="space-y-1 w-48">
                <label className={label} htmlFor="promo-qty">
                  {isShop ? "Promotional units" : "Accepted Projects"}
                </label>
                <input
                  id="promo-qty"
                  type="number"
                  min={1}
                  step={1}
                  className={field}
                  value={form.quantityLimit}
                  disabled={lockOffer}
                  onChange={(e) => set("quantityLimit", e.target.value)}
                />
              </div>
            )}
            <p className={hint}>
              {form.limitType === "QUANTITY"
                ? isShop
                  ? "A firm limit: the discount ends when this many units have been bought."
                  : "New submissions close when this many projects are accepted. Projects already submitted stay reviewable and can still be accepted."
                : "Starts and ends automatically. Submissions received before the end stay reviewable."}
            </p>

            <div className="grid sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className={label} htmlFor="promo-start">
                  {form.limitType === "DATE_RANGE"
                    ? "Starts"
                    : "Publish at (optional)"}
                </label>
                <input
                  id="promo-start"
                  type="datetime-local"
                  className={field}
                  value={form.startsAt}
                  disabled={lockOffer || status === "ACTIVE"}
                  onChange={(e) => set("startsAt", e.target.value)}
                />
              </div>
              {form.limitType === "DATE_RANGE" && (
                <div className="space-y-1">
                  <label className={label} htmlFor="promo-end">
                    Ends
                  </label>
                  <input
                    id="promo-end"
                    type="datetime-local"
                    className={field}
                    value={form.endsAt}
                    disabled={lockOffer}
                    onChange={(e) => set("endsAt", e.target.value)}
                  />
                </div>
              )}
            </div>
            <TimeZoneNote
              timeZone={timeZone}
              canChange={canWrite}
              onChange={(tz) =>
                act(() => updateTimezone(tz).unwrap(), "Time zone updated.")
              }
            />
          </Section>

          {promotion && promotion.type === "ARCHITECTURAL" && published && (
            <Section title="Submissions">
              <PromotionSubmissionsTable promotionId={promotion.id} />
            </Section>
          )}

          {promotion && promotion.type === "SHOP" && published && (
            <Section title="Orders">
              <PromotionOrdersTable promotionId={promotion.id} />
            </Section>
          )}

          <Section title="Promotion details">
            <textarea
              className={`${field} min-h-[120px] leading-6`}
              value={form.detailsText}
              disabled={readOnly}
              maxLength={5000}
              placeholder="Describe the promotion: who it's for, what's included, how it works."
              onChange={(e) => set("detailsText", e.target.value)}
            />
            <p className={hint}>
              Not shown on the homepage. Appears on the “View Details” card,
              above the terms &amp; conditions.
            </p>
          </Section>

          <Section title="Terms & conditions">
            <textarea
              className={`${field} min-h-[220px] font-mono text-xs leading-5`}
              value={form.termsText}
              disabled={readOnly}
              onChange={(e) => set("termsText", e.target.value)}
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className={hint}>
                Shown behind “View Offer Details”
                {isShop
                  ? " and on the product page"
                  : " and on the New Project form"}
                . Each published version is kept, so applicants stay tied to the
                terms they saw.
                {promotion?.termsVersions?.length
                  ? ` ${promotion.termsVersions.length} version(s) so far.`
                  : ""}
              </p>
              {canWrite && defaults && (
                <button
                  type="button"
                  onClick={() => set("termsText", defaults.terms[form.type])}
                  className="text-xs underline text-gray-600 hover:text-black cursor-pointer"
                >
                  Reset to standard terms
                </button>
              )}
            </div>
          </Section>
        </div>

        {/* ─────────────── Side panel ─────────────── */}
        <div className="space-y-5 lg:sticky lg:top-4">
          {canWrite && (
            <section className="border border-gray-200 rounded-xl bg-white p-5 space-y-3">
              <button
                type="button"
                onClick={save}
                disabled={(!dirty && !isNew) || isSaving || isCreating}
                className="w-full border border-gray-300 text-sm py-2 rounded-md hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {isSaving || isCreating
                  ? "Saving…"
                  : isNew || status === "DRAFT"
                    ? "Save draft"
                    : "Save changes"}
              </button>

              {status === "DRAFT" && !isNew && (
                <button
                  type="button"
                  onClick={handlePublish}
                  disabled={isPublishing}
                  className="w-full bg-black text-white text-sm py-2 rounded-md hover:bg-gray-800 disabled:opacity-50 cursor-pointer"
                >
                  {startsInFuture ? "Schedule" : "Publish now"}
                </button>
              )}

              {promotion && live && !promotion.archivedAt && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      act(
                        () =>
                          setFeatured(
                            promotion.featured ? null : promotion.id,
                          ).unwrap(),
                        promotion.featured
                          ? "Removed from the homepage."
                          : "Now featured on the homepage.",
                      )
                    }
                    className="w-full inline-flex items-center justify-center gap-1.5 border border-amber-300 bg-amber-50 text-amber-900 text-sm py-2 rounded-md hover:bg-amber-100 cursor-pointer"
                  >
                    <Star className="w-4 h-4" />
                    {promotion.featured
                      ? "Remove from homepage"
                      : "Feature on homepage"}
                  </button>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        act(
                          () => unpublish(promotion.id).unwrap(),
                          "Moved back to draft.",
                        )
                      }
                      className="border border-gray-300 text-xs py-2 rounded-md hover:bg-gray-50 cursor-pointer"
                    >
                      Unpublish
                    </button>
                    <button
                      type="button"
                      onClick={handleDelete}
                      className="border border-red-200 text-red-700 text-xs py-2 rounded-md hover:bg-red-50 cursor-pointer"
                    >
                      Delete promotion
                    </button>
                  </div>
                </>
              )}

              {promotion && finished && promotion.type === "ARCHITECTURAL" && (
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={promotion.reviewComplete}
                    onChange={(e) =>
                      act(
                        () =>
                          setReviewComplete({
                            id: promotion.id,
                            reviewComplete: e.target.checked,
                          }).unwrap(),
                        "Saved.",
                      )
                    }
                  />
                  <span>
                    Review complete
                    <span className={`block ${hint}`}>
                      Every submission received before closing has been decided.
                    </span>
                  </span>
                </label>
              )}

              {promotion && (
                <div className="flex flex-wrap gap-x-4 gap-y-1 pt-2 border-t border-gray-100 text-xs">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const copy = await duplicate(promotion.id).unwrap();
                        toast.success("Copied as a new draft.");
                        navigate(`/dashboard/media/promotions/${copy.id}`);
                      } catch (err) {
                        fail(err, "Could not duplicate.");
                      }
                    }}
                    className="underline text-gray-600 hover:text-black cursor-pointer"
                  >
                    Duplicate
                  </button>
                  {!live &&
                    (promotion.archivedAt ? (
                      <button
                        type="button"
                        onClick={() =>
                          act(
                            () => unarchive(promotion.id).unwrap(),
                            "Restored.",
                          )
                        }
                        className="underline text-gray-600 hover:text-black cursor-pointer"
                      >
                        Unarchive
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          act(() => archive(promotion.id).unwrap(), "Archived.")
                        }
                        className="underline text-gray-600 hover:text-black cursor-pointer"
                      >
                        Archive
                      </button>
                    ))}
                  {!live && (
                    <button
                      type="button"
                      onClick={handleDelete}
                      className="underline text-red-600 cursor-pointer"
                    >
                      {published ? "Delete promotion" : "Delete draft"}
                    </button>
                  )}
                </div>
              )}
            </section>
          )}

          {promotion && (
            <section className="border border-gray-200 rounded-xl bg-white p-5 space-y-1.5 text-sm">
              <h2 className="text-sm font-semibold text-gray-900 mb-2">
                Tracking
              </h2>
              <p>
                {promotion.type === "ARCHITECTURAL"
                  ? "Accepted Projects"
                  : "Units sold"}
                : <span className="font-medium">{promotion.progressCount}</span>
                {promotion.quantityLimit ? ` / ${promotion.quantityLimit}` : ""}
              </p>
              {promotion.publishedAt && (
                <p className="text-gray-600">
                  First published{" "}
                  {formatInZone(promotion.publishedAt, timeZone)}
                </p>
              )}
              {promotion.closedAt && (
                <p className="text-gray-600">
                  {promotion.status === "EXPIRED" ? "Expired" : "Closed"}{" "}
                  {formatInZone(promotion.closedAt, timeZone)}
                  {promotion.closedReason === "LIMIT_REACHED" &&
                    " (limit reached)"}
                </p>
              )}
              {live && (
                <a
                  href={`/offers/${promotion.code}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block text-xs underline text-gray-600 hover:text-black pt-1"
                >
                  Open the public offer page
                </a>
              )}
            </section>
          )}

          {previewPromotion && (
            <section className="border border-gray-200 rounded-xl bg-white p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-gray-900">Preview</h2>
                <div className="flex text-xs border border-gray-200 rounded-md overflow-hidden">
                  {(["desktop", "mobile"] as const).map((l) => (
                    <button
                      key={l}
                      type="button"
                      onClick={() => setPreviewLayout(l)}
                      className={`px-2.5 py-1 capitalize cursor-pointer ${
                        previewLayout === l
                          ? "bg-black text-white"
                          : "hover:bg-gray-50"
                      }`}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </div>
              {/* As on the homepage: the band over the top of a photo. */}
              <div className="rounded-md overflow-hidden bg-gray-500">
                <div className={`${HERO_BAND} p-4 pb-8`}>
                  <PromotionCard
                    promotion={previewPromotion}
                    layout={previewLayout}
                    interactive={false}
                  />
                </div>
              </div>
              <p className={hint}>
                As it sits in the band across the top of the homepage. Unsaved
                edits are included.
              </p>
            </section>
          )}
        </div>
      </div>

      {promotion?.image && cropOpen && (
        <ImageCropEditor
          open
          onClose={() => setCropOpen(false)}
          imageUrl={promotion.image.url}
          imageWidth={promotion.image.width}
          imageHeight={promotion.image.height}
          initialCrop={toAssetCrop(promotion.image.crop)}
          sides={PROMOTION_CROP_SIDES}
          isSaving={isSavingCrop}
          onSave={async (crop) => {
            try {
              await setCrop({ id: promotion.id, crop }).unwrap();
              toast.success("Crops saved.");
              setCropOpen(false);
            } catch (err) {
              fail(err, "Could not save the crops.");
            }
          }}
        />
      )}
    </div>
  );
}

function TimeZoneNote({
  timeZone,
  canChange,
  onChange,
}: {
  timeZone: string;
  canChange: boolean;
  onChange: (tz: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const zones = TIME_ZONES.includes(timeZone)
    ? TIME_ZONES
    : [timeZone, ...TIME_ZONES];
  if (editing) {
    return (
      <div className="flex items-center gap-2">
        <select
          className="border border-gray-300 rounded-md px-2 py-1 text-xs"
          defaultValue={timeZone}
          onChange={(e) => {
            onChange(e.target.value);
            setEditing(false);
          }}
        >
          {zones.map((z) => (
            <option key={z} value={z}>
              {z.replace(/_/g, " ")}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="text-xs text-gray-500 cursor-pointer"
        >
          Cancel
        </button>
      </div>
    );
  }
  return (
    <p className={hint}>
      Times are in the studio's time zone: {timeZone.replace(/_/g, " ")}.{" "}
      {canChange && (
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="underline hover:text-black cursor-pointer"
        >
          Change
        </button>
      )}
    </p>
  );
}
