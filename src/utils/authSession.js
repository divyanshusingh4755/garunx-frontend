import Cookies from "js-cookie";
const options = { expires: 7, path: "/", secure: true, sameSite: "None" };
export const SESSION_EVENT = "garunx-auth-change";
export const SESSION_SIGNAL = "garunx-auth-signal";
export const readSession = () => ({
  token: Cookies.get("token") || null,
  refreshToken: Cookies.get("refreshToken") || null,
  role: Cookies.get("userRole") || null,
});
// Decode only to compare session identities; server still verifies JWT signatures.
export function sameFamily(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  try {
    const decode = (token) =>
      JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    const x = decode(a),
      y = decode(b);
    return Boolean(x.familyId && x.userId && x.familyId === y.familyId && x.userId === y.userId);
  } catch {
    return false;
  }
}
function notify() {
  window.dispatchEvent(new Event(SESSION_EVENT));
  try {
    localStorage.setItem(SESSION_SIGNAL, `${Date.now()}:${Math.random()}`);
  } catch {
    /* cookies remain authoritative */
  }
}
export function writeTokens(token, refreshToken, role) {
  if (refreshToken) Cookies.set("refreshToken", refreshToken, options);
  Cookies.set("token", token, options);
  if (role) Cookies.set("userRole", role, options);
  notify();
}
export function clearSession() {
  for (const key of ["token", "refreshToken", "userRole"]) Cookies.remove(key, { path: "/" });
  try {
    localStorage.removeItem("token");
    localStorage.removeItem("accessToken");
  } catch {
    /* storage unavailable */
  }
  notify();
}
