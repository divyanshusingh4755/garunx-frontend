import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const base = new URL("../frontend/src/services/", import.meta.url);
const calls = [];
const stub = {
  get: async (url, payload) => {
    calls.push(["GET", url, payload]);
    return { data: { success: true, data: { items: [], total: 0 } } };
  },
  post: async (url, payload) => {
    calls.push(["POST", url, payload]);
    return {
      data: {
        success: true,
        data: { _id: "a".repeat(64), status: "RESOLVED", resolution: { action: payload.action } },
        familyMember: { _id: "b".repeat(24) },
      },
    };
  },
  patch: async (url, payload) => {
    calls.push(["PATCH", url, payload]);
    return { data: { success: true } };
  },
  delete: async (url, payload) => {
    calls.push(["DELETE", url, payload]);
    return { data: { success: true } };
  },
};
globalThis.__stub = stub;
const load = async (name, extra = "") => {
  let source = await readFile(new URL(name, base), "utf8");
  source = source.replace(/^import .*?;\s*$/gm, "").replace(/^export \{.*?\} from .*?;\s*$/gm, "");
  return import(
    "data:text/javascript;base64," +
      Buffer.from(
        "const axios=globalThis.__stub; const axiosInstance=axios;\n" + extra + "\n" + source,
      ).toString("base64")
  );
};
const i = await load("paymentIncidentServices.js");
const w = await load(
  "paymentServices.js",
  'const API_ENDPOINTS={GET_WITHDRAWALS:"/withdrawals/admin",APPROVE_WITHDRAWAL:id=>"/approve/"+id,PAID_WITHDRAWAL:id=>"/paid/"+id,PROCESSING_WITHDRAWAL:id=>"/processing/"+id,REJECT_WITHDRAWAL:id=>"/reject/"+id};',
);
const f = await load("familyTreeServices.js");
const id = "b".repeat(24),
  member = "c".repeat(24),
  incident = { _id: "a".repeat(64), status: "OPEN", bookingId: id };
test("incident domain and valid action selection", () => {
  assert.equal(i.incidentDomain(incident), "booking");
  assert.equal(i.incidentDomain({ researchRequestId: id }), "research");
  assert.equal(i.incidentDomain({ ...incident, researchRequestId: id }), null);
  assert.deepEqual(i.incidentPayload(incident, "APPLY_PAYMENT", "  Verified  "), {
    domain: "booking",
    body: { action: "APPLY_PAYMENT", reason: "Verified" },
  });
  assert.throws(() => i.incidentPayload(incident, "REFUND", "reason"));
  assert.throws(() => i.incidentPayload(incident, "APPLY_PAYMENT", "  "));
  assert.throws(() =>
    i.incidentPayload({ ...incident, status: "RESOLVED" }, "APPLY_PAYMENT", "reason"),
  );
});
test("incident resolution contracts and confirmed result", async () => {
  await i.resolvePaymentIncident(incident, "APPLY_PAYMENT", "Verified");
  assert.deepEqual(calls.at(-1), [
    "POST",
    "/system-health/payment-reconciliation/incidents/" + incident._id + "/booking/resolve",
    { action: "APPLY_PAYMENT", reason: "Verified" },
  ]);
  await i.resolvePaymentIncident(
    { ...incident, bookingId: undefined, researchRequestId: id },
    "RECORD_GATEWAY_REFUND",
    "Verified",
  );
  assert.match(calls.at(-1)[1], /research\/resolve$/);
});
test("withdrawal cannot fabricate payment reference, method, or rejection reason", async () => {
  const n = calls.length;
  await assert.rejects(w.markWithdrawalPaid({ id }), /method/);
  await assert.rejects(
    w.markWithdrawalPaid({ id, paymentMethod: "NEFT", paymentReference: " " }),
    /reference/,
  );
  await assert.rejects(w.rejectWithdrawal({ id }), /reason/);
  assert.equal(calls.length, n);
  await w.markWithdrawalPaid({ id, paymentMethod: "UPI", paymentReference: " real-ref " });
  assert.deepEqual(calls.at(-1), [
    "PATCH",
    "/paid/" + id,
    { paymentMethod: "UPI", paymentReference: "real-ref", adminNotes: "" },
  ]);
});
test("tree owner scoped edit/delete/restore/link/unlink, rejects self link and missing reason", async () => {
  await f.mutateTreeMember(id, member, "edit", { fullName: "Test" });
  assert.deepEqual(calls.at(-1), [
    "PATCH",
    `/family-tree/users/${id}/update-member/${member}`,
    { fullName: "Test" },
  ]);
  await f.mutateTreeMember(id, member, "delete", { reason: "Valid reason" });
  assert.deepEqual(calls.at(-1), [
    "DELETE",
    `/family-tree/users/${id}/delete-member/${member}`,
    { data: { reason: "Valid reason" } },
  ]);
  await f.mutateTreeMember(id, member, "restore", { reason: "Valid reason" });
  assert.match(calls.at(-1)[1], /restore-member/);
  await f.mutateTreeMember(id, member, "link", {
    relatedToMemberId: id,
    relationshipToMember: "FATHER",
  });
  assert.match(calls.at(-1)[1], /relationships$/);
  await f.mutateTreeMember(id, member, "unlink", {
    relatedToMemberId: id,
    relationshipToMember: "FATHER",
  });
  assert.deepEqual(calls.at(-1), [
    "DELETE",
    `/family-tree/users/${id}/family-members/${member}/relationships/${id}`,
    { data: { relationshipToMember: "FATHER" } },
  ]);
  await assert.rejects(
    f.mutateTreeMember(id, member, "link", { relatedToMemberId: member }),
    /another member/,
  );
  await assert.rejects(f.mutateTreeMember(id, member, "delete", { reason: "x" }), /reason/);
  await f.mutateTreeMember(id, null, "add", { fullName: "Test", relation: "SON" });
  assert.match(calls.at(-1)[1], /add-member$/);
});
