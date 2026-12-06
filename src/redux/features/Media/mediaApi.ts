import { baseApi } from "@/redux/api/baseApi";
import type { HomeDevice, HomeImagesReport } from "@/types/homeImages";
import type { UploadSignature } from "@/types/catalog";

export const mediaApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    //   GET all media
    getAllMedia: builder.query<any, any>({
      query: (params) => ({
        url: "/media",
        method: "GET",
        params,
      }),
      // The hero reads this. Untagged, it could not be invalidated at all, so
      // an admin's edit was invisible here until the page was reloaded.
      providesTags: [{ type: "Media" as const, id: "LIST" }],
    }),

    //   GET single media
    getMediaByIdOrSlug: builder.query<any, string>({
      query: (idOrSlug) => ({
        url: `/media/${idOrSlug}`,
        method: "GET",
      }),
      // Without a tag here nothing could invalidate this cache entry, so the
      // edit modal kept showing an image after it had been deleted until the
      // page was reloaded. Tagged by the argument and by the resolved id, since
      // this endpoint accepts either a slug or an id.
      providesTags: (result, _error, idOrSlug) => {
        const tags = [{ type: "Media" as const, id: idOrSlug }];
        const resolvedId = result?.data?.id;
        if (resolvedId && resolvedId !== idOrSlug) {
          tags.push({ type: "Media" as const, id: resolvedId });
        }
        return tags;
      },
    }),

    //   CREATE media metadata (JSON)
    createMedia: builder.mutation<any, any>({
      query: (data) => ({
        url: "/media",
        method: "POST",
        body: data,
      }),
      // A new project belongs in every list already loaded (the dashboard's
      // lists, the Home Page dialog's), which otherwise kept showing the
      // projects from before it was added.
      invalidatesTags: [{ type: "Media" as const, id: "LIST" }],
    }),

    //   UPLOAD assets (multipart/form-data)
    uploadMediaAssets: builder.mutation<any, { id: string; formData: FormData }>({
      query: ({ id, formData }) => ({
        url: `/media/${id}/assets`,
        method: "POST",
        body: formData,
      }),
      // LIST too: the lists show each project's photos.
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Media" as const, id },
        { type: "Media" as const, id: "LIST" },
      ],
    }),

    //   UPDATE one asset's presentation (crop, alt text) without re-uploading
    updateMediaAsset: builder.mutation<
      any,
      { mediaId: string; assetId: string; data: any }
    >({
      query: ({ mediaId, assetId, data }) => ({
        url: `/media/${mediaId}/assets/${assetId}`,
        method: "PATCH",
        body: data,
      }),
      // LIST too: a crop changes what the home page hero shows, and that list
      // is a separate cache entry from the media item being edited.
      invalidatesTags: (_result, _error, { mediaId }) => [
        { type: "Media" as const, id: mediaId },
        { type: "Media" as const, id: "LIST" },
      ],
    }),

    //   REORDER the gallery. `assetIds` is every asset, first to last — the
    //   first one leads the card in a listing and opens the detail page.
    reorderMediaAssets: builder.mutation<
      { status: string; message: string; data: unknown[] },
      { mediaId: string; assetIds: string[] }
    >({
      query: ({ mediaId, assetIds }) => ({
        url: `/media/${mediaId}/assets/order`,
        method: "PATCH",
        body: { assetIds },
      }),
      // LIST too: the lead image is what every listing card shows, so the order
      // changing here changes the newsfeed, portfolio and world-project routes
      // as much as it changes the item being edited.
      invalidatesTags: (_result, _error, { mediaId }) => [
        { type: "Media" as const, id: mediaId },
        { type: "Media" as const, id: "LIST" },
      ],
    }),

    //   DELETE single asset from media
    deleteMediaAsset: builder.mutation<any, { mediaId: string; assetId: string }>({
      query: ({ mediaId, assetId }) => ({
        url: `/media/${mediaId}/assets/${assetId}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, { mediaId }) => [{ type: "Media" as const, id: mediaId }],
    }),
    //   TOGGLE like/vote
    toggleLike: builder.mutation<any, string>({
      query: (id) => ({
        url: `/media/${id}/like`,
        method: "POST",
      }),
      invalidatesTags: (_result, _error, id) => [{ type: "Media" as const, id }],
    }),

    //   CREATE comment
    createComment: builder.mutation<any, { id: string; content: string }>({
      query: ({ id, content }) => ({
        url: `/media/${id}/comments`,
        method: "POST",
        body: { content },
      }),
      invalidatesTags: (_result, _error, { id }) => [{ type: "Media" as const, id: `COMMENTS_${id}` }],
    }),

    //   UPDATE media
    updateMedia: builder.mutation<any, { id: string; data: any }>({
      query: ({ id, data }) => ({
        url: `/media/${id}`,
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: (_result, _error, { id }) => [{ type: "Media" as const, id }, { type: "Media" as const, id: "LIST" }],
    }),

    // Homepage images: the desktop and mobile image a featured project shows,
    // checked against the homepage requirements.
    getHomeImages: builder.query<HomeImagesReport, string>({
      query: (id) => ({ url: `/media/${id}/home-images`, method: "GET" }),
      transformResponse: (res: { data: HomeImagesReport }) => res.data,
      // Tagged with the project itself, so editing its photos or crops
      // re-runs the checks.
      providesTags: (_result, _error, id) => [{ type: "Media" as const, id }],
    }),
    setHomeImage: builder.mutation<
      HomeImagesReport,
      {
        id: string;
        device: HomeDevice;
        body: { assetId: string } | { publicId: string } | { reset: true };
      }
    >({
      query: ({ id, device, body }) => ({
        url: `/media/${id}/home-images/${device}`,
        method: "PATCH",
        body,
      }),
      transformResponse: (res: { data: HomeImagesReport }) => res.data,
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Media" as const, id },
        { type: "Media" as const, id: "LIST" },
      ],
    }),
    signHomeImageUpload: builder.mutation<UploadSignature, void>({
      query: () => ({ url: "/media/home-images/sign", method: "POST" }),
      transformResponse: (res: { data: UploadSignature }) => res.data,
    }),

    //   DELETE media
    deleteMedia: builder.mutation<any, string>({
      query: (id) => ({
        url: `/media/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: [{ type: "Media" as const, id: "LIST" }],
    }),

    //   GET all media for admin (including drafts)
    getAllMediaAdmin: builder.query<any, any>({
      query: (params) => ({
        url: "/media/admin/all-statuses",
        method: "GET",
        params,
      }),
      providesTags: (result) =>
        result
          ? [
            ...result.data.map(({ id }: { id: string }) => ({ type: "Media" as const, id })),
            { type: "Media" as const, id: "LIST" },
          ]
          : [{ type: "Media" as const, id: "LIST" }],
    }),

    //   GET comments
    getMediaComments: builder.query<any, { id: string; page?: number; limit?: number }>({
      query: ({ id, ...params }) => ({
        url: `/media/${id}/comments`,
        method: "GET",
        params,
      }),
      providesTags: (_result, _error, { id }) => [{ type: "Media" as const, id: `COMMENTS_${id}` }],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetAllMediaQuery,
  useGetAllMediaAdminQuery,
  useCreateMediaMutation,
  useUpdateMediaMutation,
  useDeleteMediaMutation,
  useUploadMediaAssetsMutation,
  useUpdateMediaAssetMutation,
  useReorderMediaAssetsMutation,
  useDeleteMediaAssetMutation,
  useGetMediaByIdOrSlugQuery,
  useToggleLikeMutation,
  useCreateCommentMutation,
  useGetMediaCommentsQuery,
  useGetHomeImagesQuery,
  useSetHomeImageMutation,
  useSignHomeImageUploadMutation,
} = mediaApi;
