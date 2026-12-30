// Run with: node --experimental-vm-modules --test tests/forgot-password-auth.test.mjs
// Isolated API-contract tests: no real credentials or network requests.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createContext, SourceTextModule, SyntheticModule } from "node:vm";

const serviceSource = await readFile(
  new URL("../src/services/authServices.js", import.meta.url),
  "utf8",
);
const endpointsSource = await readFile(
  new URL("../src/api/endpoints/auth.js", import.meta.url),
  "utf8",
);

async function setup(post) {
  const calls = [];
  const messages = [];
  const context = createContext({ console });
  const axios = new SyntheticModule(
    ["default"],
    function () {
      this.setExport("default", {
        post: async (url, payload) => {
          calls.push({ url, payload: JSON.parse(JSON.stringify(payload)) });
          return post(url, payload);
        },
      });
    },
    { context },
  );
  const toast = new SyntheticModule(
    ["toast"],
    function () {
      this.setExport("toast", {
        loading: (message) => {
          messages.push(["loading", message]);
          return 1;
        },
        success: (message, options) => messages.push(["success", message, options.id]),
        error: (message, options) => messages.push(["error", message, options.id]),
      });
    },
    { context },
  );
  const endpoints = new SourceTextModule(endpointsSource, { context });
  const service = new SourceTextModule(serviceSource, { context });
  await service.link(
    (specifier) =>
      ({
        "../api/axiosInstance": axios,
        "../api/endpoints/auth": endpoints,
        "react-hot-toast": toast,
      })[specifier],
  );
  await service.evaluate();
  return { ...service.namespace, calls, messages };
}

const mockEmail = "admin@example.invalid";
const mockUserId = "1234567890abcdef12345678";
const mockOtp = "012345";
const mockPassword = "ExampleOnly9";

test("requests ADMIN code for normalized email without exposing response OTP", async () => {
  const api = await setup(async () => ({
    data: { success: true, otp: "mock-only", message: "accepted" },
  }));
  const response = await api.forgotPassword(" Admin@Example.Invalid ");
  assert.equal(response.success, true);
  assert.equal("otp" in response, false);
  assert.deepEqual(api.calls[0], {
    url: "/auth/forgot-password",
    payload: { email: mockEmail, role: "ADMIN" },
  });
  assert.deepEqual(
    api.messages.map((x) => x[0]),
    ["loading", "success"],
  );
});

test("verifies OTP as a string and accepts only a verified admin response", async () => {
  const api = await setup(async () => ({
    data: { success: true, data: { userId: mockUserId, role: "ADMIN", isResetVerified: true } },
  }));
  assert.equal((await api.verifyOtp({ email: mockEmail, otp: mockOtp })).data.userId, mockUserId);
  assert.deepEqual(api.calls[0], {
    url: "/auth/verify-otp",
    payload: { email: mockEmail, otp: mockOtp },
  });
  assert.deepEqual(
    api.messages.map((x) => x[0]),
    ["loading", "success"],
  );
});

for (const data of [
  { userId: mockUserId, role: "USER", isResetVerified: true },
  { userId: mockUserId, role: "ADMIN", isResetVerified: false },
  { role: "ADMIN", isResetVerified: true },
  { userId: "invalid", role: "ADMIN", isResetVerified: true },
  undefined,
]) {
  test("rejects OTP response without a valid verified admin identity", async () => {
    const api = await setup(async () => ({ data: { success: true, data } }));
    await assert.rejects(api.verifyOtp({ email: mockEmail, otp: mockOtp }), (e) =>
      /administrator password reset/.test(e.message),
    );
    assert.deepEqual(
      api.messages.map((x) => x[0]),
      ["loading", "error"],
    );
  });
}

test("submits only the existing backend reset fields on successful verification", async () => {
  const api = await setup(async () => ({ data: { success: true } }));
  assert.equal(
    (await api.resetPassword({ userId: mockUserId, newPassword: mockPassword })).success,
    true,
  );
  assert.deepEqual(api.calls[0], {
    url: "/auth/reset-password",
    payload: { userId: mockUserId, newPassword: mockPassword },
  });
  assert.deepEqual(
    api.messages.map((x) => x[0]),
    ["loading", "success"],
  );
});

for (const [method, args] of [
  ["forgotPassword", [mockEmail]],
  ["verifyOtp", [{ email: mockEmail, otp: mockOtp }]],
  ["resetPassword", [{ userId: mockUserId, newPassword: mockPassword }]],
]) {
  test(`${method} rejects HTTP success with success:false`, async () => {
    const api = await setup(async () => ({ data: { success: false, message: "Request failed" } }));
    await assert.rejects(api[method](...args), (e) => e.message === "Request failed");
    assert.deepEqual(
      api.messages.map((x) => x[0]),
      ["loading", "error"],
    );
  });

  test(`${method} preserves backend error message without returning sensitive response fields`, async () => {
    const api = await setup(async () => {
      throw {
        response: {
          status: 400,
          data: {
            success: false,
            message: "Request rejected",
            error: { value: "sensitive-test-data" },
          },
        },
      };
    });
    await assert.rejects(
      api[method](...args),
      (e) => e.message === "Request rejected" && !("error" in e),
    );
    assert.deepEqual(
      api.messages.map((x) => x[0]),
      ["loading", "error"],
    );
  });
}
