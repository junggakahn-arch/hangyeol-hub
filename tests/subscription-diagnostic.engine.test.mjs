import test from "node:test";
import assert from "node:assert/strict";
import {
  getDefaultItems,
  parseSubscriptionPayload,
  monthlyCost,
  annualCost,
  computeStats,
  buildTracePoints,
  formatTimeHHMM,
  buildPlainTextReport,
  sortChecklistItems,
  validateNewSubscriptionInput
} from "../src/apps/subscription-diagnostic/engine.mjs";

test("monthlyCost and annualCost handle monthly, yearly, negative, and NaN values", () => {
  assert.equal(monthlyCost({ amount: 12000, cycle: "monthly" }), 12000);
  assert.equal(annualCost({ amount: 12000, cycle: "monthly" }), 144000);
  assert.equal(monthlyCost({ amount: 120000, cycle: "yearly" }), 10000);
  assert.equal(annualCost({ amount: 120000, cycle: "yearly" }), 120000);
  assert.equal(monthlyCost({ amount: -100, cycle: "monthly" }), 0);
  assert.equal(annualCost({ amount: NaN, cycle: "yearly" }), 0);
});

test("computeStats calculates totals, category breakdown, priority buckets, and severity thresholds", () => {
  const lowStats = computeStats([
    { id: "1", name: "a", category: "클라우드", amount: 3000, cycle: "monthly", active: true, priority: "keep", done: true }
  ]);
  assert.equal(lowStats.severity, "low");
  assert.equal(lowStats.monthlyTotal, 3000);
  assert.equal(lowStats.annualTotal, 36000);
  assert.equal(lowStats.doneTotal, 1);
  assert.equal(lowStats.byCategory["클라우드"], 3000);

  const midStats = computeStats([
    { id: "1", name: "a", category: "OTT", amount: 15000, cycle: "monthly", active: true, priority: "cancel", done: false }
  ]);
  assert.equal(midStats.severity, "mid");

  const highStats = computeStats(getDefaultItems());
  assert.equal(highStats.severity, "high");
  assert.equal(highStats.activeCount, 10);
  assert.equal(highStats.byPriority.cancel.count, 3);
  assert.equal(highStats.byPriority.family.count, 4);
  assert.equal(highStats.byPriority.keep.count, 3);
});

test("buildTracePoints handles empty active list and caps multi-risk points at 5", () => {
  const emptyPts = buildTracePoints(computeStats([]));
  assert.equal(emptyPts.length, 1);
  assert.match(emptyPts[0], /활성 구독이 없습니다/);

  const richPts = buildTracePoints(computeStats(getDefaultItems()));
  assert.equal(richPts.length, 5);
  assert.match(richPts[0], /1년 동안/);
});

test("buildPlainTextReport uses injected Date deterministically", () => {
  const fixedDate = new Date(2026, 11, 29, 9, 5);
  assert.equal(formatTimeHHMM(fixedDate), "09:05");

  const stats = computeStats(getDefaultItems());
  const report = buildPlainTextReport(stats, fixedDate);
  assert.match(report, /진단일: 2026-12-29/);
  assert.match(report, /\[한결 · 디지털 구독·유예 자가진단기 리포트\]/);
  assert.match(report, /AI 도구와 협업하여 제작되었습니다\./);
});

test("parseSubscriptionPayload recovers from corrupt objects and sanitizes items", () => {
  assert.equal(parseSubscriptionPayload(null), null);
  assert.equal(parseSubscriptionPayload({ items: "nope" }), null);

  let seq = 0;
  const parsed = parseSubscriptionPayload(
    {
      savedAt: "14:20",
      items: [
        { name: "", category: "없는분류", amount: -99, cycle: "unknown", active: 1, priority: "bad", done: 0, isCustom: 1 }
      ]
    },
    () => `id-${++seq}`
  );
  assert.equal(parsed.savedAt, "14:20");
  assert.deepEqual(parsed.items[0], {
    id: "id-1",
    name: "이름 없는 구독",
    category: "생산성·독서",
    amount: 0,
    cycle: "monthly",
    active: true,
    priority: "cancel",
    done: false,
    memo: "",
    isCustom: true
  });
});

test("sortChecklistItems sorts by priority order then descending annual cost", () => {
  const items = [
    { id: "k1", priority: "keep", amount: 50000, cycle: "monthly" },
    { id: "c1", priority: "cancel", amount: 10000, cycle: "monthly" },
    { id: "c2", priority: "cancel", amount: 30000, cycle: "monthly" },
    { id: "f1", priority: "family", amount: 12000, cycle: "yearly" }
  ];
  assert.deepEqual(sortChecklistItems(items, "all").map((x) => x.id), ["c2", "c1", "f1", "k1"]);
  assert.deepEqual(sortChecklistItems(items, "cancel").map((x) => x.id), ["c2", "c1"]);
});

test("validateNewSubscriptionInput rejects blank names or bad amounts and builds valid items", () => {
  const badName = validateNewSubscriptionInput({ name: "   ", rawAmount: "1000" });
  assert.equal(badName.ok, false);
  assert.equal(badName.field, "name");

  const badAmt = validateNewSubscriptionInput({ name: "테스트", rawAmount: "-5" });
  assert.equal(badAmt.ok, false);
  assert.equal(badAmt.field, "amount");

  const valid = validateNewSubscriptionInput(
    { name: "새 구독", rawAmount: "9900", category: "OTT", cycle: "yearly", priority: "family", memo: "메모" },
    () => "custom-1"
  );
  assert.equal(valid.ok, true);
  assert.equal(valid.item.id, "custom-1");
  assert.equal(valid.item.cycle, "yearly");
  assert.equal(valid.item.priority, "family");
  assert.equal(valid.item.isCustom, true);
});
