import { baseApi } from './baseApi';

export const paymentApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // Start paying a phase or a whole contract in the site's payment window
    // (card or bank). Replaced Stripe's hosted checkout page.
    createProjectPaymentIntent: builder.mutation<
      {
        success: boolean;
        data: { paymentId: string; clientSecret: string; amount: number; description: string };
      },
      {
        projectRequestId: string;
        proposalId: string;
        stageId?: string;
        stageName?: string;
        amount: number;
        paymentType: string;
        projectName: string;
      }
    >({
      query: (data) => ({
        url: '/payments/intent',
        method: 'POST',
        body: data,
      }),
    }),
    
    // Create a PaymentIntent for consultation fee
    createConsultationIntent: builder.mutation({
      query: () => ({
        url: '/payments/create-consultation-intent',
        method: 'POST',
      }),
    }),

    // Consultation-fee PaymentIntent for a visitor with no account yet.
    // Bound to the typed email instead of a user id.
    createConsultationIntentPublic: builder.mutation<
      { success: boolean; data: { clientSecret: string; paymentIntentId: string; amount: number } },
      { email: string }
    >({
      query: (body) => ({
        url: '/payments/create-consultation-intent/public',
        method: 'POST',
        body,
      }),
    }),
 
    // Get my payment history
    getMyPayments: builder.query({
      query: () => '/payments/my',
      providesTags: ['PaymentStatus'],
    }),
 
    // Get payment status for a project (per-stage paid/unpaid)
    getPaymentStatus: builder.query({
      query: (projectRequestId: string) => `/payments/status/${projectRequestId}`,
      providesTags: ['PaymentStatus'],
    }),
 
    // Confirm a payment as the payment window closes (or after a redirect
    // back from Stripe), so the page does not wait on the webhook.
    confirmPayment: builder.mutation({
      query: (paymentId: string) => ({
        url: `/payments/${paymentId}/confirm`,
        method: 'POST',
      }),
      invalidatesTags: ['PaymentStatus'],
    }),
 
    // Get project payments (admin)
    getProjectPayments: builder.query({
      query: (projectRequestId: string) => `/payments/project/${projectRequestId}`,
      providesTags: ['PaymentStatus'],
    }),
  }),
});

export const {
  useCreateProjectPaymentIntentMutation,
  useCreateConsultationIntentMutation,
  useCreateConsultationIntentPublicMutation,
  useGetMyPaymentsQuery,
  useGetPaymentStatusQuery,
  useConfirmPaymentMutation,
  useGetProjectPaymentsQuery,
} = paymentApi;
