import { Navigate } from "react-router-dom";

// A direct URL cannot provide the verified, in-memory reset grant.
export const ResetPassword = () => <Navigate to="/forgot-password" replace />;
