import FinanceOverview from "./pages/Payment/FinanceOverview";
import React from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import { Toaster } from "react-hot-toast"; // 👈 Import karna mat bhulna

// Hooks
import { useAuth } from "./hooks/useAuth";

// Components
import Layout from "./layout/DashboardLayout/Layout";
import Dashboard from "./pages/Dashboard/Dashboard";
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

function App() {
  const { token, role } = useAuth();

  const getAuth = () => {
    return token && role?.toUpperCase() === "ADMIN";
  };

  return (
    <Router>
      {/* ✅ Toaster ko Routes ke BAHAR rakha hai taaki ye globally kaam kare */}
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
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />

        {/* Protected Group */}
        <Route
          element={getAuth() ? <Layout /> : <Navigate to="/login" replace />}
        >
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/users" element={<Users />} />
          <Route path="/coordinators" element={<Agents />} />
          <Route path="/coordinators/:id" element={<AgentDetail />} />
          {/* Family Tree Management */}
          <Route path="/family-tree" element={<Navigate to="/family-tree/trees" replace />} />
          <Route path="/family-tree/trees" element={<AllFamilyTrees />} />
          <Route path="/family-tree/trees/:treeOwnerId" element={<FamilyTreeDetail />} />
          {/* Family Research Management */}
          <Route path="/family-tree/research-requests" element={<ResearchRequests />} />
          <Route path="/family-tree/research-requests/:requestId" element={<ResearchRequestDetail />} />
          <Route path="/family-tree/research-refunds" element={<ResearchRefunds />} />
          <Route path="/family-tree/research-pricing" element={<ResearchPricing />} />
          <Route path="/users/:id" element={<UserDetail />} />
          <Route path="/bookings" element={<BookingList />} />
          <Route path="/booking/:id" element={<BookingDetail />} />
          <Route path="/theme-setting" element={<ThemeSettings />} />
          <Route path="/roles" element={<Dashboard />} />
          <Route path="/services" element={<ManageService />} />
          <Route path="/services/add" element={<AddServicePage />} />
          <Route path="/services/:id" element={<ServiceDetail />} />
          <Route path="/locations/add" element={<AddLocation />} />
          <Route path="/locations/:id" element={<LocationDetail />} />
          <Route path="/locations" element={<LocationList />} />
          <Route path="/cities" element={<AddCity />} />
          <Route path="/states" element={<AddState />} />
          <Route path="/products" element={<ManageProduct />} />
          <Route path="/items" element={<ManageItems />} />
          <Route path="/categories" element={<ManageCategory />} />
          <Route path="/packages" element={<ManagePackage />} />
          <Route path="/packages/add" element={<AddPackagePage />} />
          <Route path="/packages/:id" element={<PackageDetail />} />
          <Route path="/tiers" element={<ManageTier />} />
          <Route path="/tiers/:id" element={<TierDetail />} />
          <Route path="/agents" element={<Dashboard />} />
          <Route path="/policy" element={<ManagePolicy />} />
          <Route path="/banner" element={<ManageBanner />} />
          <Route path="/coupons" element={<ManageCoupon />} />
          <Route path="/faq" element={<ManageFAQ />} />
          <Route path="/query-reason" element={<ManageQueryReason />} />
          <Route path="/tax-management" element={<TaxManagement />} />
          <Route path="/manage-reviews" element={<ManageReview />} />
          <Route path="/queries" element={<ManageQuery />} />
          <Route path="/notifications" element={<AllNotifications />} />
          <Route path="/notifications/templates" element={<ManageNotificationTemplates />} />
          <Route path="/rbac/permissions" element={<ManagePermissions />} />
          <Route path="/rbac/applications" element={<ManageAdminApplications />} />
          <Route path="/rbac/roles" element={<ManageRoles />} />
          <Route path="/rbac/users" element={<ManageAdminUsers />} />
          <Route path="/payments" element={<Navigate to="/payments/overview" replace />} />
          <Route path="/payments/overview" element={<FinanceOverview />} />
          <Route path="/payments/refunds" element={<Refunds />} />
          <Route path="/payments/refunds/:id" element={<RefundDetail />} />
          <Route path="/payments/bookings" element={<BookingPayments />} />
          <Route path="/payments/transactions" element={<WalletTransactions />} />
          <Route path="/payments/transactions/:id" element={<WalletTransactionDetail />} />
          <Route path="/payments/wallets" element={<Wallets />} />
          <Route path="/payments/wallets/:id" element={<WalletDetail />} />
          <Route path="/payments/withdrawals" element={<ManagePayment />} />
          <Route path="/payments/withdrawals/:id" element={<WithdrawalDetail />} />
        </Route>

        {/* Global Redirect */}
        <Route
          path="*"
          element={
            <Navigate to={getAuth() ? "/dashboard" : "/login"} replace />
          }
        />
      </Routes>
    </Router>
  );
}

export default App;
