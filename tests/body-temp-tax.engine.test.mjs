import test from "node:test";
import assert from "node:assert/strict";
import {
  PRESETS,
  THRESHOLD_TEMP,
  createDefaultBodyTempState,
  parseBodyTempState,
  formatDuration,
  tempToX,
  calculateReport,
  buildBodyTempCopyText
} from "../src/apps/body-temp-tax/engine.mjs";

function makeShelterState(storeMinutes, shelterRule) {
  return {
    preset: "",
    shelterRule,
    wasteHeatBonus: false,
    hideZero: false,
    spaces: {
      room:   { minutes: 0, temp: 27.0 },
      store:  { minutes: storeMinutes, temp: 23.8 },
      roof:   { minutes: 0, temp: 37.0 },
      bus:    { minutes: 0, temp: 27.0 },
      office: { minutes: 0, temp: 27.0 }
    }
  };
}

test("27.0C exact boundary is exempt while 26.9C is taxed", () => {
  const exemptState = {
    preset: "",
    shelterRule: true,
    wasteHeatBonus: false,
    hideZero: false,
    spaces: {
      room:   { minutes: 60, temp: 27.0 },
      store:  { minutes: 0, temp: 27.0 },
      roof:   { minutes: 0, temp: 27.0 },
      bus:    { minutes: 0, temp: 27.0 },
      office: { minutes: 0, temp: 27.0 }
    }
  };
  const exemptReport = calculateReport(exemptState);
  assert.equal(exemptReport.finalTotal, 0);
  assert.equal(exemptReport.items[0].status, "exempt");

  exemptState.spaces.room.temp = 26.9;
  const taxedReport = calculateReport(exemptState);
  assert.equal(taxedReport.items[0].status, "tax");
  assert.equal(taxedReport.items[0].delta, 0.1);
  assert.equal(taxedReport.items[0].taxAmount, 100);
});

test("shelter 90-minute cliff handles 89, 90, and 91 minutes under strict and relaxed rules", () => {
  const r89 = calculateReport(makeShelterState(89, true));
  const s89 = r89.items.find((i) => i.id === "store");
  assert.equal(s89.status, "warn");
  assert.equal(s89.taxAmount, 0);
  assert.match(s89.reason, /1분 남음/);

  const r90 = calculateReport(makeShelterState(90, true));
  const s90 = r90.items.find((i) => i.id === "store");
  assert.equal(s90.status, "warn");
  assert.equal(s90.taxAmount, 0);
  assert.match(s90.reason, /한도 도달/);

  const r91Strict = calculateReport(makeShelterState(91, true));
  const s91Strict = r91Strict.items.find((i) => i.id === "store");
  assert.equal(r91Strict.retroactiveTriggered, true);
  assert.equal(s91Strict.taxableMinutes, 91);
  assert.equal(s91Strict.taxAmount, Math.round((91 / 60) * 3.2 * 1000));

  const r91Relaxed = calculateReport(makeShelterState(91, false));
  const s91Relaxed = r91Relaxed.items.find((i) => i.id === "store");
  assert.equal(r91Relaxed.retroactiveTriggered, false);
  assert.equal(s91Relaxed.taxableMinutes, 1);
  assert.equal(s91Relaxed.exemptHere, 90);
  assert.equal(s91Relaxed.taxAmount, Math.round((1 / 60) * 3.2 * 1000));
});

test("rooftopWorker preset applies 25% waste-heat rebate", () => {
  const state = {
    preset: "rooftopWorker",
    shelterRule: PRESETS.rooftopWorker.shelterRule,
    wasteHeatBonus: PRESETS.rooftopWorker.wasteHeatBonus,
    hideZero: false,
    spaces: JSON.parse(JSON.stringify(PRESETS.rooftopWorker.spaces))
  };
  const report = calculateReport(state);
  assert.equal(report.rebate, Math.round(report.subtotal * 0.25));
  assert.equal(report.finalTotal, report.subtotal - report.rebate);
  assert.match(report.calloutText, /폐열 환류 보너스 25%/);
});

test("all-zero state yields full exemption and threshold average temperature", () => {
  const report = calculateReport(makeShelterState(0, true));
  assert.equal(report.totalMinutes, 0);
  assert.equal(report.avgTemp, THRESHOLD_TEMP);
  assert.equal(report.finalTotal, 0);
  assert.equal(report.stampText, "전액 면세");
  assert.equal(report.stampExempt, true);
});

test("parseBodyTempState clamps values and recovers from corrupt input", () => {
  assert.equal(parseBodyTempState(null), null);
  assert.equal(parseBodyTempState({}), null);

  const sanitized = parseBodyTempState({
    preset: "custom",
    shelterRule: 0,
    wasteHeatBonus: 1,
    hideZero: true,
    spaces: {
      room: { minutes: 9999, temp: 10.2 },
      store: { minutes: -10, temp: 99.9 }
    }
  });
  assert.equal(sanitized.shelterRule, false);
  assert.equal(sanitized.wasteHeatBonus, true);
  assert.equal(sanitized.hideZero, true);
  assert.equal(sanitized.spaces.room.minutes, 720);
  assert.equal(sanitized.spaces.room.temp, 18.0);
  assert.equal(sanitized.spaces.store.minutes, 0);
  assert.equal(sanitized.spaces.store.temp, 32.0);
});

test("formatDuration, tempToX, and buildBodyTempCopyText behave deterministically", () => {
  assert.equal(formatDuration(NaN), "0분");
  assert.equal(formatDuration(-30), "0분");
  assert.equal(formatDuration(45), "45분");
  assert.equal(formatDuration(60), "1시간");
  assert.equal(formatDuration(95), "1시간 35분");

  assert.equal(tempToX(10), 24);
  assert.equal(tempToX(50), 616);
  assert.equal(tempToX(NaN), tempToX(THRESHOLD_TEMP));

  const state = createDefaultBodyTempState();
  state.hideZero = false;
  state.wasteHeatBonus = true;
  const report = calculateReport(state);
  const text = buildBodyTempCopyText(report, state);
  assert.match(text, /\[한결 · 『체온 세율』 체감 1℃ 세금 고지서\]/);
  assert.match(text, /폐열 환류 보너스\(-25%\)/);
  assert.match(text, /AI 도구와 협업하여 제작되었습니다\./);
});
