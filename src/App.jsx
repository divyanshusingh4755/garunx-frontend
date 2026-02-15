import React from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";

// DHYAN DEIN: useAuth ab hooks folder se aayega
import { useAuth } from "./hooks/useAuth";

import Layout from "./layout/DashboardLayout/Layout";
import Dashboard from "./pages/Dashboard/Dashboard";
import Users from "./pages/Users/Users";
import UserDetail from "./pages/Users/UserDetail";
import Login from "./pages/Auth/Login/Login";
import AddLocation from "./pages/Location/Location";
import { ForgotPassword } from "./pages/Auth/ForgotPassword/ForgotPassword";
import { ResetPassword } from "./pages/Auth/ResetPassword/ResetPassword";
import LocationList from "./pages/Location/LocationList";

function App() {
  const { token, role } = useAuth();

  const getAuth = () => {
    return token && role?.toUpperCase() === "ADMIN";
  };

  return (
    <Router>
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
          <Route path="/users/:id" element={<UserDetail />} />
          <Route path="/bookings" element={<Dashboard />} />
          <Route path="/employees" element={<Dashboard />} />
          <Route path="/roles" element={<Dashboard />} />
          <Route path="/services" element={<Dashboard />} />
          <Route path="/location" element={<AddLocation />} />
          <Route path="/manage-location" element={<LocationList />} />
          <Route path="/agents" element={<Dashboard />} />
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
