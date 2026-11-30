import { createBrowserRouter, Navigate } from "react-router-dom";
import React, { Suspense } from "react";
import { lazyWithReload } from "@/utils/lazyWithReload";
import App from "../App";
import { Loader2 } from "lucide-react";

// Lazy load page components
const Home = lazyWithReload(() => import("../pages/Home"));
const About = lazyWithReload(() => import("../pages/About"));
const Contact = lazyWithReload(() => import("../pages/Contact"));
const NotFound = lazyWithReload(() => import("../pages/NotFound"));
const AdminDashboard = lazyWithReload(() => import("@/pages/Admin/AdminDashboard"));
const Login = lazyWithReload(() => import("@/pages/Login"));
const Signup = lazyWithReload(() => import("@/pages/Signup"));
const Services = lazyWithReload(() => import("@/pages/Services"));
// Newsfeed and World Project were replaced by From the Studio and Shop. Their
// pages are left in the codebase, unrouted, so they can be restored.
const Shop = lazyWithReload(() => import("@/pages/Shop"));
const ShopProduct = lazyWithReload(() => import("@/pages/ShopProduct"));
const FromTheStudio = lazyWithReload(() => import("@/pages/FromTheStudio"));
const Cart = lazyWithReload(() => import("@/pages/Cart"));
const ShopOrderPage = lazyWithReload(() => import("@/pages/ShopOrderPage"));
const NewProject = lazyWithReload(() => import("@/pages/NewProject"));
const Portfolio = lazyWithReload(() => import("@/pages/Portfolio"));
const Terms = lazyWithReload(() => import("@/pages/Terms"));
const Privacy = lazyWithReload(() => import("@/pages/Privacy"));
const MediaCopyright = lazyWithReload(() => import("@/pages/MediaCopyright"));
const DashboardLayout = lazyWithReload(() => import("@/Layout/DashboardLayout"));
const Dashboard = lazyWithReload(() => import("@/pages/Dashboard/Dashboard"));
const AdminLayout = lazyWithReload(() => import("@/Layout/AdminLayout"));
const NewProposal = lazyWithReload(() => import("@/pages/Dashboard/NewProposal"));
const ProfileSettings = lazyWithReload(() =>
  import("@/pages/ProfileSettings").then((module) => ({
    default: module.ProfileSettings,
  })),
);
const Media = lazyWithReload(() => import("@/pages/Dashboard/Media"));
const Promotions = lazyWithReload(() => import("@/pages/Dashboard/Promotions"));
const PromotionEditor = lazyWithReload(() => import("@/pages/Dashboard/PromotionEditor"));
const OfferDetails = lazyWithReload(() => import("@/pages/OfferDetails"));
const Financials = lazyWithReload(() => import("@/pages/Dashboard/Financials"));
const ReceiptOpener = lazyWithReload(() => import("@/pages/Dashboard/ReceiptOpener"));
const ForgotPassword = lazyWithReload(() => import("@/pages/ForgotPassword"));
const ResetPassword = lazyWithReload(() => import("@/pages/ResetPassword"));
const CreatePassword = lazyWithReload(() => import("@/pages/CreatePassword"));
const WorldProjectDetails = lazyWithReload(() => import("@/pages/WorldProjectDetails"));
const VerifyEmail = lazyWithReload(() => import("@/pages/VerifyEmail"));
const MeetingJoin = lazyWithReload(() => import("@/pages/MeetingJoin"));
const UserDashboard = lazyWithReload(() => import("@/pages/UserDashboard"));
const Employees = lazyWithReload(() => import("@/pages/Dashboard/Employees"));
const NewDynamicProposalPage = lazyWithReload(
  () => import("@/pages/Dashboard/NewDynamicProposal"),
);
const Proposals = lazyWithReload(() => import("@/pages/Dashboard/Proposals"));
const NewInquiryPage = lazyWithReload(() => import("@/pages/Dashboard/NewInquiries"));
const NewInquiriesListPage = lazyWithReload(
  () => import("@/pages/Dashboard/NewInquiriesList"),
);
const TimecardsPage = lazyWithReload(() => import("@/pages/Dashboard/TimecardsPage"));
const MyTimecard = lazyWithReload(() => import("@/pages/Dashboard/MyTimecard"));
const Teams = lazyWithReload(() => import("@/pages/Dashboard/Teams"));
const RefundRequests = lazyWithReload(() => import("@/pages/Dashboard/RefundRequests"));
const ConsultationRefunds = lazyWithReload(
  () => import("@/pages/Dashboard/ConsultationRefunds"),
);
const ClientUsers = lazyWithReload(() => import("@/pages/Dashboard/ClientUsers"));
const AdjustRates = lazyWithReload(() => import("@/pages/Dashboard/AdjustRates"));
const ArchivedProjects = lazyWithReload(
  () => import("@/pages/Dashboard/ArchivedProjects"),
);

