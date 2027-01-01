import PaymentIncidents from "./pages/Payment/PaymentIncidents";
import AuditLogs, { AuditDetail } from "./pages/AuditLogs/AuditLogs";
import FinanceOverview from "./pages/Payment/FinanceOverview";
import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { Toaster } from "react-hot-toast";

// Hooks
import { ProtectedPage, AuthorizedLanding } from "./components/RBAC/RouteProtection";
import { useAuth } from "./hooks/useAuth";

// Components
import Layout from "./layout/DashboardLayout/Layout";
import Dashboard from "./pages/Dashboard/Dashboard";
import Homepage from "./pages/Homepage/Homepage";
import PublicPolicy from "./pages/PublicPolicy/PublicPolicy";
import { PUBLIC_POLICIES } from "./pages/PublicPolicy/policyConfig";
import HomepageAdmin, { HomepageEnquiryInbox } from "./pages/HomepageAdmin/HomepageAdmin";
import Users from "./pages/Users/Users";
import UserDetail from "./pages/Users/UserDetail";
import Login from "./pages/Auth/Login/Login";
import AddLocation from "./pages/Location/Location";
import { ForgotPassword } from "./pages/Auth/ForgotPassword/ForgotPassword";
import { ResetPassword } from "./pages/Auth/ResetPassword/ResetPassword";
import LocationList from "./pages/Location/LocationList";
import ThemeSettings from "./pages/Theme/ThemeSetting";
import Agents from "./pages/Users/Agent";
import ResearchRequests from "./pages/FamilyTree/Research/ResearchRequests";
import ResearchRequestDetail from "./pages/FamilyTree/Research/ResearchRequestDetail";
import ResearchRefunds from "./pages/FamilyTree/Research/ResearchRefunds";
import ResearchPricing from "./pages/FamilyTree/Research/ResearchPricing";
import AllFamilyTrees from "./pages/FamilyTree/Trees/AllFamilyTrees";
import FamilyTreeDetail from "./pages/FamilyTree/Trees/FamilyTreeDetail";
import AgentDetail from "./pages/Users/AgentDetail";
import LocationDetail from "./pages/Location/EditLocationForm";
import AddState from "./pages/Location/State/AddState";
import AddCity from "./pages/Location/City/AddCity";
import ManageProduct from "./pages/Product/ManageProduct";
import ManageService from "./pages/Service/ManageService";
import AddServicePage from "./pages/Service/AddServicePage";
import ServiceDetail from "./pages/Service/ServiceDetail";
import ManageCategory from "./pages/Category/ManageCategory";
import ManagePackage from "./pages/Package/ManagePackage";
import AddPackagePage from "./pages/Package/AddPackagePage";
import PackageDetail from "./pages/Package/PackageDetail";
import ManageTier from "./pages/Tier/ManageTier";
import TierDetail from "./pages/Tier/TierDetail";
import ManageItems from "./pages/Item/ManageItems";
import BookingList from "./pages/Booking/BookingList";
import BookingDetail from "./pages/Booking/BookingDetail";
import BookingReviewQueue from "./pages/Booking/BookingReviewQueue";
import CoordinatorSelectionSettings from "./pages/Booking/CoordinatorSelectionSettings";
import ManagePolicy from "./pages/Policy/ManagePolicy";
import ManageBanner from "./pages/Banner/ManageBanner";
import ManageCoupon from "./pages/Coupon/ManageCoupon";
import ManageFAQ from "./pages/FAQ/ManageFAQ";
import ManageQueryReason from "./pages/QueryReason/ManageQueryReason";
import TaxManagement from "./pages/TaxManagement/TaxManagement";
import ManagePermissions from "./pages/RBAC/Permissions/ManagePermissions";
import ManageRoles from "./pages/RBAC/Roles/ManageRoles";
import ManageAdminUsers from "./pages/RBAC/AdminUsers/ManageAdminUsers";
import ManageAdminApplications from "./pages/RBAC/AdminApplications/ManageAdminApplications";
import ManageReview from "./pages/Review/ManageReview";
import ManageQuery from "./pages/Query/ManageQuery";
import AllNotifications from "./pages/Notification/AllNotifications";
import ManageNotificationTemplates from "./pages/Notification/ManageNotificationTemplates";
import Refunds, { RefundDetail } from "./pages/Payment/Refunds";
import BookingPayments from "./pages/Payment/BookingPayments";
import WalletTransactions, { WalletTransactionDetail } from "./pages/Payment/WalletTransactions";
import Wallets, { WalletDetail } from "./pages/Payment/Wallets";
import WithdrawalDetail from "./pages/Payment/WithdrawalDetail";
import ManagePayment from "./pages/Payment/ManagePayment";

