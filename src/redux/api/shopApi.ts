import { baseApi } from "./baseApi";
import type {
  AdminShopOrder,
  OrderRange,
  ShopExpense,
  ShopExpenseCategory,
  ShopFinancials,
  ShopOrderStatus,
  ShopPeriod,
  ShopReport,
  CartLineInput,
  CheckoutInput,
  CheckoutResult,
  DiscountCode,
  DiscountCodeInput,
  ShopAddress,
  ShopOrder,
  ShopQuote,
} from "@/types/catalog";

type Envelope<T> = { success: boolean; message?: string; data: T };
type OrderRef = { id: string; token: string };

/** Query-string form of a period; empty values dropped. */
const rangeParams = (r: object) =>
  Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined && v !== ""));

export const shopApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /** Price the bag. A mutation because it is a POST, though it changes nothing. */
    quoteCart: builder.mutation<
      Envelope<ShopQuote>,
      { items: CartLineInput[]; discountCode?: string; taxAddress?: ShopAddress }
    >({
      query: (body) => ({ url: "/shop/quote", method: "POST", body }),
    }),
    startCheckout: builder.mutation<Envelope<CheckoutResult>, CheckoutInput>({
      query: (body) => ({ url: "/shop/checkout", method: "POST", body }),
    }),
    cancelCheckout: builder.mutation<Envelope<{ id: string }>, OrderRef>({
      query: ({ id, token }) => ({
        url: `/shop/orders/${id}/cancel`,
        method: "POST",
        params: { token },
      }),
    }),

    getShopOrder: builder.query<Envelope<ShopOrder>, OrderRef>({
      query: ({ id, token }) => ({ url: `/shop/orders/${id}`, params: { token } }),
      providesTags: (_r, _e, { id }) => [{ type: "ShopOrder", id }],
    }),
    confirmShopOrder: builder.mutation<Envelope<ShopOrder>, OrderRef>({
      query: ({ id, token }) => ({
        url: `/shop/orders/${id}/confirm`,
        method: "POST",
        params: { token },
      }),
      invalidatesTags: (_r, _e, { id }) => [{ type: "ShopOrder", id }],
    }),
    getOrderDownload: builder.mutation<
      Envelope<{ url: string; fileName: string }>,
      OrderRef & { itemId: string; fileId: string }
    >({
      query: ({ id, token, itemId, fileId }) => ({
        url: `/shop/orders/${id}/items/${itemId}/files/${fileId}`,
        params: { token },
      }),
      invalidatesTags: (_r, _e, { id }) => [{ type: "ShopOrder", id }],
    }),
    requestShopRefund: builder.mutation<Envelope<ShopOrder>, OrderRef & { reason: string }>({
      query: ({ id, token, reason }) => ({
        url: `/shop/orders/${id}/refund-requests`,
        method: "POST",
        params: { token },
        body: { reason },
      }),
      invalidatesTags: (_r, _e, { id }) => [{ type: "ShopOrder", id }],
    }),
    getMyShopOrders: builder.query<Envelope<ShopOrder[]>, void>({
      query: () => "/shop/orders/mine",
      providesTags: ["ShopOrder"],
    }),

    // ── Admin: orders ─────────────────────────────────────────
    getAdminShopOrders: builder.query<
      Envelope<AdminShopOrder[]>,
      OrderRange & { status?: ShopOrderStatus; search?: string }
    >({
      query: (args) => ({ url: "/catalog/orders", params: rangeParams(args) }),
      providesTags: ["ShopOrder"],
    }),
    getShopOrderYears: builder.query<Envelope<number[]>, void>({
      query: () => "/catalog/orders/years",
      providesTags: ["ShopOrder"],
    }),
    getShopSummary: builder.query<Envelope<ShopFinancials & { period: ShopPeriod }>, OrderRange>({
      query: (args) => ({ url: "/catalog/orders/summary", params: rangeParams(args) }),
      providesTags: ["ShopOrder"],
    }),
    getShopReport: builder.mutation<Envelope<ShopReport>, OrderRange>({
      query: (args) => ({ url: "/catalog/orders/report", params: rangeParams(args) }),
    }),
    markOrderShipped: builder.mutation<
      Envelope<AdminShopOrder>,
      { id: string; trackingNumber: string; carrier?: string }
    >({
      query: ({ id, ...body }) => ({ url: `/catalog/orders/${id}/ship`, method: "PATCH", body }),
      invalidatesTags: ["ShopOrder", "FinancialOverview"],
    }),
    approveShopRefund: builder.mutation<
      Envelope<AdminShopOrder>,
      { requestId: string; amount?: number; restock?: boolean; note?: string }
    >({
      query: ({ requestId, ...body }) => ({
        url: `/catalog/orders/refund-requests/${requestId}/approve`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["ShopOrder", "FinancialOverview", "Product"],
    }),
    rejectShopRefund: builder.mutation<Envelope<AdminShopOrder>, { requestId: string; note: string }>({
      query: ({ requestId, note }) => ({
        url: `/catalog/orders/refund-requests/${requestId}/reject`,
        method: "POST",
        body: { note },
      }),
      invalidatesTags: ["ShopOrder"],
    }),
    issueShopRefund: builder.mutation<
      Envelope<AdminShopOrder>,
      { id: string; amount: number; reason: string; restock?: boolean }
    >({
      query: ({ id, ...body }) => ({ url: `/catalog/orders/${id}/refunds`, method: "POST", body }),
      invalidatesTags: ["ShopOrder", "FinancialOverview", "Product"],
    }),
    getShopExpenses: builder.query<Envelope<ShopExpense[]>, OrderRange>({
      query: (args) => ({ url: "/catalog/orders/expenses", params: rangeParams(args) }),
      providesTags: ["ShopOrder"],
    }),
    createShopExpense: builder.mutation<
      Envelope<ShopExpense>,
      { date: string; category: ShopExpenseCategory; description: string; amount: number }
    >({
      query: (body) => ({ url: "/catalog/orders/expenses", method: "POST", body }),
      invalidatesTags: ["ShopOrder", "FinancialOverview"],
    }),
    updateShopExpense: builder.mutation<
      Envelope<ShopExpense>,
      { id: string; date?: string; category?: ShopExpenseCategory; description?: string; amount?: number }
    >({
      query: ({ id, ...body }) => ({ url: `/catalog/orders/expenses/${id}`, method: "PATCH", body }),
      invalidatesTags: ["ShopOrder", "FinancialOverview"],
    }),
    deleteShopExpense: builder.mutation<Envelope<{ id: string }>, string>({
      query: (id) => ({ url: `/catalog/orders/expenses/${id}`, method: "DELETE" }),
      invalidatesTags: ["ShopOrder", "FinancialOverview"],
    }),

    // ── Admin: discount codes ─────────────────────────────────
    getDiscountCodes: builder.query<Envelope<DiscountCode[]>, void>({
      query: () => "/catalog/discount-codes",
      providesTags: ["DiscountCode"],
    }),
    createDiscountCode: builder.mutation<Envelope<DiscountCode[]>, DiscountCodeInput>({
      query: (body) => ({ url: "/catalog/discount-codes", method: "POST", body }),
      invalidatesTags: ["DiscountCode"],
    }),
    updateDiscountCode: builder.mutation<
      Envelope<DiscountCode[]>,
      { id: string; data: DiscountCodeInput }
    >({
      query: ({ id, data }) => ({
        url: `/catalog/discount-codes/${id}`,
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: ["DiscountCode"],
    }),
    removeDiscountCode: builder.mutation<Envelope<DiscountCode[]>, string>({
      query: (id) => ({ url: `/catalog/discount-codes/${id}`, method: "DELETE" }),
      invalidatesTags: ["DiscountCode"],
    }),
  }),
});

export const {
  useQuoteCartMutation,
  useStartCheckoutMutation,
  useCancelCheckoutMutation,
  useGetShopOrderQuery,
  useConfirmShopOrderMutation,
  useGetOrderDownloadMutation,
  useRequestShopRefundMutation,
  useGetMyShopOrdersQuery,
  useGetDiscountCodesQuery,
  useCreateDiscountCodeMutation,
  useUpdateDiscountCodeMutation,
  useRemoveDiscountCodeMutation,
  useGetAdminShopOrdersQuery,
  useGetShopOrderYearsQuery,
  useGetShopSummaryQuery,
  useGetShopReportMutation,
  useMarkOrderShippedMutation,
  useApproveShopRefundMutation,
  useRejectShopRefundMutation,
  useIssueShopRefundMutation,
  useGetShopExpensesQuery,
  useUpdateShopExpenseMutation,
  useCreateShopExpenseMutation,
  useDeleteShopExpenseMutation,
} = shopApi;