// Loading component for Suspense
const PageLoader = () => (
  <div className="flex items-center justify-center min-h-[60vh]">
    <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
  </div>
);

const SuspenseWrapper = ({ children }: { children: React.ReactNode }) => (
  <Suspense fallback={<PageLoader />}>{children}</Suspense>
);

const routes = createBrowserRouter([
  {
    path: "/",
    element: <App />,
    children: [
      {
        path: "/",
        element: (
          <SuspenseWrapper>
            <Home />
          </SuspenseWrapper>
        ),
      },
      {
        path: "/shop",
        element: (
          <SuspenseWrapper>
            <Shop />
          </SuspenseWrapper>
        ),
      },
      {
        path: "/shop/:slug",
        element: (
          <SuspenseWrapper>
            <ShopProduct />
          </SuspenseWrapper>
        ),
      },
      {
        // Before /shop/:slug only for readability; the static segment wins anyway.
        path: "/shop/order/:id",
        element: (
          <SuspenseWrapper>
            <ShopOrderPage />
          </SuspenseWrapper>
        ),
      },
      {
        path: "/cart",
        element: (
          <SuspenseWrapper>
            <Cart />
          </SuspenseWrapper>
        ),
      },
      {
        path: "/from-the-studio",
        element: (
          <SuspenseWrapper>
            <FromTheStudio />
          </SuspenseWrapper>
        ),
      },
      // Old links and bookmarks land on the sections that replaced them.
      { path: "/newsFeed", element: <Navigate to="/from-the-studio" replace /> },
      { path: "/newsFeed/:id", element: <Navigate to="/from-the-studio" replace /> },
      { path: "/world-project", element: <Navigate to="/shop" replace /> },
      {
        // Still the detail page for Portfolio items, so it stays.
        path: "/world-project/:id",
        element: (
          <SuspenseWrapper>
            <WorldProjectDetails />
          </SuspenseWrapper>
        ),
      },
      {
        path: "/offers/:code",
        element: (
          <SuspenseWrapper>
            <OfferDetails />
          </SuspenseWrapper>
        ),
      },
      {
        path: "/new-project",
        element: (
          <SuspenseWrapper>
            <NewProject />
          </SuspenseWrapper>
        ),
      },
      {
        path: "/portfolio",
        element: (
          <SuspenseWrapper>
            <Portfolio />
          </SuspenseWrapper>
        ),
      },
      {
        path: "/about",
        element: (
          <SuspenseWrapper>
            <About />
          </SuspenseWrapper>
        ),
      },
      {
        path: "/contact",
        element: (
          <SuspenseWrapper>
            <Contact />
          </SuspenseWrapper>
        ),
      },
      {
        path: "/services",
        element: (
          <SuspenseWrapper>
            <Services />
          </SuspenseWrapper>
        ),
      },
      {
        path: "/terms",
        element: (
          <SuspenseWrapper>
            <Terms />
          </SuspenseWrapper>
        ),
      },
      {
        path: "/privacy",
        element: (
          <SuspenseWrapper>
            <Privacy />
          </SuspenseWrapper>
        ),
      },
      {
        path: "/media-copyright",
        element: (
          <SuspenseWrapper>
            <MediaCopyright />
          </SuspenseWrapper>
        ),
      },
      {
        path: "/login",
        element: (
          <SuspenseWrapper>
            <Login />
          </SuspenseWrapper>
        ),
      },
      {
        path: "/signup",
        element: (
          <SuspenseWrapper>
            <Signup />
          </SuspenseWrapper>
        ),
      },
      {
        path: "/forgotPassword",
        element: (
          <SuspenseWrapper>
            <ForgotPassword />
          </SuspenseWrapper>
        ),
      },
      {
        path: "/resetPassword",
        element: (
          <SuspenseWrapper>
            <ResetPassword />
          </SuspenseWrapper>
        ),
      },
      {
        // Where the welcome email's setup link lands a new staff member.
        path: "/create-password",
        element: (
          <SuspenseWrapper>
            <CreatePassword />
          </SuspenseWrapper>
        ),
      },
      {
        path: "/verify-email",
        element: (
          <SuspenseWrapper>
            <VerifyEmail />
          </SuspenseWrapper>
        ),
      },
      {
        path: "/meetings/:id/join",
        element: (
          <SuspenseWrapper>
            <MeetingJoin />
          </SuspenseWrapper>
        ),
      },
      {
        path: "/profile-settings",
        element: (
          <SuspenseWrapper>
            <ProfileSettings />
          </SuspenseWrapper>
        ),
      },
      {
        path: "/user-dashboard",
        element: (
          <SuspenseWrapper>
            <UserDashboard />
          </SuspenseWrapper>
        ),
      },
    ],
  },
  {
    path: "/dashboard",
    element: (
      <SuspenseWrapper>
        <DashboardLayout />
      </SuspenseWrapper>
    ),
    children: [
      {
        path: "",
        element: (
          <SuspenseWrapper>
            <Dashboard />
          </SuspenseWrapper>
        ),
      },
      {
        path: "new-proposal",
        element: (
          <SuspenseWrapper>
            <NewProposal />
          </SuspenseWrapper>
        ),
      },
      {
        path: "new-inquiries",
        element: (
          <SuspenseWrapper>
            <NewInquiryPage />
          </SuspenseWrapper>
        ),
      },
      {
        path: "new-inquiries-list",
        element: (
          <SuspenseWrapper>
            <NewInquiriesListPage />
          </SuspenseWrapper>
        ),
      },
      {
        path: "new-proposal/:id",
        element: (
          <SuspenseWrapper>
            <NewDynamicProposalPage />
          </SuspenseWrapper>
        ),
      },
      {
        path: "media",
        element: (
          <SuspenseWrapper>
            <Media />
          </SuspenseWrapper>
        ),
      },
      {
        path: "media/promotions",
        element: (
          <SuspenseWrapper>
            <Promotions />
          </SuspenseWrapper>
        ),
      },
      {
        path: "media/promotions/:id",
        element: (
          <SuspenseWrapper>
            <PromotionEditor />
          </SuspenseWrapper>
        ),
      },
      {
        path: "financials",
        element: (
          <SuspenseWrapper>
            <Financials />
          </SuspenseWrapper>
        ),
      },
      {
        // Receipt links in the Financial Log land here.
        path: "financials/receipts/:id",
        element: (
          <SuspenseWrapper>
            <ReceiptOpener />
          </SuspenseWrapper>
        ),
      },
      {
        path: "employees",
        element: (
          <SuspenseWrapper>
            <Employees />
          </SuspenseWrapper>
        ),
      },
      {
        path: "proposals",
        element: (
          <SuspenseWrapper>
            <Proposals />
          </SuspenseWrapper>
        ),
      },
      {
        path: "timecards",
        element: (
          <SuspenseWrapper>
            <TimecardsPage />
          </SuspenseWrapper>
        ),
      },
      {
        // The employee's own card, opened from a rejection notification. Not
        // owned by any dashboard section â€” see MyTimecard for why.
        path: "my-timecard/:timecardId",
        element: (
          <SuspenseWrapper>
            <MyTimecard />
          </SuspenseWrapper>
        ),
      },
      {
        path: "teams",
        element: (
          <SuspenseWrapper>
            <Teams />
          </SuspenseWrapper>
        ),
      },
      {
        path: "refund-requests",
        element: (
          <SuspenseWrapper>
            <RefundRequests />
          </SuspenseWrapper>
        ),
      },
      {
        path: "consultation-refunds",
        element: (
          <SuspenseWrapper>
            <ConsultationRefunds />
          </SuspenseWrapper>
        ),
      },
      {
        path: "client-users",
        element: (
          <SuspenseWrapper>
            <ClientUsers />
          </SuspenseWrapper>
        ),
      },
      {
        path: "adjust-rates",
        element: (
          <SuspenseWrapper>
            <AdjustRates />
          </SuspenseWrapper>
        ),
      },
      {
        path: "archived-projects",
        element: (
          <SuspenseWrapper>
            <ArchivedProjects />
          </SuspenseWrapper>
        ),
      },
    ],
  },
  {
    path: "/admin",
    element: (
      <SuspenseWrapper>
        <AdminLayout />
      </SuspenseWrapper>
    ),
    children: [
      {
        path: "",
        element: (
          <SuspenseWrapper>
            <AdminDashboard />
          </SuspenseWrapper>
        ),
      },
    ],
  },
  {
    path: "*",
    element: (
      <SuspenseWrapper>
        <NotFound />
      </SuspenseWrapper>
    ),
  },
]);

export default routes;
