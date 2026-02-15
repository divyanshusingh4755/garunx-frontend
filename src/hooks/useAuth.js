import { useContext } from "react";
import { AuthContext } from "../context/authContext";

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    return { token: null, role: null, login: () => {}, logout: () => {} };
  }
  return context;
};
