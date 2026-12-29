import { formatWon } from "../../shared/offline-runtime.mjs";

export const BODY_TEMP_STORAGE_KEY = "hangyeol_body_temp_tax_v1";
export const THRESHOLD_TEMP = 27.0;
export const RATE_PER_DEGREE_HOUR = 1000;
export const SHELTER_LIMIT_MIN = 90;
export const WASTE_HEAT_REBATE_RATE = 0.25;

export const SPACE_DEFS = [
  { id: "room",   name: "방",     code: "RM-01", minTemp: 18.0, maxTemp: 36.0, isShelter: false },
  { id: "store",  name: "편의점", code: "CV-04", minTemp: 18.0, maxTemp: 32.0, isShelter: true  },
  { id: "roof",   name: "옥상",   code: "RF-05", minTemp: 20.0, maxTemp: 40.0, isShelter: false },
  { id: "bus",    name: "버스",   code: "BS-12", minTemp: 18.0, maxTemp: 34.0, isShelter: false },
  { id: "office", name: "사무실", code: "OF-28", minTemp: 18.0, maxTemp: 32.0, isShelter: false }
];

export const PRESETS = {
  officeDay: {
    shelterRule: true,
    wasteHeatBonus: false,
    spaces: {
      room:   { minutes: 480, temp: 28.2 },
      store:  { minutes: 95,  temp: 23.8 },
      roof:   { minutes: 15,  temp: 36.5 },
      bus:    { minutes: 70,  temp: 25.2 },
      office: { minutes: 450, temp: 24.4 }
    }
  },
  rooftopWorker: {
    shelterRule: true,
    wasteHeatBonus: true,
    spaces: {
      room:   { minutes: 420, temp: 29.0 },
      store:  { minutes: 10,  temp: 23.8 },
      roof:   { minutes: 390, temp: 39.4 },
      bus:    { minutes: 60,  temp: 26.0 },
      office: { minutes: 150, temp: 24.8 }
    }
  },
  shelter89: {
    shelterRule: true,
    wasteHeatBonus: false,
    spaces: {
      room:   { minutes: 540, temp: 28.6 },
      store:  { minutes: 89,  temp: 23.8 },
      roof:   { minutes: 0,   temp: 37.0 },
      bus:    { minutes: 40,  temp: 25.6 },
      office: { minutes: 0,   temp: 24.5 }
    }
  }
};

export function createDefaultBodyTempState() {
  return {
    preset: "officeDay",
    shelterRule: PRESETS.officeDay.shelterRule,
    wasteHeatBonus: PRESETS.officeDay.wasteHeatBonus,
    hideZero: false,
    spaces: JSON.parse(JSON.stringify(PRESETS.officeDay.spaces))
  };
}

export function parseBodyTempState(parsed) {
  if (!parsed || typeof parsed !== "object" || !parsed.spaces || typeof parsed.spaces !== "object") {
    return null;
  }
  const base = createDefaultBodyTempState();
  base.preset = typeof parsed.preset === "string" ? parsed.preset : "";
  base.shelterRule = Boolean(parsed.shelterRule);
  base.wasteHeatBonus = Boolean(parsed.wasteHeatBonus);
  base.hideZero = Boolean(parsed.hideZero);
  SPACE_DEFS.forEach((def) => {
    const item = parsed.spaces[def.id];
    if (item && typeof item === "object") {
      const mins = Number(item.minutes);
      const tmp = Number(item.temp);
      if (Number.isFinite(mins)) {
        base.spaces[def.id].minutes = Math.max(0, Math.min(720, Math.round(mins)));
      }
      if (Number.isFinite(tmp)) {
        base.spaces[def.id].temp = Math.max(def.minTemp, Math.min(def.maxTemp, Math.round(tmp * 10) / 10));
      }
    }
  });
  return base;
}

