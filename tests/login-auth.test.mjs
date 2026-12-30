// Run with: node --experimental-vm-modules --test tests/login-auth.test.mjs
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

for (const identifier of ["admin@example.invalid", "9876543210"]) {
  test(`sends admin login identifier ${identifier} and accepts matching response`, async () => {
    const response = {
      success: true,
      accessToken: "mock-access",
      refreshToken: "mock-refresh",
      user: { role: "ADMIN" },
    };
    const api = await setup(async () => ({ data: response }));
    assert.equal(await api.loginUser(identifier, "mock-password"), response);
    assert.deepEqual(api.calls[0], {
      url: "/auth/login",
      payload: { identifier, password: "mock-password", role: "ADMIN" },
    });
    assert.deepEqual(
      api.messages.map((x) => x[0]),
      ["loading", "success"],
    );
  });
}

test("preserves backend 401 message, without success toast", async () => {
  const api = await setup(async () => {
    throw { response: { data: { success: false, message: "Invalid credentials" } } };
  });
  await assert.rejects(
    api.loginUser("admin@example.invalid", "mock-password"),
    (e) => e.message === "Invalid credentials",
  );
  assert.deepEqual(
    api.messages.map((x) => x[0]),
    ["loading", "error"],
  );
  assert.equal(api.messages[1][1], "Invalid credentials");
});

test("rejects an HTTP-success response containing success:false", async () => {
  const api = await setup(async () => ({ data: { success: false, message: "Login failed" } }));
  await assert.rejects(
    api.loginUser("admin@example.invalid", "mock-password"),
    (e) => e.message === "Login failed",
  );
  assert.deepEqual(
    api.messages.map((x) => x[0]),
    ["loading", "error"],
  );
});

for (const data of [
  { success: true, accessToken: "mock", user: { role: "ADMIN" } },
  { success: true, accessToken: "mock", refreshToken: "mock", user: { role: "USER" } },
]) {
  test("rejects missing tokens or incorrect role", async () => {
    const api = await setup(async () => ({ data }));
    await assert.rejects(api.loginUser("admin@example.invalid", "mock-password"), (e) =>
      /Invalid admin login response/.test(e.message),
    );
    assert.deepEqual(
      api.messages.map((x) => x[0]),
      ["loading", "error"],
    );
  });
}

test("accepts successful admin application without optional phone", async () => {
  const payload = {
    fullName: "Test Applicant",
    email: "applicant@example.invalid",
    password: "MockPass1",
  };
  const api = await setup(async () => ({ status: 201, data: { success: true } }));
  assert.equal((await api.submitAdminApplication(payload)).success, true);
  assert.deepEqual(api.calls[0], { url: "/auth/admin/applications", payload });
  assert.deepEqual(
    api.messages.map((x) => x[0]),
    ["loading", "success"],
  );
});

test("rejects unsuccessful application response", async () => {
  const api = await setup(async () => ({
    data: { success: false, message: "Application failed" },
  }));
  await assert.rejects(api.submitAdminApplication({}), (e) => e.message === "Application failed");
  assert.deepEqual(
    api.messages.map((x) => x[0]),
    ["loading", "error"],
  );
});
