import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCoordinatorListParams,
  readCoordinatorPage,
  loadCoordinatorPage,
  userId,
  pageUserIds,
  selectedPageIds,
  exportUserIds,
} from "../src/pages/Users/coordinatorsListData.js";

const id = "507f1f77bcf86cd799439011";
const id2 = "507f1f77bcf86cd799439012";
const row = {
  _id: id,
  role: "COORDINATOR",
  isComplete: true,
  fullName: "Abhay Kumar",
  email: "abhay@example.com",
  phoneNumber: "9876543210",
  isActive: true,
};
const options = {
  page: 1,
  status: "All",
  filters: { search: "", phoneNumber: "" },
  sort: { key: "createdAt", direction: "desc" },
};
const response = (data, total, page = 1) => ({
  success: true,
  data,
  pagination: { page, total, limit: 10, pages: Math.ceil(total / 10) },
});
const unused = async () => {
  throw new Error("Unexpected request");
};

test("list request uses supported query parameters and completed coordinator scope", () => {
  const params = buildCoordinatorListParams({
    ...options,
    status: "Inactive",
    filters: { search: " abc ", phoneNumber: "" },
    sort: { key: "email", direction: "asc" },
  });
  assert.deepEqual(params, {
    page: 1,
    limit: 10,
    role: "COORDINATOR",
    isComplete: true,
    search: "abc",
    sortBy: "email",
    sortOrder: "asc",
    isActive: false,
  });
  assert.equal(buildCoordinatorListParams({ ...options, status: "Active" }).isActive, true);
  assert.equal(buildCoordinatorListParams(options).isActive, undefined);
});
test("createdAt remains descending to match backend behavior", () => {
  assert.equal(
    buildCoordinatorListParams({ ...options, sort: { key: "createdAt", direction: "asc" } })
      .sortOrder,
    "desc",
  );
});
test("total reflects backend pagination rather than count of rows", () => {
  assert.deepEqual(readCoordinatorPage(response([row], 125)), {
    coordinators: [row],
    total: 125,
    page: 1,
    pages: 13,
  });
});
test("empty response shows zero total and one UI page", () => {
  assert.deepEqual(readCoordinatorPage(response([], 0)), {
    coordinators: [],
    total: 0,
    page: 1,
    pages: 1,
  });
});
test("invalid or failed response is rejected instead of silently empty", () => {
  assert.throws(() => readCoordinatorPage({ success: false, message: "Denied" }), /Denied/);
  assert.throws(
    () => readCoordinatorPage({ success: true, data: [] }),
    /Invalid coordinators response/,
  );
});
test("list uses backend page and corrects last page after count shrinks", async () => {
  const requested = [];
  const result = await loadCoordinatorPage(
    { ...options, page: 3 },
    {
      fetchUsers: async (params) => {
        requested.push(params.page);
        return params.page === 3 ? response([], 11, 3) : response([row], 11, 2);
      },
      lookupPhone: unused,
    },
  );
  assert.deepEqual(requested, [3, 2]);
  assert.deepEqual(result, { coordinators: [row], total: 11, page: 2, pages: 2 });
});
test("exact phone calls lookup and combines text and status", async () => {
  const result = await loadCoordinatorPage(
    { ...options, status: "Active", filters: { phoneNumber: " 9876543210 ", search: "KUMAR" } },
    {
      fetchUsers: unused,
      lookupPhone: async (phone) => {
        assert.equal(phone, row.phoneNumber);
        return { success: true, data: row };
      },
    },
  );
  assert.deepEqual(result, { coordinators: [row], total: 1, page: 1, pages: 1 });
});
test("phone result excluded when other filters do not match", async () => {
  const services = { fetchUsers: unused, lookupPhone: async () => ({ success: true, data: row }) };
  for (const [status, search, phoneNumber] of [
    ["Inactive", "", row.phoneNumber],
    ["All", "other", row.phoneNumber],
    ["All", "", "123"],
  ]) {
    assert.equal(
      (
        await loadCoordinatorPage(
          { ...options, status, filters: { search, phoneNumber } },
          services,
        )
      ).total,
      0,
    );
  }
});
test("404 phone lookup is an empty result; other errors propagate", async () => {
  const args = { ...options, filters: { search: "", phoneNumber: row.phoneNumber } };
  assert.equal(
    (
      await loadCoordinatorPage(args, {
        fetchUsers: unused,
        lookupPhone: async () => {
          throw { response: { status: 404 } };
        },
      })
    ).total,
    0,
  );
  await assert.rejects(
    loadCoordinatorPage(args, {
      fetchUsers: unused,
      lookupPhone: async () => {
        throw new Error("Network failure");
      },
    }),
    /Network failure/,
  );
});
test("phone lookup rejects malformed or wrong-role response", async () => {
  await assert.rejects(
    loadCoordinatorPage(
      { ...options, filters: { search: "", phoneNumber: row.phoneNumber } },
      {
        fetchUsers: unused,
        lookupPhone: async () => ({ success: true, data: { ...row, role: "USER" } }),
      },
    ),
    /Invalid phone lookup response/,
  );
});
test("Mongo ids are validated, normalized and deduplicated", () => {
  assert.equal(userId({ _id: { $oid: id } }), id);
  assert.deepEqual(pageUserIds([row, { id: id2 }, { _id: "invalid" }, row]), [id, id2]);
});
test("export uses selected visible ids, otherwise current page", () => {
  const rows = [row, { _id: id2 }];
  assert.deepEqual(selectedPageIds(rows, [id2, "not-present"]), [id2]);
  assert.deepEqual(exportUserIds(rows, [id2]), [id2]);
  assert.deepEqual(exportUserIds(rows, []), [id, id2]);
  assert.deepEqual(exportUserIds([], []), []);
});

test("phone filter cannot expose an incomplete coordinator", async () => {
  const result = await loadCoordinatorPage(
    { ...options, filters: { search: "", phoneNumber: row.phoneNumber } },
    {
      fetchUsers: unused,
      lookupPhone: async () => ({ success: true, data: { ...row, isComplete: false } }),
    },
  );
  assert.deepEqual(result, { coordinators: [], total: 0, page: 1, pages: 1 });
});
