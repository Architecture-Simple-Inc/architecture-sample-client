import { baseApi } from "../baseApi";

export type ReviewRequestStatus = "SENDING" | "SENT" | "FAILED";

export interface ReviewRequest {
  id: string;
  projectRequestId: string;
  recipientEmail: string;
  recipientName: string | null;
  promotionId: string | null;
  status: ReviewRequestStatus;
  error: string | null;
  reviewUrl: string | null;
  firstSentAt: string | null;
  lastSentAt: string | null;
  resendCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewRequestInfo {
  reviewRequest: ReviewRequest | null;
  linkConfigured: boolean;
  autoSend: boolean;
}

export interface ReviewRequestPreview {
  to: string;
  subject: string;
  html: string;
  text: string;
  linkConfigured: boolean;
}

export interface ReviewRequestSettings {
  googleReviewUrl: string;
  autoSend: boolean;
}

export const reviewRequestApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getReviewRequest: builder.query<ReviewRequestInfo, string>({
      query: (projectRequestId) => `/review-requests/${projectRequestId}`,
      transformResponse: (res: { data: ReviewRequestInfo }) => res.data,
      providesTags: (_r, _e, id) => [{ type: "ReviewRequest", id }],
    }),

    getReviewRequestPreview: builder.query<ReviewRequestPreview, string>({
      query: (projectRequestId) => `/review-requests/${projectRequestId}/preview`,
      transformResponse: (res: { data: ReviewRequestPreview }) => res.data,
    }),

    sendReviewRequest: builder.mutation<ReviewRequest, string>({
      query: (projectRequestId) => ({
        url: `/review-requests/${projectRequestId}/send`,
        method: "POST",
      }),
      transformResponse: (res: { data: ReviewRequest }) => res.data,
      // Refetch on failure too: the row records the error either way.
      invalidatesTags: (_r, _e, id) => [{ type: "ReviewRequest", id }],
    }),

    getReviewRequestSettings: builder.query<ReviewRequestSettings, void>({
      query: () => "/site-settings/review-requests",
      transformResponse: (res: { data: ReviewRequestSettings }) => res.data,
      providesTags: ["SiteSettings"],
    }),

    updateReviewRequestSettings: builder.mutation<
      ReviewRequestSettings,
      Partial<ReviewRequestSettings>
    >({
      query: (body) => ({
        url: "/site-settings/review-requests",
        method: "PATCH",
        body,
      }),
      transformResponse: (res: { data: ReviewRequestSettings }) => res.data,
      invalidatesTags: ["SiteSettings", "ReviewRequest"],
    }),
  }),
});

export const {
  useGetReviewRequestQuery,
  useLazyGetReviewRequestPreviewQuery,
  useSendReviewRequestMutation,
  useGetReviewRequestSettingsQuery,
  useUpdateReviewRequestSettingsMutation,
} = reviewRequestApi;
