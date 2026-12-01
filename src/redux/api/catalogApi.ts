import { baseApi } from "./baseApi";
import type {
  AdminProduct,
  PlanLicenseDefault,
  ProductInput,
  StockExpenseOption,
  ProductSort,
  ProductStatus,
  PublicProduct,
  ShopItemType,
  StudioVideo,
  StudioVideoCategory,
  StudioVideoInput,
  StudioVideoStatus,
  UploadSignature,
  VideoSort,
} from "@/types/catalog";

type Envelope<T> = { success: boolean; message?: string; data: T };

export interface ProductListArgs {
  search?: string;
  itemType?: ShopItemType;
  sort?: ProductSort;
  status?: ProductStatus;
  featured?: boolean;
}

export interface VideoListArgs {
  search?: string;
  category?: StudioVideoCategory;
  sort?: VideoSort;
  status?: StudioVideoStatus;
}

/** Drops empty values so the query string only carries real filters. */
const params = (args?: object) =>
  Object.fromEntries(
    Object.entries(args ?? {}).filter(
      ([, v]) => v !== undefined && v !== null && v !== "",
    ),
  );

export const catalogApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // ── Storefront ──────────────────────────────────────────────
    getShopProducts: builder.query<Envelope<PublicProduct[]>, ProductListArgs | void>({
      query: (args) => ({ url: "/catalog/products", params: params(args ?? {}) }),
      providesTags: [{ type: "Product", id: "PUBLIC" }],
    }),
    getShopProduct: builder.query<Envelope<PublicProduct>, string>({
      query: (slug) => `/catalog/products/${encodeURIComponent(slug)}`,
      providesTags: [{ type: "Product", id: "PUBLIC" }],
    }),
    getStudioVideos: builder.query<Envelope<StudioVideo[]>, VideoListArgs | void>({
      query: (args) => ({ url: "/catalog/studio-videos", params: params(args ?? {}) }),
      providesTags: [{ type: "StudioVideo", id: "PUBLIC" }],
    }),

    // ── Admin: products ─────────────────────────────────────────
    getAdminProducts: builder.query<Envelope<AdminProduct[]>, ProductListArgs | void>({
      query: (args) => ({ url: "/catalog/products/admin/all", params: params(args ?? {}) }),
      providesTags: [{ type: "Product", id: "ADMIN" }],
    }),
    createProduct: builder.mutation<Envelope<AdminProduct>, ProductInput>({
      query: (body) => ({ url: "/catalog/products", method: "POST", body }),
      invalidatesTags: ["Product"],
    }),
    updateProduct: builder.mutation<
      Envelope<AdminProduct>,
      { id: string; data: Partial<ProductInput> }
    >({
      query: ({ id, data }) => ({
        url: `/catalog/products/${id}`,
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: ["Product"],
    }),
    removeProduct: builder.mutation<Envelope<{ id: string }>, string>({
      query: (id) => ({ url: `/catalog/products/${id}`, method: "DELETE" }),
      invalidatesTags: ["Product"],
    }),
    /** The plan agreement new plans start from. */
    getPlanLicense: builder.query<Envelope<PlanLicenseDefault>, void>({
      query: () => "/catalog/products/admin/plan-license",
      providesTags: [{ type: "Product", id: "PLAN_LICENSE" }],
    }),
    /** Saves an edited agreement as the default for plans from now on. */
    savePlanLicense: builder.mutation<Envelope<PlanLicenseDefault>, string>({
      query: (text) => ({
        url: "/catalog/products/admin/plan-license",
        method: "PUT",
        body: { text },
      }),
      invalidatesTags: [{ type: "Product", id: "PLAN_LICENSE" }],
    }),
    /** Shop expenses a product's stock can be linked to. */
    getStockExpenses: builder.query<Envelope<StockExpenseOption[]>, void>({
      query: () => "/catalog/products/admin/stock-expenses",
      // Refreshed whenever a Shop expense is added or removed.
      providesTags: ["ShopOrder", { type: "Product", id: "ADMIN" }],
    }),
    uploadProductImages: builder.mutation<
      Envelope<AdminProduct>,
      { id: string; files: File[] }
    >({
      query: ({ id, files }) => {
        const body = new FormData();
        files.forEach((f) => body.append("files", f));
        return { url: `/catalog/products/${id}/images`, method: "POST", body };
      },
      invalidatesTags: ["Product"],
    }),
    reorderProductImages: builder.mutation<
      Envelope<AdminProduct>,
      { id: string; ids: string[] }
    >({
      query: ({ id, ids }) => ({
        url: `/catalog/products/${id}/images/reorder`,
        method: "PATCH",
        body: { ids },
      }),
      invalidatesTags: ["Product"],
    }),
    removeProductImage: builder.mutation<
      Envelope<AdminProduct>,
      { id: string; imageId: string }
    >({
      query: ({ id, imageId }) => ({
        url: `/catalog/products/${id}/images/${imageId}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Product"],
    }),
    recordProductFile: builder.mutation<
      Envelope<AdminProduct>,
      { id: string; publicId: string; resourceType: string; fileName: string }
    >({
      query: ({ id, ...body }) => ({
        url: `/catalog/products/${id}/files`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["Product"],
    }),
    removeProductFile: builder.mutation<
      Envelope<AdminProduct>,
      { id: string; fileId: string }
    >({
      query: ({ id, fileId }) => ({
        url: `/catalog/products/${id}/files/${fileId}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Product"],
    }),

    // ── Admin: studio videos ────────────────────────────────────
    getAdminStudioVideos: builder.query<Envelope<StudioVideo[]>, VideoListArgs | void>({
      query: (args) => ({
        url: "/catalog/studio-videos/admin/all",
        params: params(args ?? {}),
      }),
      providesTags: [{ type: "StudioVideo", id: "ADMIN" }],
    }),
    createStudioVideo: builder.mutation<Envelope<StudioVideo>, StudioVideoInput>({
      query: (body) => ({ url: "/catalog/studio-videos", method: "POST", body }),
      invalidatesTags: ["StudioVideo"],
    }),
    updateStudioVideo: builder.mutation<
      Envelope<StudioVideo>,
      { id: string; data: StudioVideoInput }
    >({
      query: ({ id, data }) => ({
        url: `/catalog/studio-videos/${id}`,
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: ["StudioVideo"],
    }),
    /** The video on the home page hero, or null. */
    getHomeStudioVideo: builder.query<Envelope<StudioVideo | null>, void>({
      query: () => "/catalog/studio-videos/home",
      providesTags: [{ type: "StudioVideo", id: "HOME" }],
    }),
    /** Puts a video on the home page: a second of an upload, or a picture a link offers. */
    featureStudioVideoOnHome: builder.mutation<
      Envelope<StudioVideo>,
      { id: string; frameTime?: number; frameUrl?: string }
    >({
      query: ({ id, ...body }) => ({
        url: `/catalog/studio-videos/${id}/home`,
        method: "PUT",
        body,
      }),
      invalidatesTags: ["StudioVideo"],
    }),
    removeStudioVideoFromHome: builder.mutation<Envelope<StudioVideo>, string>({
      query: (id) => ({ url: `/catalog/studio-videos/${id}/home`, method: "DELETE" }),
      invalidatesTags: ["StudioVideo"],
    }),
    removeStudioVideo: builder.mutation<Envelope<{ id: string }>, string>({
      query: (id) => ({ url: `/catalog/studio-videos/${id}`, method: "DELETE" }),
      invalidatesTags: ["StudioVideo"],
    }),
    setStudioThumbnail: builder.mutation<
      Envelope<StudioVideo>,
      { id: string; file: File }
    >({
      query: ({ id, file }) => {
        const body = new FormData();
        body.append("file", file);
        return { url: `/catalog/studio-videos/${id}/thumbnail`, method: "POST", body };
      },
      invalidatesTags: ["StudioVideo"],
    }),
    clearStudioThumbnail: builder.mutation<Envelope<StudioVideo>, string>({
      query: (id) => ({ url: `/catalog/studio-videos/${id}/thumbnail`, method: "DELETE" }),
      invalidatesTags: ["StudioVideo"],
    }),
    reorderStudioVideos: builder.mutation<Envelope<StudioVideo[]>, string[]>({
      query: (ids) => ({
        url: "/catalog/studio-videos/reorder",
        method: "PATCH",
        body: { ids },
      }),
      invalidatesTags: ["StudioVideo"],
    }),

    // ── Direct uploads ──────────────────────────────────────────
    signCatalogUpload: builder.mutation<
      Envelope<UploadSignature>,
      "studio-video" | "product-file"
    >({
      query: (kind) => ({ url: "/catalog/uploads/sign", method: "POST", body: { kind } }),
    }),
  }),
});

export const {
  useGetShopProductsQuery,
  useGetShopProductQuery,
  useGetStudioVideosQuery,
  useGetAdminProductsQuery,
  useCreateProductMutation,
  useUpdateProductMutation,
  useRemoveProductMutation,
  useGetPlanLicenseQuery,
  useSavePlanLicenseMutation,
  useGetStockExpensesQuery,
  useUploadProductImagesMutation,
  useReorderProductImagesMutation,
  useRemoveProductImageMutation,
  useRecordProductFileMutation,
  useRemoveProductFileMutation,
  useGetAdminStudioVideosQuery,
  useCreateStudioVideoMutation,
  useUpdateStudioVideoMutation,
  useRemoveStudioVideoMutation,
  useGetHomeStudioVideoQuery,
  useFeatureStudioVideoOnHomeMutation,
  useRemoveStudioVideoFromHomeMutation,
  useSetStudioThumbnailMutation,
  useClearStudioThumbnailMutation,
  useReorderStudioVideosMutation,
  useSignCatalogUploadMutation,
} = catalogApi;
