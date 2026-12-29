import { formatWon, createStore, copyText, createToast } from "../../shared/offline-runtime.mjs";
import {
  BODY_TEMP_STORAGE_KEY,
  THRESHOLD_TEMP,
  SPACE_DEFS,
  PRESETS,
  createDefaultBodyTempState,
  parseBodyTempState,
  formatDuration,
  tempToX,
  calculateReport,
  buildBodyTempCopyText
} from "./engine.mjs";

export function initBodyTempTaxApp() {
  const store = createStore(BODY_TEMP_STORAGE_KEY, {
    fallback: createDefaultBodyTempState,
    parse: parseBodyTempState
  });

  let state = store.load().data;
  let latestBillText = "";
  const toast = createToast("#toast", { duration: 2200 });

  function saveState() {
    store.save(state);
  }

  function buildSpaceControls() {
    const listEl = document.getElementById("spaceList");
    listEl.innerHTML = "";

    SPACE_DEFS.forEach((def) => {
      const entry = state.spaces[def.id];
      const card = document.createElement("div");
      card.className = "space-card";
      card.id = `card-${def.id}`;

      card.innerHTML = `
        <div class="space-top">
          <div class="space-name-group">
            <span class="space-code">${def.code}</span>
            <span class="space-name">${def.name}</span>
          </div>
          <span class="space-badge badge-exempt" id="badge-${def.id}">면세</span>
        </div>

        <div class="slider-grid">
          <div class="control-group">
            <div class="control-label">
              <label for="min-${def.id}">체류 시간</label>
              <span class="control-readout" id="minVal-${def.id}">${formatDuration(entry.minutes)}</span>
            </div>
            <input
              type="range"
              id="min-${def.id}"
              min="0"
              max="720"
              step="${def.isShelter ? 1 : 5}"
              value="${entry.minutes}"
              data-space="${def.id}"
              data-field="minutes"
            >
          </div>

          <div class="control-group">
            <div class="control-label">
              <label for="temp-${def.id}">설정 · 체감 온도</label>
              <span class="control-readout" id="tempVal-${def.id}">${entry.temp.toFixed(1)}℃</span>
            </div>
            <input
              type="range"
              class="temp-slider"
              id="temp-${def.id}"
              min="${def.minTemp}"
              max="${def.maxTemp}"
              step="0.1"
              value="${entry.temp}"
              data-space="${def.id}"
              data-field="temp"
            >
          </div>
        </div>

        <div class="space-foot">
          <span id="reason-${def.id}">-</span>
          <span class="space-tax-amt" id="taxAmt-${def.id}">0원</span>
        </div>
      `;

      listEl.appendChild(card);
    });

    listEl.querySelectorAll('input[type="range"]').forEach((input) => {
      input.addEventListener("input", (e) => {
        const id = e.target.getAttribute("data-space");
        const field = e.target.getAttribute("data-field");
        const val = Number(e.target.value);
        state.preset = "";
        state.spaces[id][field] = field === "minutes" ? Math.round(val) : Math.round(val * 10) / 10;
        saveState();
        render();
      });
    });
  }

  function renderGauge(report) {
    const markersEl = document.getElementById("gaugeMarkers");
    const avgEl = document.getElementById("avgIndicator");
    markersEl.innerHTML = "";
    avgEl.innerHTML = "";

    const ns = "http://www.w3.org/2000/svg";
    const mk = (tag, attrs) => {
      const el = document.createElementNS(ns, tag);
      Object.keys(attrs).forEach((k) => el.setAttribute(k, attrs[k]));
      return el;
    };

    const active = report.items.filter((i) => i.minutes > 0);
    const placed = [];

    active.forEach((item) => {
      const x = tempToX(item.temp);
      let yRow = 0;
      placed.forEach((p) => {
        if (Math.abs(p.x - x) < 42 && p.yRow === yRow) yRow = (yRow + 1) % 2;
      });
      placed.push({ x, yRow });

      const cy = yRow === 0 ? 79 : 66;
      const color = item.status === "tax" ? "#e07655" : (item.status === "warn" ? "#e5b35a" : "#6ca68d");

      markersEl.appendChild(mk("line", {
        x1: x.toFixed(1),
        y1: cy + 5,
        x2: x.toFixed(1),
        y2: 96,
        stroke: color,
        "stroke-width": 1.4,
        opacity: 0.75
      }));
      markersEl.appendChild(mk("circle", {
        cx: x.toFixed(1),
        cy: cy,
        r: 5,
        fill: color,
        stroke: "#0f1419",
        "stroke-width": 1.5
      }));
      const label = mk("text", {
        x: Math.max(36, Math.min(604, x)).toFixed(1),
        y: (cy - 8).toFixed(1),
        "text-anchor": "middle",
        fill: "#ece6dc",
        "font-size": 10,
        "font-family": "Pretendard, Apple SD Gothic Neo, Noto Sans KR, sans-serif"
      });
      label.textContent = item.name;
      markersEl.appendChild(label);
    });

    const avgX = tempToX(report.avgTemp);
    avgEl.appendChild(mk("polygon", {
      points: `${(avgX - 6).toFixed(1)},109 ${(avgX + 6).toFixed(1)},109 ${avgX.toFixed(1)},101`,
      fill: "#f4efe6"
    }));
    const avgText = mk("text", {
      x: Math.max(46, Math.min(594, avgX)).toFixed(1),
      y: 154,
      "text-anchor": "middle",
      fill: "#ece6dc",
      "font-size": 10.5,
      "font-family": "SFMono-Regular, D2Coding, Consolas, monospace"
    });
    avgText.textContent = `평균 체감 ${report.avgTemp.toFixed(1)}℃`;
    avgEl.appendChild(avgText);
  }

  function render() {
    const report = calculateReport(state);

    const tx = tempToX(THRESHOLD_TEMP);
    const tLine = document.getElementById("thresholdLine");
    tLine.setAttribute("x1", tx.toFixed(1));
    tLine.setAttribute("x2", tx.toFixed(1));

    document.querySelectorAll(".preset-btn[data-preset]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-preset") === state.preset);
    });

    document.getElementById("shelterRuleToggle").checked = state.shelterRule;
    document.getElementById("wasteHeatToggle").checked = state.wasteHeatBonus;
    document.getElementById("toggleZeroBtn").textContent = state.hideZero ? "전체 보기" : "0분 숨기기";

    document.getElementById("statTotalHours").textContent = `${(report.totalMinutes / 60).toFixed(1)}h`;
    const avgEl = document.getElementById("statAvgTemp");
    avgEl.textContent = `${report.avgTemp.toFixed(1)}℃`;
    avgEl.className = `stat-value ${report.avgTemp < THRESHOLD_TEMP ? "cool" : "exempt"}`;
    document.getElementById("statDegreeHours").textContent = `${report.totalDegreeHours.toFixed(1)}℃·h`;

    report.items.forEach((item) => {
      const card = document.getElementById(`card-${item.id}`);
      const badge = document.getElementById(`badge-${item.id}`);
      const minInput = document.getElementById(`min-${item.id}`);
      const tempInput = document.getElementById(`temp-${item.id}`);
      const minVal = document.getElementById(`minVal-${item.id}`);
      const tempVal = document.getElementById(`tempVal-${item.id}`);
      const reason = document.getElementById(`reason-${item.id}`);
      const taxAmt = document.getElementById(`taxAmt-${item.id}`);

      minInput.value = item.minutes;
      tempInput.value = item.temp;
      minVal.textContent = formatDuration(item.minutes);
      tempVal.textContent = `${item.temp.toFixed(1)}℃`;
      reason.textContent = item.reason;
      taxAmt.textContent = `${formatWon(item.taxAmount)}원`;

      card.classList.remove("is-taxed", "is-exempt", "is-warn");
      badge.classList.remove("badge-tax", "badge-exempt", "badge-warn");

      if (item.status === "tax") {
        card.classList.add("is-taxed");
        badge.classList.add("badge-tax");
        badge.textContent = `과세 -${item.delta.toFixed(1)}℃`;
      } else if (item.status === "warn") {
        card.classList.add("is-warn");
        badge.classList.add("badge-warn");
        badge.textContent = "면세 · 주의";
      } else {
        card.classList.add("is-exempt");
        badge.classList.add("badge-exempt");
        badge.textContent = item.minutes === 0 ? "미체류" : "면세";
      }
    });

    const warnEl = document.getElementById("timeWarning");
    if (report.totalMinutes > 1440) {
      const over = report.totalMinutes - 1440;
      warnEl.textContent = `입력된 총 체류 시간이 24시간을 ${formatDuration(over)} 초과했습니다. 실제 하루 기준으로 조정하면 더 정확합니다.`;
      warnEl.classList.add("visible");
    } else {
      warnEl.classList.remove("visible");
    }

    renderGauge(report);

    const stamp = document.getElementById("billStamp");
    stamp.textContent = report.stampText;
    stamp.classList.toggle("exempt", report.stampExempt);

    document.getElementById("billExemptHours").textContent = `${(report.exemptMinutes / 60).toFixed(1)}h`;
    document.getElementById("billTotalAmount").textContent = formatWon(report.finalTotal);
    document.getElementById("billTotalWrap").classList.toggle("exempt", report.finalTotal === 0);
    document.getElementById("billEffectiveDelta").textContent = `${report.totalDegreeHours.toFixed(1)} ℃·h`;

    const billItemsEl = document.getElementById("billItems");
    billItemsEl.innerHTML = "";
    const visibleItems = state.hideZero ? report.items.filter((i) => i.minutes > 0) : report.items;

    if (visibleItems.length === 0) {
      const li = document.createElement("li");
      li.className = "bill-item";
      li.innerHTML = '<span class="bill-item-title">표시할 체류 공간이 없습니다.</span>';
      billItemsEl.appendChild(li);
    } else {
      visibleItems.forEach((item) => {
        const li = document.createElement("li");
        li.className = "bill-item";
        li.innerHTML = `
          <span class="bill-item-title">${item.name} (${item.temp.toFixed(1)}℃)</span>
          <span class="bill-item-amt">${formatWon(item.taxAmount)}원</span>
          <span class="bill-item-sub">${formatDuration(item.minutes)} · ${item.reason}</span>
        `;
        billItemsEl.appendChild(li);
      });
    }

    const adjEl = document.getElementById("billAdjustments");
    adjEl.innerHTML = `
      <div class="adj-row">
        <span>과세 소계</span>
        <span>${formatWon(report.subtotal)}원</span>
      </div>
      <div class="adj-row ${report.retroactiveTriggered ? "surcharge" : ""}">
        <span>공공 쉼터 90분 제한</span>
        <span>${report.retroactiveTriggered ? "역청구 발동" : (state.shelterRule ? "적용 중 · 정상" : "완화(초과분만)")}</span>
      </div>
      <div class="adj-row ${state.wasteHeatBonus ? "credit" : ""}">
        <span>폐열 환류 보너스 (25%)</span>
        <span>${state.wasteHeatBonus ? `-${formatWon(report.rebate)}원` : "미적용"}</span>
      </div>
    `;

    const callout = document.getElementById("billCallout");
    callout.textContent = report.calloutText;
    callout.classList.toggle("exempt", report.finalTotal === 0);

    latestBillText = buildBodyTempCopyText(report, state);
  }

  document.querySelectorAll(".preset-btn[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-preset");
      const preset = PRESETS[key];
      if (!preset) return;
      state.preset = key;
      state.shelterRule = preset.shelterRule;
      state.wasteHeatBonus = preset.wasteHeatBonus;
      state.spaces = JSON.parse(JSON.stringify(preset.spaces));
      saveState();
      render();
      toast.show(`‘${btn.textContent}’ 값을 불러왔습니다.`);
    });
  });

  document.getElementById("resetBtn").addEventListener("click", () => {
    state = createDefaultBodyTempState();
    saveState();
    render();
    toast.show("기본값으로 초기화했습니다.");
  });

  document.getElementById("shelterRuleToggle").addEventListener("change", (e) => {
    state.shelterRule = e.target.checked;
    saveState();
    render();
  });

  document.getElementById("wasteHeatToggle").addEventListener("change", (e) => {
    state.wasteHeatBonus = e.target.checked;
    saveState();
    render();
  });

  document.getElementById("toggleZeroBtn").addEventListener("click", () => {
    state.hideZero = !state.hideZero;
    saveState();
    render();
  });

  document.getElementById("copyResultBtn").addEventListener("click", () => {
    copyText(latestBillText).then((result) => {
      toast.show(
        result.ok
          ? "고지서 결과를 복사했습니다."
          : "복사에 실패했습니다. 직접 선택해 주세요."
      );
    });
  });

  buildSpaceControls();
  render();
}
