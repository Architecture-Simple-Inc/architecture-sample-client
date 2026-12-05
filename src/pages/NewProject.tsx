import HeroSocialMedia from "@/components/homeComponent/HeroSocialMedia";
import BeginNewProjectSection from "@/components/New project/TabItem/BeginNewProjectSection";
import ClientInfoSection from "@/components/New project/TabItem/ClientInfoSection";
import ConfirmationPage from "@/components/New project/TabItem/ConfirmationPage";
import ProjectDetailsSection from "@/components/New project/TabItem/ProjectDetailsSection";
import ReviewConfirmSection from "@/components/New project/TabItem/ReviewConfirmSection";
import ScheduleAppointmentSection from "@/components/New project/TabItem/ScheduleAppointmentSection";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useGetOfferDetailsQuery } from "@/redux/api/promotionApi";
import NewProjectPromotionBanner from "@/components/promotions/NewProjectPromotionBanner";
import { useAppSelector } from "@/hooks/useRedux";
import { selectCurrentUser } from "@/redux/features/auth/authSlice";

const sections = [
  "1. Service Details",
  "2. Client Details",
  "3. Project Details",
  "4. Schedule Appointment",
  "5. Review & Confirm",
];

function NewProject() {
  // Arriving through a promotion: /new-project?promo=FOUNDING20, or a code
  // typed in at Review & Confirm, which sets the same parameter. The offer is
  // re-read from the server, so a closed or unknown code is shown as such
  // rather than trusted.
  const [searchParams, setSearchParams] = useSearchParams();
  const promoCode = searchParams.get("promo")?.trim().toUpperCase() || "";
  const {
    currentData: lookedUpOffer,
    isError: lookupFailed,
    isFetching: promoChecking,
    refetch: refetchPromoOffer,
  } = useGetOfferDetailsQuery(promoCode, { skip: !promoCode });
  // With the code removed the lookup is skipped, but the hook would still hand
  // back the last offer it loaded; nothing applies until a code is entered
  // again (typed in, or the homepage card's button).
  const promoOffer = promoCode ? lookedUpOffer : undefined;
  const promoNotFound = !!promoCode && lookupFailed;
  const applyPromoCode = (code: string) => {
    const next = new URLSearchParams(searchParams);
    const clean = code.trim().toUpperCase();
    if (clean) next.set("promo", clean);
    else next.delete("promo");
    setSearchParams(next, { replace: true });
  };
  const openPromotion =
    promoOffer?.isOpen && promoOffer.type === "ARCHITECTURAL" ? promoOffer : null;
  const [activeSection, setActiveSection] = useState(0);
  const [formData, setFormData] = useState({
    // Client Information
    firstName: "",
    middleInitial: "",
    lastName: "",
    email: "",
    phone: "",
    alternatePhone: "",
    // `address` is the key ClientInfoSection and the payload builder use for
    // the client's street address; `streetAddress` below is the legacy name.
    address: "",
    streetAddress: "",
    aptSuiteUnit: "",
    city: "",
    state: "",
    zipCode: "",
    country: "",
    occupation: "",
    companyName: "",
    referralSource: "",
    previousProjects: "",
    additionalComments: "",

    // Project Details
    projectName: "",
    projectStreetAddress: "",
    projectAptSuiteUnit: "",
    projectCity: "",
    projectState: "",
    projectZipCode: "",
    projectCountry: "",
    serviceType: "",
    squareFootage: "",
    projectDescription: "",
    projectTimeline: "",
    budgetRange: "",
    budgetCurrency: "USD",
    architecturalStyle: "",
    siteConstraints: "",
    sustainabilityGoals: "",
    specialRequirements: "",

    // Appointment Details
    appointmentDate: null,
    appointmentTime: "",
    // Video call is the default — it needs no address and is what most
    // consultations are, so the calendar is the first thing on the step.
    appointmentType: "video-call",
    appointmentLocation: "",
    appointmentNotes: "",

    // In-person meeting address. Same shape as the client and project
    // addresses; only filled in when the appointment type is in-person.
    meetingStreetAddress: "",
    meetingAptSuiteUnit: "",
    meetingCity: "",
    meetingState: "",
    meetingZipCode: "",
    meetingCountry: "United States",

    // Documents
    propertyBoundarySurveyMap: null,
    additionalProjectPhotos: [],

    // Payment
    paymentMethod: "",
  });
  const [paymentSuccessful, setPaymentSuccessful] = useState(false);
  // True when the wizard was completed without a logged-in account — the
  // confirmation copy then talks about the signup invite instead of a
  // confirmed appointment.
  const [submittedAnonymously, setSubmittedAnonymously] = useState(false);
  //   const { toast } = useToast();

  const user = useAppSelector(selectCurrentUser) as any;
  // Prefill runs once. Without the guard, a later store update (e.g. saving
  // Profile Settings in another tab) would overwrite what's been typed here.
  const hasPrefilled = useRef(false);

  // The horizontal step strip and its buttons — used to keep the active step
  // scrolled into the centre on narrow screens (see the effect below).
  const tabStripRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // A signed-in client has already given us their details — at sign-up or in
  // Profile Settings — so the Client Information step starts filled in rather
  // than asking for the same thing twice. Anything they change here stays
  // local to this project request.
  useEffect(() => {
    if (!user || hasPrefilled.current) return;
    hasPrefilled.current = true;

    // Older accounts predate the split name columns; fall back to `name`.
    const nameParts = (user.name || "").trim().split(/\s+/);
    const prefill = {
      firstName: user.firstName || nameParts[0] || "",
      middleInitial: user.middleInitial || "",
      lastName: user.lastName || nameParts.slice(1).join(" ") || "",
      email: user.email || "",
      phone: user.phoneNumber || "",
      companyName: user.companyName || "",
      // ClientInfoSection and the payload builder both key off `address`.
      address: user.streetAddress || "",
      city: user.city || "",
      state: user.stateRegion || "",
      zipCode: user.zipCode || "",
      country: user.country || "",
    };

    setFormData((prev: any) => {
      const next = { ...prev };
      // Never clobber a field the user already touched, and never write an
      // empty string over an existing default (e.g. country).
      for (const [key, value] of Object.entries(prefill)) {
        if (value && !next[key]) next[key] = value;
      }
      return next;
    });
  }, [user]);

  const updateFormData = (newData: any) => {
    setFormData((prev) => ({ ...prev, ...newData }));
  };

  // const goToNextSection = () => {
  //   if (activeSection < sections.length - 1) {
  //     setActiveSection(activeSection + 1);
  //   }
  // };

  const goToPreviousSection = () => {
    if (activeSection > 0) {
      setActiveSection(activeSection - 1);
    }
  };

  // Every step change (Next, Back, or a tab click) — and the final confirmation
  // screen — lands you at the top, otherwise on a phone you're dropped into the
  // middle of the new content.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [activeSection, paymentSuccessful]);

  // Keep the current step centred in the horizontal step strip, so on a phone
  // you never have to drag the strip by hand to see which step you're on.
  useEffect(() => {
    const strip = tabStripRef.current;
    const activeTab = tabRefs.current[activeSection];
    if (!strip || !activeTab) return;

    const stripRect = strip.getBoundingClientRect();
    const tabRect = activeTab.getBoundingClientRect();
    const delta =
      tabRect.left - stripRect.left - strip.clientWidth / 2 + tabRect.width / 2;

    strip.scrollTo({ left: strip.scrollLeft + delta, behavior: "smooth" });
  }, [activeSection]);

  return (
    <div>
      {/* On desktop the panel holds a full viewport height; on mobile it flows
          to its content so a short step (e.g. step 1) doesn't leave a big empty
          band above the footer. */}
      <div className="md:min-h-screen bg-white text-foreground">
        {/* Step strip — sticks just below the app navbar. `sticky` (not
            `fixed`) so it stays in normal flow and the content below needs no
            padding hack to clear it. */}
        {/* dot-grid-surface, not bg-white: this strip is positioned (`sticky`
            + z-20) so it paints above the page's grid overlay and would show as
            a solid white band. The panels around it are unpositioned and take
            the overlay's texture, so they stay plain white here — giving them
            this class too would double the pattern. It sits at y=64, a multiple
            of the 8px tile, so the dots line up with the page. */}
        <div className="sticky top-16 dot-grid-surface z-20 border-b border-gray-50">
          <div className="max-w-4xl mx-auto px-4">
            <div ref={tabStripRef} className="overflow-x-auto scrollbar-hide">
              <div className="flex space-x-2 md:space-x-4 pt-4 pb-2">
                {sections.map((section, index) => (
                  <button
                    key={index}
                    ref={(el) => {
                      tabRefs.current[index] = el;
                    }}
                    className={`py-1 px-2 text-xs md:text-[16px] cursor-pointer font-medium whitespace-nowrap transition-colors duration-300 ease-in-out ${
                      index === activeSection
                        ? "text-primary border-b-2 border-primary"
                        : "text-gray-400 hover:text-gray-600"
                    }`}
                    onClick={() => setActiveSection(index)}
                  >
                    {section}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Content area */}
        <div className=" bg-white">
          <div className="max-w-7xl mx-auto px-4 ">
            {paymentSuccessful ? (
              <ConfirmationPage
                appointmentDate={formData.appointmentDate}
                appointmentTime={formData.appointmentTime}
                appointmentType={formData.appointmentType}
                projectName={formData.projectName}
                clientName={`${formData.firstName} ${formData.lastName}`}
                clientEmail={formData.email}
                isAnonymous={submittedAnonymously}
              />
            ) : (
              <div className="relative pt-3">
                {promoCode && (
                  <div className="mb-1">
                    <NewProjectPromotionBanner
                      code={promoCode}
                      offer={promoOffer}
                      notFound={promoNotFound}
                    />
                  </div>
                )}
                {/* Section content */}
                <div className="space-y-8">
                  {activeSection === 0 && (
                    <BeginNewProjectSection
                      formData={formData}
                      updateFormData={updateFormData}
                      goToNextSection={() => setActiveSection(1)}
                    />
                  )}
                  {activeSection === 1 && (
                    <ClientInfoSection
                      formData={formData}
                      updateFormData={updateFormData}
                      goToNextSection={() => setActiveSection(2)}
                      goToPreviousSection={goToPreviousSection}
                    />
                  )}
                  {activeSection === 2 && (
                    <ProjectDetailsSection
                      formData={formData}
                      updateFormData={updateFormData}
                      goToNextSection={() => setActiveSection(3)}
                      goToPreviousSection={goToPreviousSection}
                    />
                  )}
                  {activeSection === 3 && (
                    <ScheduleAppointmentSection
                      formData={formData}
                      updateFormData={updateFormData}
                      goToNextSection={() => setActiveSection(4)}
                      goToPreviousSection={goToPreviousSection}
                    />
                  )}
                  {activeSection === 4 && (
                    <ReviewConfirmSection
                      formData={formData}
                      updateFormData={updateFormData}
                      promotion={openPromotion}
                      onPromotionRejected={refetchPromoOffer}
                      promoCode={promoCode}
                      promoOffer={promoNotFound ? undefined : promoOffer}
                      promoNotFound={promoNotFound}
                      promoChecking={promoChecking}
                      onApplyPromoCode={applyPromoCode}
                      onPaymentSuccess={(anon?: boolean) => {
                        setSubmittedAnonymously(Boolean(anon));
                        setPaymentSuccessful(true);
                      }}
                      goToPreviousSection={goToPreviousSection}
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="mb-8 md:mb-32">
        <HeroSocialMedia />
      </div>
    </div>
  );
}

export default NewProject;
