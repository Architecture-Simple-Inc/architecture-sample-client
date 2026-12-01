import { baseApi } from "./baseApi";
import type { AssetCrop } from "@/utils/projectImage";
import type {
  ProjectPromotion,
  PromotionOrder,
  PromotionSubmission,
  Promotion,
  PromotionDefaults,
  PromotionInput,
  PublicOfferDetails,
  PublicPromotion,
} from "@/types/promotion";

type Envelope<T> = { success: boolean; data: T };
const unwrap = <T,>(res: Envelope<T>) => res.data;

const action = (verb: string) => (id: string) => ({
  url: `/promotions/${id}/${verb}`,
  method: "POST" as const,
});

export const promotionApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // ── Admin ────────────────────────────────────────────────
    getPromotions: builder.query<Promotion[], { archived?: boolean } | void>({
      query: (arg) => ({
        url: "/promotions",
        params: arg?.archived ? { archived: "true" } : undefined,
      }),
      transformResponse: unwrap<Promotion[]>,
      providesTags: ["Promotion"],
    }),

    getPromotion: builder.query<Promotion, string>({
      query: (id) => `/promotions/${id}`,
      transformResponse: unwrap<Promotion>,
      providesTags: (_r, _e, id) => [{ type: "Promotion", id }],
    }),

    getPromotionDefaults: builder.query<PromotionDefaults, void>({
      query: () => "/promotions/defaults",
      transformResponse: unwrap<PromotionDefaults>,
    }),

    createPromotion: builder.mutation<Promotion, PromotionInput>({
      query: (body) => ({ url: "/promotions", method: "POST", body }),
      transformResponse: unwrap<Promotion>,
      invalidatesTags: ["Promotion"],
    }),

    updatePromotion: builder.mutation<
      Promotion,
      { id: string; body: PromotionInput }
    >({
      query: ({ id, body }) => ({
        url: `/promotions/${id}`,
        method: "PATCH",
        body,
      }),
      transformResponse: unwrap<Promotion>,
      invalidatesTags: ["Promotion"],
    }),

    deletePromotion: builder.mutation<{ id: string }, string>({
      query: (id) => ({ url: `/promotions/${id}`, method: "DELETE" }),
      transformResponse: unwrap<{ id: string }>,
      invalidatesTags: ["Promotion"],
    }),

    publishPromotion: builder.mutation<Promotion, string>({
      query: action("publish"),
      transformResponse: unwrap<Promotion>,
      invalidatesTags: ["Promotion", "HomepagePromotion"],
    }),
    unpublishPromotion: builder.mutation<Promotion, string>({
      query: action("unpublish"),
      transformResponse: unwrap<Promotion>,
      invalidatesTags: ["Promotion", "HomepagePromotion"],
    }),
    endPromotion: builder.mutation<Promotion, string>({
      query: action("end"),
      transformResponse: unwrap<Promotion>,
      invalidatesTags: ["Promotion", "HomepagePromotion"],
    }),
    archivePromotion: builder.mutation<Promotion, string>({
      query: action("archive"),
      transformResponse: unwrap<Promotion>,
      invalidatesTags: ["Promotion", "HomepagePromotion"],
    }),
    unarchivePromotion: builder.mutation<Promotion, string>({
      query: action("unarchive"),
      transformResponse: unwrap<Promotion>,
      invalidatesTags: ["Promotion"],
    }),
    duplicatePromotion: builder.mutation<Promotion, string>({
      query: action("duplicate"),
      transformResponse: unwrap<Promotion>,
      invalidatesTags: ["Promotion"],
    }),

    setReviewComplete: builder.mutation<
      Promotion,
      { id: string; reviewComplete: boolean }
    >({
      query: ({ id, reviewComplete }) => ({
        url: `/promotions/${id}/review-complete`,
        method: "PATCH",
        body: { reviewComplete },
      }),
      transformResponse: unwrap<Promotion>,
      invalidatesTags: ["Promotion"],
    }),

    setFeaturedPromotion: builder.mutation<
      { featuredPromotionId: string | null },
      string | null
    >({
      query: (promotionId) => ({
        url: "/promotions/featured",
        method: "PUT",
        body: { promotionId },
      }),
      invalidatesTags: ["Promotion", "HomepagePromotion"],
    }),

    uploadPromotionImage: builder.mutation<Promotion, { id: string; file: File }>({
      query: ({ id, file }) => {
        const body = new FormData();
        body.append("file", file);
        return { url: `/promotions/${id}/image`, method: "POST", body };
      },
      transformResponse: unwrap<Promotion>,
      invalidatesTags: ["Promotion", "HomepagePromotion"],
    }),

    setPromotionImageCrop: builder.mutation<
      Promotion,
      { id: string; crop: AssetCrop | null }
    >({
      query: ({ id, crop }) => ({
        url: `/promotions/${id}/image-crop`,
        method: "PATCH",
        body: { crop },
      }),
      transformResponse: unwrap<Promotion>,
      invalidatesTags: ["Promotion", "HomepagePromotion"],
    }),

    removePromotionImage: builder.mutation<Promotion, string>({
      query: (id) => ({ url: `/promotions/${id}/image`, method: "DELETE" }),
      transformResponse: unwrap<Promotion>,
      invalidatesTags: ["Promotion", "HomepagePromotion"],
    }),

    getBusinessTimezone: builder.query<string, void>({
      query: () => "/site-settings/business-timezone",
      transformResponse: (res: Envelope<{ timeZone: string }>) =>
        res.data.timeZone,
      providesTags: ["SiteSettings"],
    }),

    updateBusinessTimezone: builder.mutation<string, string>({
      query: (timeZone) => ({
        url: "/site-settings/business-timezone",
        method: "PATCH",
        body: { timeZone },
      }),
      transformResponse: (res: Envelope<{ timeZone: string }>) =>
        res.data.timeZone,
      invalidatesTags: ["SiteSettings"],
    }),

    getPromotionSubmissions: builder.query<PromotionSubmission[], string>({
      query: (id) => `/promotions/${id}/submissions`,
      transformResponse: unwrap<PromotionSubmission[]>,
      providesTags: ["Promotion", "Project"],
    }),

    getPromotionOrders: builder.query<PromotionOrder[], string>({
      query: (id) => `/promotions/${id}/orders`,
      transformResponse: unwrap<PromotionOrder[]>,
      providesTags: ["Promotion", "ShopOrder"],
    }),

    // ── A project's promotion ────────────────────────────────
    getProjectPromotion: builder.query<ProjectPromotion | null, string>({
      query: (projectId) => `/project-requests-admin/${projectId}/promotion`,
      transformResponse: unwrap<ProjectPromotion | null>,
      providesTags: (_r, _e, id) => [{ type: "Project", id }, "Promotion"],
    }),

    decideProjectPromotion: builder.mutation<
      { success: boolean; message: string },
      { projectId: string; decision: "ACCEPT" | "DECLINE" }
    >({
      query: ({ projectId, decision }) => ({
        url: `/project-requests-admin/${projectId}/promotion-decision`,
        method: "PATCH",
        body: { decision },
      }),
      invalidatesTags: ["Project", "Promotion"],
    }),

    setProposalPromotionDiscount: builder.mutation<
      unknown,
      { proposalId: string; discount: number | null }
    >({
      query: ({ proposalId, discount }) => ({
        url: `/proposals/${proposalId}/promotion-discount`,
        method: "PATCH",
        body: { discount },
      }),
      invalidatesTags: ["Project", "Promotion"],
    }),

    // ── Public ───────────────────────────────────────────────
    getFeaturedPromotion: builder.query<PublicPromotion | null, void>({
      query: () => "/public/promotions/featured",
      transformResponse: unwrap<PublicPromotion | null>,
      providesTags: ["HomepagePromotion"],
    }),

    getOfferDetails: builder.query<PublicOfferDetails, string>({
      query: (code) => `/public/promotions/${encodeURIComponent(code)}`,
      transformResponse: unwrap<PublicOfferDetails>,
    }),
  }),
});

export const {
  useGetPromotionsQuery,
  useGetPromotionQuery,
  useGetPromotionDefaultsQuery,
  useCreatePromotionMutation,
  useUpdatePromotionMutation,
  useDeletePromotionMutation,
  usePublishPromotionMutation,
  useUnpublishPromotionMutation,
  useEndPromotionMutation,
  useArchivePromotionMutation,
  useUnarchivePromotionMutation,
  useDuplicatePromotionMutation,
  useSetReviewCompleteMutation,
  useSetFeaturedPromotionMutation,
  useUploadPromotionImageMutation,
  useSetPromotionImageCropMutation,
  useRemovePromotionImageMutation,
  useGetBusinessTimezoneQuery,
  useUpdateBusinessTimezoneMutation,
  useGetFeaturedPromotionQuery,
  useGetOfferDetailsQuery,
  useGetPromotionSubmissionsQuery,
  useGetPromotionOrdersQuery,
  useGetProjectPromotionQuery,
  useDecideProjectPromotionMutation,
  useSetProposalPromotionDiscountMutation,
} = promotionApi;