export function formatDuration(minutes) {
  const num = Number(minutes);
  const m = Number.isFinite(num) ? Math.max(0, Math.round(num)) : 0;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem}분`;
  if (rem === 0) return `${h}시간`;
  return `${h}시간 ${rem}분`;
}

export function tempToX(temp) {
  const min = 18.0;
  const max = 40.0;
  const left = 24;
  const right = 616;
  const num = Number(temp);
  const safe = Number.isFinite(num) ? num : THRESHOLD_TEMP;
  const clamped = Math.max(min, Math.min(max, safe));
  return left + ((clamped - min) / (max - min)) * (right - left);
}

export function calculateReport(currentState) {
  let totalMinutes = 0;
  let weightedTempSum = 0;
  let exemptMinutes = 0;
  let totalDegreeHours = 0;
  let subtotal = 0;
  let retroactiveTriggered = false;

  const items = SPACE_DEFS.map((def) => {
    const entry = currentState.spaces[def.id];
    const minutes = entry.minutes;
    const temp = entry.temp;
    const delta = Math.max(0, Number((THRESHOLD_TEMP - temp).toFixed(1)));

    totalMinutes += minutes;
    weightedTempSum += minutes * temp;

    let taxableMinutes = 0;
    let exemptHere = minutes;
    let status = "exempt";
    let reason = "27.0℃ 이상 면세";

    if (minutes === 0) {
      status = "zero";
      reason = "체류 없음";
    } else if (delta <= 0) {
      status = "exempt";
      reason = "27.0℃ 이상 면세";
    } else if (def.isShelter) {
      if (minutes <= SHELTER_LIMIT_MIN) {
        taxableMinutes = 0;
        exemptHere = minutes;
        status = minutes >= 80 ? "warn" : "exempt";
        reason = minutes === SHELTER_LIMIT_MIN
          ? "공공 쉼터 90분 한도 도달(면세)"
          : `공공 쉼터 면세 (${SHELTER_LIMIT_MIN - minutes}분 남음)`;
      } else if (currentState.shelterRule) {
        taxableMinutes = minutes;
        exemptHere = 0;
        status = "tax";
        retroactiveTriggered = true;
        reason = `90분 초과 역청구 (${minutes}분 전체 과세)`;
      } else {
        taxableMinutes = minutes - SHELTER_LIMIT_MIN;
        exemptHere = SHELTER_LIMIT_MIN;
        status = "tax";
        reason = `완화 기준 (90분 면세 · ${taxableMinutes}분 과세)`;
      }
    } else {
      taxableMinutes = minutes;
      exemptHere = 0;
      status = "tax";
      reason = `기준선 대비 -${delta.toFixed(1)}℃`;
    }

    exemptMinutes += exemptHere;
    const degreeHours = (taxableMinutes / 60) * delta;
    const taxAmount = Math.round(degreeHours * RATE_PER_DEGREE_HOUR);
    totalDegreeHours += degreeHours;
    subtotal += taxAmount;

    return {
      ...def,
      minutes,
      temp,
      delta,
      taxableMinutes,
      exemptHere,
      degreeHours,
      taxAmount,
      status,
      reason
    };
  });

  const avgTemp = totalMinutes > 0 ? weightedTempSum / totalMinutes : THRESHOLD_TEMP;
  const rebate = currentState.wasteHeatBonus ? Math.round(subtotal * WASTE_HEAT_REBATE_RATE) : 0;
  const finalTotal = Math.max(0, subtotal - rebate);

  let stampText = "과세 확정";
  let stampExempt = false;
  if (finalTotal === 0) {
    stampText = "전액 면세";
    stampExempt = true;
  } else if (exemptMinutes > 0) {
    stampText = "부분 면세";
  }

  let calloutText = "";
  if (finalTotal === 0) {
    calloutText = "오늘 하루 모든 체류 구간이 27.0℃ 면세선 이상이거나 공공 쉼터 90분 한도 안에 있습니다. 청구 세액은 0원입니다.";
  } else if (retroactiveTriggered) {
    calloutText = "편의점 체류가 90분을 넘어 역청구가 발동됐습니다. 89~90분 안에 나가면 편의점 세액을 아낄 수 있습니다.";
  } else if (currentState.wasteHeatBonus) {
    calloutText = `폐열 환류 보너스 25%가 적용되어 ${formatWon(rebate)}원이 감면되었습니다. 감면 전 세액은 ${formatWon(subtotal)}원입니다.`;
  } else {
    calloutText = `가장 큰 과세 구간은 ${items.slice().sort((a, b) => b.taxAmount - a.taxAmount)[0].name}입니다. 설정 온도를 1℃만 올려도 체감 세액이 크게 줄어듭니다.`;
  }

  return {
    items,
    totalMinutes,
    exemptMinutes,
    avgTemp,
    totalDegreeHours,
    subtotal,
    rebate,
    finalTotal,
    retroactiveTriggered,
    stampText,
    stampExempt,
    calloutText
  };
}

export function buildBodyTempCopyText(report, currentState) {
  const hideZero = Boolean(currentState && currentState.hideZero);
  const wasteHeatBonus = Boolean(currentState && currentState.wasteHeatBonus);
  const lines = [
    "[한결 · 『체온 세율』 체감 1℃ 세금 고지서]",
    "2038 · 남부행정구 체감세무과 (가상 설정)",
    `최종 청구 세액: ${formatWon(report.finalTotal)}원 (${report.stampText})`,
    `총 체류: ${formatDuration(report.totalMinutes)} | 평균 체감: ${report.avgTemp.toFixed(1)}℃ | 과세 냉각량: ${report.totalDegreeHours.toFixed(1)}℃·h`,
    "--- 공간별 내역 ---"
  ];
  report.items.forEach((item) => {
    if (item.minutes > 0 || !hideZero) {
      lines.push(`- ${item.name} ${formatDuration(item.minutes)} / ${item.temp.toFixed(1)}℃ : ${formatWon(item.taxAmount)}원 (${item.reason})`);
    }
  });
  if (wasteHeatBonus) {
    lines.push(`폐열 환류 보너스(-25%): -${formatWon(report.rebate)}원`);
  }
  lines.push("※ 본 웹앱은 AI 도구와 협업하여 제작되었습니다. 작품 내 세율·수치는 가상의 설정입니다.");
  return lines.join("\n");
}