// Keep old homepage bookmarks working, including query parameters and anchors.
function LegacyHomeRedirect() {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: "/", search, hash }} replace />;
}

function App() {
  const { token, role } = useAuth();

  const getAuth = () => {
    return token && role?.toUpperCase() === "ADMIN";
  };

  return (
    <Router>
      <Toaster
        position="top-right"
        reverseOrder={false}
        containerStyle={{
          zIndex: 99999,
        }}
        toastOptions={{
          // Default Success Styling
          success: {
            style: {
              background: "#ECFDF5", // Light Green
              color: "#065F46", // Dark Green
              border: "1px solid #10B981",
            },
          },
          // Default Error Styling
          error: {
            style: {
              background: "#FEF2F2", // Light Red
              color: "#991B1B", // Dark Red
              border: "1px solid #EF4444",
            },
          },
        }}
      />

      <Routes>
        {/* Public Routes */}
        <Route path="/" element={<Homepage />} />
        <Route path="/home" element={<LegacyHomeRedirect />} />
        {PUBLIC_POLICIES.map((policy) => (
          <Route key={policy.type} path={policy.href} element={<PublicPolicy policy={policy} />} />
        ))}
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        {/* Protected Group */}
        <Route element={getAuth() ? <Layout /> : <Navigate to="/login" replace />}>
          <Route path="/admin" element={<AuthorizedLanding />} />
          <Route
            path="/homepage-management"
            element={
              <ProtectedPage path="/homepage-management">
                <HomepageAdmin />
              </ProtectedPage>
            }
          />
          <Route
            path="/homepage-management/enquiries"
            element={
              <ProtectedPage path="/homepage-management/enquiries">
                <HomepageEnquiryInbox />
              </ProtectedPage>
            }
          />
          <Route
            path="/dashboard"
            element={
              <ProtectedPage path="/dashboard">
                <Dashboard />
              </ProtectedPage>
            }
          />
          <Route
            path="/users"
            element={
              <ProtectedPage path="/users">
                <Users />
              </ProtectedPage>
            }
          />
          <Route
            path="/coordinators"
            element={
              <ProtectedPage path="/coordinators">
                <Agents />
              </ProtectedPage>
            }
          />
          <Route
            path="/coordinators/:id"
            element={
              <ProtectedPage path="/coordinators/:id">
                <AgentDetail />
              </ProtectedPage>
            }
          />
          {/* Family Tree Management */}
          <Route
            path="/family-tree"
            element={
              <AuthorizedLanding
                candidates={[
                  "/family-tree/trees",
                  "/family-tree/research-requests",
                  "/family-tree/research-refunds",
                  "/family-tree/research-pricing",
                ]}
              />
            }
          />
          <Route
            path="/family-tree/trees"
            element={
              <ProtectedPage path="/family-tree/trees">
                <AllFamilyTrees />
              </ProtectedPage>
            }
          />
          <Route
            path="/family-tree/trees/:treeOwnerId"
            element={
              <ProtectedPage path="/family-tree/trees/:treeOwnerId">
                <FamilyTreeDetail />
              </ProtectedPage>
            }
          />
          {/* Family Research Management */}
          <Route
            path="/family-tree/research-requests"
            element={
              <ProtectedPage path="/family-tree/research-requests">
                <ResearchRequests />
              </ProtectedPage>
            }
          />
          <Route
            path="/family-tree/research-requests/:requestId"
            element={
              <ProtectedPage path="/family-tree/research-requests/:requestId">
                <ResearchRequestDetail />
              </ProtectedPage>
            }
          />
          <Route
            path="/family-tree/research-refunds"
            element={
              <ProtectedPage path="/family-tree/research-refunds">
                <ResearchRefunds />
              </ProtectedPage>
            }
          />
          <Route
            path="/family-tree/research-pricing"
            element={
              <ProtectedPage path="/family-tree/research-pricing">
                <ResearchPricing />
              </ProtectedPage>
            }
          />
          <Route
            path="/users/:id"
            element={
              <ProtectedPage path="/users/:id">
                <UserDetail />
              </ProtectedPage>
            }
          />
          <Route
            path="/bookings"
            element={
              <ProtectedPage path="/bookings">
                <BookingList />
              </ProtectedPage>
            }
          />
          <Route
            path="/bookings/review"
            element={
              <ProtectedPage path="/bookings/review">
                <BookingReviewQueue />
              </ProtectedPage>
            }
          />
          <Route
            path="/bookings/settings"
            element={
              <ProtectedPage path="/bookings/settings">
                <CoordinatorSelectionSettings />
              </ProtectedPage>
            }
          />
          <Route
            path="/booking/:id"
            element={
              <ProtectedPage path="/booking/:id">
                <BookingDetail />
              </ProtectedPage>
            }
          />
          <Route
            path="/theme-setting"
            element={
              <ProtectedPage path="/theme-setting">
                <ThemeSettings />
              </ProtectedPage>
            }
          />
          <Route path="/roles" element={<Navigate to="/rbac/roles" replace />} />
          <Route
            path="/services"
            element={
              <ProtectedPage path="/services">
                <ManageService />
              </ProtectedPage>
            }
          />
          <Route
            path="/services/add"
            element={
              <ProtectedPage path="/services/add">
                <AddServicePage />
              </ProtectedPage>
            }
          />
          <Route
            path="/services/:id"
            element={
              <ProtectedPage path="/services/:id">
                <ServiceDetail />
              </ProtectedPage>
            }
          />
          <Route
            path="/locations/add"
            element={
              <ProtectedPage path="/locations/add">
                <AddLocation />
              </ProtectedPage>
            }
          />
          <Route
            path="/locations/:id"
            element={
              <ProtectedPage path="/locations/:id">
                <LocationDetail />
              </ProtectedPage>
            }
          />
          <Route
            path="/locations"
            element={
              <ProtectedPage path="/locations">
                <LocationList />
              </ProtectedPage>
            }
          />
          <Route
            path="/cities"
            element={
              <ProtectedPage path="/cities">
                <AddCity />
              </ProtectedPage>
            }
          />
          <Route
            path="/states"
            element={
              <ProtectedPage path="/states">
                <AddState />
              </ProtectedPage>
            }
          />
          <Route
            path="/products"
            element={
              <ProtectedPage path="/products">
                <ManageProduct />
              </ProtectedPage>
            }
          />
          <Route
            path="/items"
            element={
              <ProtectedPage path="/items">
                <ManageItems />
              </ProtectedPage>
            }
          />
          <Route
            path="/categories"
            element={
              <ProtectedPage path="/categories">
                <ManageCategory />
              </ProtectedPage>
            }
          />
          <Route
            path="/packages"
            element={
              <ProtectedPage path="/packages">
                <ManagePackage />
              </ProtectedPage>
            }
          />
          <Route
            path="/packages/add"
            element={
              <ProtectedPage path="/packages/add">
                <AddPackagePage />
              </ProtectedPage>
            }
          />
          <Route
            path="/packages/:id"
            element={
              <ProtectedPage path="/packages/:id">
                <PackageDetail />
              </ProtectedPage>
            }
          />
          <Route
            path="/tiers"
            element={
              <ProtectedPage path="/tiers">
                <ManageTier />
              </ProtectedPage>
            }
          />
          <Route
            path="/tiers/:id"
            element={
              <ProtectedPage path="/tiers/:id">
                <TierDetail />
              </ProtectedPage>
            }
          />
          <Route path="/agents" element={<Navigate to="/coordinators" replace />} />
          <Route
            path="/policy"
            element={
              <ProtectedPage path="/policy">
                <ManagePolicy />
              </ProtectedPage>
            }
          />
          <Route
            path="/banner"
            element={
              <ProtectedPage path="/banner">
                <ManageBanner />
              </ProtectedPage>
            }
          />
          <Route
            path="/coupons"
            element={
              <ProtectedPage path="/coupons">
                <ManageCoupon />
              </ProtectedPage>
            }
          />
          <Route
            path="/faq"
            element={
              <ProtectedPage path="/faq">
                <ManageFAQ />
              </ProtectedPage>
            }
          />
          <Route
            path="/query-reason"
            element={
              <ProtectedPage path="/query-reason">
                <ManageQueryReason />
              </ProtectedPage>
            }
          />
          <Route
            path="/tax-management"
            element={
              <ProtectedPage path="/tax-management">
                <TaxManagement />
              </ProtectedPage>
            }
          />
          <Route
            path="/manage-reviews"
            element={
              <ProtectedPage path="/manage-reviews">
                <ManageReview />
              </ProtectedPage>
            }
          />
          <Route
            path="/queries"
            element={
              <ProtectedPage path="/queries">
                <ManageQuery />
              </ProtectedPage>
            }
          />
          <Route
            path="/notifications"
            element={
              <ProtectedPage path="/notifications">
                <AllNotifications />
              </ProtectedPage>
            }
          />
          <Route
            path="/notifications/templates"
            element={
              <ProtectedPage path="/notifications/templates">
                <ManageNotificationTemplates />
              </ProtectedPage>
            }
          />
          <Route
            path="/audit-logs"
            element={
              <ProtectedPage path="/audit-logs">
                <AuditLogs />
              </ProtectedPage>
            }
          />
          <Route
            path="/audit-logs/:id"
            element={
              <ProtectedPage path="/audit-logs/:id">
                <AuditDetail />
              </ProtectedPage>
            }
          />
          <Route
            path="/rbac/permissions"
            element={
              <ProtectedPage path="/rbac/permissions">
                <ManagePermissions />
              </ProtectedPage>
            }
          />
          <Route
            path="/rbac/applications"
            element={
              <ProtectedPage path="/rbac/applications">
                <ManageAdminApplications />
              </ProtectedPage>
            }
          />
          <Route
            path="/rbac/roles"
            element={
              <ProtectedPage path="/rbac/roles">
                <ManageRoles />
              </ProtectedPage>
            }
          />
          <Route
            path="/rbac/users"
            element={
              <ProtectedPage path="/rbac/users">
                <ManageAdminUsers />
              </ProtectedPage>
            }
          />
          <Route
            path="/payments"
            element={
              <AuthorizedLanding
                candidates={[
                  "/payments/overview",
                  "/payments/bookings",
                  "/payments/wallets",
                  "/payments/transactions",
                  "/payments/withdrawals",
                  "/payments/refunds",
                  "/payments/incidents",
                ]}
              />
            }
          />
          <Route
            path="/payments/overview"
            element={
              <ProtectedPage path="/payments/overview">
                <FinanceOverview />
              </ProtectedPage>
            }
          />
          <Route
            path="/payments/incidents"
            element={
              <ProtectedPage path="/payments/incidents">
                <PaymentIncidents />
              </ProtectedPage>
            }
          />
          <Route
            path="/payments/refunds"
            element={
              <ProtectedPage path="/payments/refunds">
                <Refunds />
              </ProtectedPage>
            }
          />
          <Route
            path="/payments/refunds/:id"
            element={
              <ProtectedPage path="/payments/refunds/:id">
                <RefundDetail />
              </ProtectedPage>
            }
          />
          <Route
            path="/payments/bookings"
            element={
              <ProtectedPage path="/payments/bookings">
                <BookingPayments />
              </ProtectedPage>
            }
          />
          <Route
            path="/payments/transactions"
            element={
              <ProtectedPage path="/payments/transactions">
                <WalletTransactions />
              </ProtectedPage>
            }
          />
          <Route
            path="/payments/transactions/:id"
            element={
              <ProtectedPage path="/payments/transactions/:id">
                <WalletTransactionDetail />
              </ProtectedPage>
            }
          />
          <Route
            path="/payments/wallets"
            element={
              <ProtectedPage path="/payments/wallets">
                <Wallets />
              </ProtectedPage>
            }
          />
          <Route
            path="/payments/wallets/:id"
            element={
              <ProtectedPage path="/payments/wallets/:id">
                <WalletDetail />
              </ProtectedPage>
            }
          />
          <Route
            path="/payments/withdrawals"
            element={
              <ProtectedPage path="/payments/withdrawals">
                <ManagePayment />
              </ProtectedPage>
            }
          />
          <Route
            path="/payments/withdrawals/:id"
            element={
              <ProtectedPage path="/payments/withdrawals/:id">
                <WithdrawalDetail />
              </ProtectedPage>
            }
          />
        </Route>

        {/* Global Redirect */}
        <Route path="*" element={<Navigate to={getAuth() ? "/admin" : "/login"} replace />} />
      </Routes>
    </Router>
  );
}

export default App;
