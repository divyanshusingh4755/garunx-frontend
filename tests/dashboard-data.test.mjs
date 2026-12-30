import { test } from "node:test";
import assert from "node:assert/strict";
import {
  requireCount,
  readBookingStats,
  loadActiveQueries,
  bookingBuckets,
  loadBookingTrends,
  formatMetric,
} from "../src/pages/Dashboard/dashboardData.js";

test("real zero count is accepted; missing, invalid and unsuccessful counts reject", () => {
  assert.equal(requireCount({ success: true }, 0), 0);
  for (const value of [undefined, NaN, -1, "14", 1.4]) {
    assert.throws(() => requireCount({ success: true }, value));
  }
  assert.throws(() => requireCount({ success: false }, 30));
});
test("stats uses full backend revenue and count, not a booking page or refund approximation", () => {
  assert.deepEqual(
    readBookingStats({
      success: true,
      data: {
        totalBookings: 1250,
        totalRevenue: 123456.78,
        refundedAmount: 1000,
      },
    }),
    { totalBookings: 1250, totalRevenue: 123456.78 },
  );
  assert.throws(() => readBookingStats({ success: true, data: { totalBookings: 300 } }));
});
test("zero, pending, unavailable, stale values are distinguishable", () => {
  assert.equal(
    formatMetric({ data: 0 }, (x) => x),
    "0",
  );
  assert.equal(
    formatMetric({ isPending: true }, (x) => x),
    "...",
  );
  assert.equal(
    formatMetric({ isError: true }, (x) => x),
    "—",
  );
  assert.equal(
    formatMetric({ isError: true, data: 1200 }, (x) => x),
    "1,200",
  );
  assert.match(
    formatMetric({ data: 12000.25 }, (x) => x, true),
    /₹12,000\.25/,
  );
});
test("active query totals sum both exact filtered server totals, not first-page length", async () => {
  const calls = [];
  const result = await loadActiveQueries(async (params) => {
    calls.push(params);
    return {
      success: true,
      total: params.status === "ONGOING" ? 80 : 21,
      data: [1, 2, 3].map((i) => ({
        status: params.status,
        createdAt: new Date(2026, 0, i + (params.status === "ONGOING" ? 3 : 0)).toISOString(),
      })),
    };
  });
  assert.deepEqual(
    calls.map((x) => [x.status, x.limit, x.isDeleted]),
    [
      ["PENDING", 3, false],
      ["ONGOING", 3, false],
    ],
  );
  assert.equal(result.total, 101);
  assert.equal(result.items.length, 3);
  assert.ok(result.items.every((x) => x.status === "ONGOING"));
});
test("no active queries returns zero and no closed-ticket fallback", async () => {
  assert.deepEqual(await loadActiveQueries(async () => ({ success: true, total: 0, data: [] })), {
    total: 0,
    items: [],
  });
});
test("closed tickets and failed responses are rejected", async () => {
  await assert.rejects(
    loadActiveQueries(async () => ({ success: true, total: 1, data: [{ status: "RESOLVED" }] })),
  );
  await assert.rejects(loadActiveQueries(async () => ({ success: false, total: 0, data: [] })));
});
const now = new Date(2026, 11, 16, 12);
for (const [range, expected] of [
  ["7_days", 7],
  ["monthly_comp", 7],
  ["this_month", 4],
]) {
  test(`${range}: inclusive calendar ranges are contiguous and nonoverlapping`, () => {
    const buckets = bookingBuckets(range, now);
    assert.equal(buckets.length, expected);
    for (let i = 1; i < buckets.length; i++) {
      assert.equal(Date.parse(buckets[i - 1].toDate) + 1, Date.parse(buckets[i].fromDate));
    }
    const final = new Date(buckets.at(-1).toDate);
    assert.equal(final.getHours(), 23);
    assert.equal(final.getDate(), range === "7_days" ? 16 : 31);
  });
}
test("month comparison crosses year boundaries and February range respects leap year", () => {
  const months = bookingBuckets("monthly_comp", new Date(2027, 0, 1));
  assert.equal(months[0].label, "Jul");
  assert.equal(months.at(-1).label, "Jan");
  const weeks = bookingBuckets("this_month", new Date(2028, 1, 10));
  assert.equal(new Date(weeks.at(-1).toDate).getDate(), 29);
});
test("trends uses limits of one and full filtered totals; zero has no false bar", async () => {
  let i = 0;
  const trend = await loadBookingTrends(bookingBuckets("this_month", now), async (params) => {
    assert.equal(params.limit, 1);
    assert.ok(params.fromDate && params.toDate);
    return { success: true, total: [0, 1, 100, 200][i++] };
  });
  assert.deepEqual(
    trend.map((x) => x.count),
    [0, 1, 100, 200],
  );
  assert.deepEqual(
    trend.map((x) => x.height),
    [0, 0.5, 50, 100],
  );
});
test("trends does not present missing counts as zero", async () => {
  await assert.rejects(
    loadBookingTrends(bookingBuckets("this_month", now), async () => ({ success: true, data: [] })),
  );
});
