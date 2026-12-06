import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import PromotionTermsAcknowledgement from "@/components/promotions/PromotionTermsAcknowledgement";
import type { PublicOfferDetails } from "@/types/promotion";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useCreateProjectRequestMutation,
  useCreateProjectRequestPublicMutation,
} from "@/redux/api/newProjectAPi";
import { buildProjectPayload } from "@/utils/projectPayload";
import {
  validateProjectRequest,
  hasErrors,
} from "@/utils/newProjectValidation";
import { Loader2, CheckCircle2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import StripeConsultationForm from "../StripeConsultationForm";
import PaymentSuccessCard from "@/components/payments/PaymentSuccessCard";
import type { PaymentOutcome } from "@/components/payments/PaymentForm";
import { stripePromise } from "@/components/payments/stripeSetup";
import {
  useCreateConsultationIntentMutation,
  useCreateConsultationIntentPublicMutation,
} from "@/redux/api/paymentApi";
import { useGetConsultationFeeQuery } from "@/redux/api/adminDashboard/siteSettingsApi";
import { useAppSelector } from "@/hooks/useRedux";
import { selectCurrentUser } from "@/redux/features/auth/authSlice";
import ThumbprintButton from "../ThumbprintButton";

// Select values from ProjectDetailsSection -> readable labels for the review page
const serviceTypeLabels: Record<string, string> = {
  "new-construction": "New Construction",
  renovation: "Renovation / Remodel",
  "tenant-improvement": "Tenant Improvement",
  addition: "Addition",
  consultation: "Other",
};

// Select values from ScheduleAppointmentSection -> readable labels
const appointmentTypeLabels: Record<string, string> = {
  "in-person": "In-person Meeting",
  "video-call": "Video Call",
};

// Show the budget as "$1,111 USD". Handles a value that's already formatted as
// well as a bare number typed on an earlier draft.
const formatBudgetDisplay = (raw: string, currency = "USD") => {
  if (!raw) return "";
  const digits = String(raw).replace(/[^\d]/g, "");
  if (!digits) return String(raw);
  return `$${Number(digits).toLocaleString("en-US")} ${currency}`;
};

export default function ReviewConfirmSection({
  formData,
  updateFormData,
  onPaymentSuccess,
  goToPreviousSection,
  promotion = null,
  onPromotionRejected,
  promoCode = "",
  promoOffer,
  promoNotFound = false,
  promoChecking = false,
  onApplyPromoCode,
}: any & {
  promotion?: PublicOfferDetails | null;
  onPromotionRejected?: () => void;
  /** The code in use, from the promotion card's link or typed in below. */
  promoCode?: string;
  promoOffer?: PublicOfferDetails;
  promoNotFound?: boolean;
  promoChecking?: boolean;
  onApplyPromoCode?: (code: string) => void;
}) {
  const [promoInput, setPromoInput] = useState(promoCode);
  useEffect(() => setPromoInput(promoCode), [promoCode]);
  // Why a code that was entered isn't applied, in plain words.
  const promoProblem = !promoCode || promoChecking
    ? null
    : promoNotFound || !promoOffer
      ? "That promo code isn't valid."
      : promoOffer.type !== "ARCHITECTURAL"
        ? "That code is for the Shop, not for new projects."
        : !promoOffer.isOpen
          ? promoOffer.availability === "UPCOMING"
            ? "That promotion hasn't started yet."
            : "That promotion has ended."
          : null;
  // Submitting under a promotion needs its terms acknowledged. If the server
  // refuses the claim (closed meanwhile, or the terms changed), the visitor
  // can re-read the terms or send the project without the promotion.
  const [promoTermsAccepted, setPromoTermsAccepted] = useState(false);
  const [withoutPromotion, setWithoutPromotion] = useState(false);
  const [promotionError, setPromotionError] = useState<string | null>(null);
  // Under a promotion, Submit stays off until its terms are agreed to (the
  // server refuses the claim without it too).
  const termsPending = !!promotion && !withoutPromotion && !promoTermsAccepted;
  const activePromotion: PublicOfferDetails | null = withoutPromotion
    ? null
    : promotion;
  const applyCode = () => {
    setWithoutPromotion(false);
    setPromotionError(null);
    setPromoTermsAccepted(false);
    onApplyPromoCode?.(promoInput);
  };

  // A signed-in client's project links straight to their account; a visitor
  // with no account submits through the public endpoints and the studio
  // accepts/declines the resulting inquiry.
  const currentUser = useAppSelector(selectCurrentUser);
  const isAnonymous = !currentUser;

  const [createProject, { isLoading: isSubmittingAuthed }] =
    useCreateProjectRequestMutation();
  const [createProjectPublic, { isLoading: isSubmittingPublic }] =
    useCreateProjectRequestPublicMutation();
  const isSubmitting = isSubmittingAuthed || isSubmittingPublic;
  const [createIntent, { isLoading: isCreatingIntentAuthed }] =
    useCreateConsultationIntentMutation();
  const [createIntentPublic, { isLoading: isCreatingIntentPublic }] =
    useCreateConsultationIntentPublicMutation();
  const isCreatingIntent = isCreatingIntentAuthed || isCreatingIntentPublic;
  const { data: consultationFeeData } = useGetConsultationFeeQuery();
  const [, setError] = useState<string | null>(null);
  console.log("formData in ReviewConfirmSection:", formData);
  // "none" is the resting state, not an empty placeholder — it selects nothing
  // to pay with and is what the form submits unless the client picks Stripe.
  const [paymentMethod, setPaymentMethod] = useState(
    formData.paymentMethod || "none",
  );
  const [clientSecret, setClientSecret] = useState("");
  const [paymentIntentId, setPaymentIntentId] = useState("");
  // How the fee was paid, for the thank-you card.
  const [paymentOutcome, setPaymentOutcome] = useState<PaymentOutcome | null>(null);
  const [paymentDetails, setPaymentDetails] = useState<any>({
    paymentMethod: formData.paymentMethod || "none",
    amount: consultationFeeData?.data?.feeUsd ?? 0,
  });

  // Carry that default up to the wizard so the parent's form state matches
  // what the dropdown is showing from the first render.
  useEffect(() => {
    if (!formData.paymentMethod) updateFormData({ paymentMethod: "none" });
    // Mount only — a later clear is the user's doing, not ours to undo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (consultationFeeData?.data?.feeUsd !== undefined) {
      setPaymentDetails((prev: any) => ({
        ...prev,
        amount: consultationFeeData.data.feeUsd,
      }));
    }
  }, [consultationFeeData]);

  const handlePaymentMethodChange = async (value: string) => {
    setPaymentMethod(value);
    setPaymentDetails((prev: any) => ({ ...prev, paymentMethod: value }));
    updateFormData({ paymentMethod: value });

    if (value === "stripe" && !paymentIntentId) {
      if (isAnonymous && !formData.email?.trim()) {
        toast.error(
          "Please enter your email in the Client Details step before paying.",
        );
        setPaymentMethod("");
        return;
      }
      try {
        const result = isAnonymous
          ? await createIntentPublic({ email: formData.email.trim() }).unwrap()
          : await createIntent({}).unwrap();
        setClientSecret(result.data.clientSecret);
        // We already have the amount in dollars from consultationFeeData, so we don't need to overwrite it with Stripe's amount which is in cents.
      } catch (err) {
        toast.error("Failed to initialize payment. Please try again.");
      }
    }
  };

  const handlePaymentSuccess = (id: string, outcome: PaymentOutcome) => {
    setPaymentIntentId(id);
    setPaymentOutcome(outcome);
    updateFormData({ paymentIntentId: id });
  };

  const [errors] = useState<any[]>([]);

  const getErrorMessage = (field: string): string => {
    const foundError = errors.find((e: any) => e.field === field);
    return foundError ? foundError.message : "";
  };

  // The step tabs can be clicked straight through, so nothing guarantees the
  // earlier steps ever ran their own validation. Re-check everything here.
  const [missingFields, setMissingFields] = useState<string[]>([]);

  const handleSubmit = async () => {
    if (isSubmitting) return;

    const validationErrors = validateProjectRequest(formData);
    if (hasErrors(validationErrors)) {
      setMissingFields(Object.values(validationErrors));
      toast.error(
        "Some required details are missing. Please review the steps above.",
      );
      return;
    }
    setMissingFields([]);

    if (!paymentIntentId) {
      toast.error("Please pay the consultation fee before submitting.");
      return;
    }

    if (activePromotion && !promoTermsAccepted) {
      toast.error("Please read and accept the promotion terms.");
      return;
    }

    try {
      const basePayload = buildProjectPayload(formData);
      const payload = {
        ...basePayload,
        paymentIntentId: paymentIntentId,
        ...(activePromotion
          ? {
              promotionCode: activePromotion.code,
              promotionTermsVersion: activePromotion.termsVersion ?? undefined,
              promotionTermsAccepted: promoTermsAccepted,
            }
          : {}),
      };

      if (isAnonymous) {
        await createProjectPublic(payload).unwrap();
        toast.success("Inquiry submitted — check your email for next steps.");
      } else {
        await createProject(payload).unwrap();
        toast.success("Project request submitted successfully");
      }
      if (onPaymentSuccess) {
        onPaymentSuccess(isAnonymous);
      }
    } catch (err: any) {
      const message: string =
        err?.data?.message || "Failed to submit project request";
      if (activePromotion && /promotion/i.test(message)) {
        // The fee is already paid, so offer a way forward rather than a
        // dead end: re-read the (new) terms, or submit without the offer.
        setPromotionError(message);
        setPromoTermsAccepted(false);
        onPromotionRejected?.();
      }
      setError(message);
      toast.error(message);
      console.error(err);
    }
  };

  return (
    <div>
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-bold mb-6">Client Information</h2>
          <div className="space-y-4">
            <p className="text-base">
              <span className="font-medium">Name:</span>{" "}
              {formData.firstName || "Client name"} {formData.middleInitial}{" "}
              {formData.lastName}
            </p>
            {formData.companyName && (
              <p className="text-base">
                <span className="font-medium">Company Name:</span>{" "}
                {formData.companyName}
              </p>
            )}
            <p className="text-base">
              <span className="font-medium">Email:</span>{" "}
              {formData.email || "Client@email.com"}
            </p>
            <p className="text-base">
              <span className="font-medium">Phone:</span>{" "}
              {formData.phone || "(555) 123-4567"}
            </p>
            {/* <p className="text-base">
            <span className="font-medium">Alternate Phone:</span> {formData.alternatePhone || "N/A"}
          </p> */}
            <p className="text-base">
              <span className="font-medium">Address:</span>{" "}
              {formData.address || "Client address"}
              {formData.aptSuiteUnit ? `, ${formData.aptSuiteUnit}` : ""},{" "}
              {formData.city || "Client city"},{" "}
              {formData.state || "Client state"}{" "}
              {formData.zipCode || "Client zip code"},{" "}
              {formData.country || "Client country"}
            </p>
            {/* <p className="text-base">
            <span className="font-medium">Occupation:</span>{" "}
            {formData.occupation || "N/A"}
          </p> */}
            {/* <p className="text-base">
            <span className="font-medium">Company:</span> {formData.companyName || "N/A"}
          </p> */}
            {/* <p className="text-base">
            <span className="font-medium">Referral Source:</span> {formData.referralSource || "N/A"}
          </p> */}

            <p className="text-base">
              <span className="font-medium">Additional Comments:</span>{" "}
              {formData.additionalComments || "N/A"}
            </p>
          </div>
        </div>

        <div>
          <h2 className="text-xl font-bold mb-6">Project Details</h2>
          <div className="space-y-4">
            <p className="text-base">
              <span className="font-medium">Project Name:</span>{" "}
              {formData.projectName || "Project name"}
            </p>
            <p className="text-base">
              <span className="font-medium">Service Type:</span>{" "}
              {serviceTypeLabels[formData.serviceType] || "Service type"}
            </p>
            <p className="text-base">
              <span className="font-medium">Project Type:</span>{" "}
              {formData.projectType === "other"
                ? formData.projectTypeOther || "Other"
                : formData.projectType
                  ? formData.projectType.charAt(0).toUpperCase() +
                    formData.projectType.slice(1)
                  : "Project type"}
            </p>
            <p className="text-base">
              <span className="font-medium">Project Size:</span>{" "}
              {formData.squareFootage || "Square footage"}{" "}
              {formData.projectSizeUnit === "sqm" ? "sq m" : "sq ft"}
            </p>
            <p className="text-base">
              <span className="font-medium">Project Address:</span>{" "}
              {formData.projectStreetAddress || "Project street address"}
              {formData.projectAptSuiteUnit
                ? `, ${formData.projectAptSuiteUnit}`
                : ""}
              , {formData.projectCity || "Project city"},{" "}
              {formData.projectState || "Project state"}{" "}
              {formData.projectZipCode || "Project zip code"},{" "}
              {formData.projectCountry || "Project country"}
            </p>
            {/* <p className="text-base">
              <span className="font-medium">Project Timeline:</span>{" "}
              {formData.projectTimeline || "Project timeline"}
            </p> */}
            <p className="text-base">
              <span className="font-medium">Budget Range:</span>{" "}
              {formatBudgetDisplay(
                formData.budgetRange,
                formData.budgetCurrency,
              ) || "Budget range"}
            </p>
            <p className="text-base">
              <span className="font-medium">Site Constraints & Notes:</span>{" "}
              {formData.siteConstraints || "N/A"}
            </p>
            {/* <p className="text-base">
              <span className="font-medium">Sustainability Goals:</span>{" "}
              {formData.sustainabilityGoals || "N/A"}
            </p> */}
            <p className="text-base">
              <span className="font-medium">
                Additional Notes / Contextual Requirements:
              </span>{" "}
              {formData.specialRequirements || "N/A"}
            </p>
            {/* <p className="text-base">
            <span className="font-medium">Project Description:</span>{" "}
            {formData.projectDescription}
          </p> */}
          </div>
        </div>

        <div>
          <h2 className="text-xl font-bold mb-6">Appointment Details</h2>
          <div className="space-y-4">
            <p className="text-base">
              <span className="font-medium">Appointment Type:</span>{" "}
              {appointmentTypeLabels[formData.appointmentType] ||
                formData.appointmentType ||
                "Not set"}
            </p>
            {/* Only one of these applies: a video call has a booked slot, an
                in-person visit has an address and gets its time confirmed by
                email afterwards. */}
            {formData.appointmentType === "in-person" ? (
              <>
                <p className="text-base">
                  <span className="font-medium">Location:</span>{" "}
                  {[
                    formData.meetingStreetAddress,
                    formData.meetingAptSuiteUnit,
                    formData.meetingCity,
                    formData.meetingState,
                    formData.meetingZipCode,
                    formData.meetingCountry,
                  ]
                    .filter(Boolean)
                    .join(", ") || "N/A"}
                </p>
                <p className="text-base text-gray-500">
                  We'll confirm a day and time with you by email.
                </p>
              </>
            ) : (
              <>
                <p className="text-base">
                  <span className="font-medium">Date:</span>{" "}
                  {formData.appointmentDate
                    ? new Date(formData.appointmentDate).toDateString()
                    : "Not set"}
                </p>
                <p className="text-base">
                  <span className="font-medium">Time:</span>{" "}
                  {formData.appointmentTime || "Not set"}
                </p>
              </>
            )}
            <p className="text-base">
              <span className="font-medium">Additional Notes:</span>{" "}
              {formData.appointmentNotes || "N/A"}
            </p>
          </div>
        </div>

        <div>
          <h2 className="text-xl font-bold mb-6">Payment</h2>
          {/* {isAnonymous && (
            <div className="mb-6 rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
              You don't need an account to submit. Once our team accepts your
              inquiry we'll email{" "}
              <span className="font-medium">
                {formData.email?.trim() || "your address"}
              </span>{" "}
              a link to create one. If we can't take on your project, the
              consultation fee is refunded in full.
            </div>
          )} */}
          <div className="bg-gray-50 p-6 rounded-lg mb-6">
            <div className="flex justify-between items-center mb-4">
              <span className="text-base font-medium">
                Consultation Fee: ${paymentDetails.amount}
              </span>
              <span className="text-lg font-semibold">
                {/* ${paymentDetails.amount.toFixed(2)} */}
              </span>
            </div>
          </div>

          {/* Filled in when the visitor came from a promotion card; can be
              typed (or changed) here as well. */}
          <div className="mb-6">
            <Label htmlFor="promoCode" className="text-base font-medium">
              Promo Code
            </Label>
            <div className="mt-2 flex gap-2">
              <Input
                id="promoCode"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    applyCode();
                  }
                }}
                placeholder="Enter a promo code"
                autoComplete="off"
                className="border-gray-200 uppercase"
              />
              {activePromotion && promoInput === promoCode ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setPromoInput("");
                    setPromoTermsAccepted(false);
                    onApplyPromoCode?.("");
                  }}
                  className="shrink-0 cursor-pointer hover:bg-black hover:text-white"
                >
                  Remove
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  onClick={applyCode}
                  disabled={!promoInput.trim() || promoChecking}
                  className="shrink-0 cursor-pointer"
                >
                  {promoChecking ? <Loader2 className="h-4 w-4 animate-spin" /> : "Apply"}
                </Button>
              )}
            </div>
            {activePromotion && promoInput === promoCode && (
              <p className="mt-2 text-base text-red-600 italic">
                *Promotion Applied* — {activePromotion.title}
              </p>
            )}
            {promoProblem && promoInput === promoCode && (
              <p className="mt-2 text-base text-gray-600">{promoProblem}</p>
            )}
          </div>

          <div className="space-y-6">
            <div>
              <Label htmlFor="paymentMethod" className="text-base font-medium">
                Payment Method
              </Label>
              <Select
                value={paymentMethod}
                onValueChange={handlePaymentMethodChange}
              >
                <SelectTrigger
                  id="paymentMethod"
                  className={`mt-2 w-full border rounded-md ${
                    getErrorMessage("paymentMethod")
                      ? "border-red-500"
                      : "border-gray-200"
                  }`}
                >
                  <SelectValue placeholder="Select payment method" />
                </SelectTrigger>
                <SelectContent className="bg-white border-gray-300">
                  <SelectItem
                    value="none"
                    className="hover:bg-gray-700 hover:text-white cursor-pointer"
                  >
                    None
                  </SelectItem>
                  <SelectItem
                    value="stripe"
                    className="hover:bg-gray-700 hover:text-white cursor-pointer"
                  >
                    Stripe (Card or Bank Account)
                  </SelectItem>
                  {/* <SelectItem value="paypal" className="hover:bg-gray-100">
                    PayPal
                  </SelectItem>
                  <SelectItem value="zelle" className="hover:bg-gray-100">
                    Zelle
                  </SelectItem>
                  <SelectItem value="bitcoin" className="hover:bg-gray-100">
                    Bitcoin
                  </SelectItem> */}
                </SelectContent>
              </Select>
              {getErrorMessage("paymentMethod") && (
                <p className="text-xs text-red-500 mt-1">
                  {getErrorMessage("paymentMethod")}
                </p>
              )}
            </div>

            {paymentMethod === "stripe" && (
              <div className="mt-4">
                {paymentIntentId && paymentOutcome ? (
                  <div className="space-y-2">
                    <PaymentSuccessCard
                      outcome={paymentOutcome}
                      amount={Number(paymentDetails.amount) || 0}
                      reference="Consultation fee"
                    />
                    <p className="text-sm text-center text-gray-600">
                      You can now submit your project request.
                    </p>
                  </div>
                ) : paymentIntentId ? (
                  <div className="p-6 bg-green-50 border border-green-200 rounded-xl flex flex-col items-center text-center">
                    <CheckCircle2 className="w-12 h-12 text-green-500 mb-2" />
                    <h4 className="text-lg font-semibold text-green-800">
                      Payment Successful
                    </h4>
                    <p className="text-base text-green-600 mt-1">
                      Consultation fee of ${paymentDetails.amount} has been
                      paid. You can now submit your project request.
                    </p>
                    <div className="mt-4 text-xs text-green-700 bg-green-100 px-3 py-1 rounded-full font-mono">
                      Ref: {paymentIntentId}
                    </div>
                  </div>
                ) : !stripePromise ? (
                  <div className="p-4 bg-red-50 text-red-700 rounded-lg text-sm border border-red-200">
                    Card payments aren't configured for this site yet. Please
                    contact us at contactus@architecturesimple.com to submit
                    your project.
                  </div>
                ) : clientSecret ? (
                  <StripeConsultationForm
                    clientSecret={clientSecret}
                    amount={Number(paymentDetails.amount) || 0}
                    onSuccess={handlePaymentSuccess}
                    clientEmail={formData.email}
                    clientName={`${formData.firstName ?? ""} ${formData.lastName ?? ""}`.trim()}
                  />
                ) : isCreatingIntent ? (
                  <div className="flex flex-col items-center justify-center p-12 border border-dashed rounded-xl bg-slate-50">
                    <Loader2 className="w-8 h-8 text-blue-500 animate-spin mb-3" />
                    <p className="text-base text-slate-600">
                      Initializing secure payment...
                    </p>
                  </div>
                ) : (
                  <div className="p-4 bg-blue-50 text-blue-700 rounded-lg text-base border border-blue-100">
                    Please wait, initializing payment gateway...
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {activePromotion && (
          <div className="mt-8">
            <PromotionTermsAcknowledgement
              offer={activePromotion}
              accepted={promoTermsAccepted}
              onChange={setPromoTermsAccepted}
            />
          </div>
        )}

        {promotionError && (
          <div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 space-y-2">
            <p>{promotionError}</p>
            {!withoutPromotion && (
              <button
                type="button"
                onClick={() => {
                  setWithoutPromotion(true);
                  setPromotionError(null);
                }}
                className="underline underline-offset-2 cursor-pointer"
              >
                Submit my project without the promotion
              </button>
            )}
          </div>
        )}

        {missingFields.length > 0 && (
          <div className="mt-8 rounded-lg border border-red-200 bg-red-50 p-4">
            <p className="text-sm font-medium text-red-700">
              Please go back and complete the following before submitting:
            </p>
            <ul className="mt-2 list-disc list-inside space-y-1">
              {missingFields.map((message) => (
                <li key={message} className="text-sm text-red-600">
                  {message}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-8">
          <Button
            type="button"
            variant="outline"
            onClick={() => goToPreviousSection?.()}
            disabled={isSubmitting}
            className="cursor-pointer border-2 border-black hover:bg-gray-600 hover:border-gray-600 hover:text-white"
          >
            Previous
          </Button>
        </div>

        <div className="flex justify-center items-center mt-12">
          <ThumbprintButton
            onClick={handleSubmit}
            text={isSubmitting ? "Submitting Project..." : "Submit Project"}
            disabled={isSubmitting || termsPending}
          />
        </div>
        {termsPending && (
          <p className="mt-3 text-center text-sm text-gray-600">
            Agree to the promotion terms above to submit your project.
          </p>
        )}
      </div>
    </div>
  );
}
