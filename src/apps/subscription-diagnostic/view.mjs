import {
  normalizeNonNegativeInt,
  formatKRW,
  createStore,
  copyText,
  createToast
} from "../../shared/offline-runtime.mjs";
import {
  SUBSCRIPTION_STORAGE_KEY,
  CATEGORIES,
  PRIORITIES,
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
} from "./engine.mjs";

export function initSubscriptionDiagnosticApp() {
  const store = createStore(SUBSCRIPTION_STORAGE_KEY, {
    fallback: () => ({ items: getDefaultItems(), savedAt: "" }),
    parse: parseSubscriptionPayload
  });

  const loaded = store.load();
  const state = {
    items: loaded.data.items,
    selectedCategory: "전체",
    selectedPriorityFilter: "all",
    lastSavedText: loaded.fromStorage
      ? (loaded.data.savedAt ? ("기기 내부 저장 불러옴 · " + loaded.data.savedAt) : "기기 내부 자동 저장")
      : "기기 내부 자동 저장"
  };

  const toast = createToast("#toast", { duration: 2600 });

  function updateSaveStatus() {
    const el = document.getElementById("saveStatus");
    if (el) el.textContent = state.lastSavedText;
  }

  function saveState() {
    const savedAt = formatTimeHHMM();
    const res = store.save({
      items: state.items,
      savedAt
    });
    state.lastSavedText = res.ok
      ? ("기기 내부 자동 저장 · " + savedAt)
      : "현재 세션 메모리 저장 중";
    updateSaveStatus();
  }

  function renderCategoryTabs() {
    const wrap = document.getElementById("catTabs");
    wrap.innerHTML = "";
    CATEGORIES.forEach(function (cat) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cat-tab";
      const count = cat === "전체"
        ? state.items.length
        : state.items.filter(function (it) { return it.category === cat; }).length;
      btn.textContent = cat + " (" + count + ")";
      btn.setAttribute("aria-pressed", state.selectedCategory === cat ? "true" : "false");
      btn.addEventListener("click", function () {
        state.selectedCategory = cat;
        renderCategoryTabs();
        renderSubList();
      });
      wrap.appendChild(btn);
    });
  }

  function renderSubList() {
    const list = document.getElementById("subList");
    list.innerHTML = "";
    const filtered = state.selectedCategory === "전체"
      ? state.items
      : state.items.filter(function (it) { return it.category === state.selectedCategory; });

    const meta = document.getElementById("visibleMeta");
    meta.textContent = filtered.length + "건 표시 중";

    if (filtered.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = "이 분류에 등록된 항목이 없습니다. 아래에서 새 항목을 추가해 보세요.";
      list.appendChild(empty);
      return;
    }

    filtered.forEach(function (item) {
      const row = document.createElement("div");
      row.className = "sub-row" + (item.active ? "" : " is-inactive");

      const checkWrap = document.createElement("div");
      checkWrap.className = "check-wrap";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.className = "check-input";
      cb.checked = item.active;
      cb.setAttribute("aria-label", item.name + " 이용 여부");
      cb.addEventListener("change", function () {
        item.active = cb.checked;
        saveState();
        renderAll();
      });
      checkWrap.appendChild(cb);

      const main = document.createElement("div");
      main.className = "sub-main";

      const nameLine = document.createElement("div");
      nameLine.className = "sub-name-line";
      const nameSpan = document.createElement("span");
      nameSpan.className = "sub-name";
      nameSpan.textContent = item.name;
      const catSpan = document.createElement("span");
      catSpan.className = "sub-cat";
      catSpan.textContent = item.category;
      nameLine.appendChild(nameSpan);
      nameLine.appendChild(catSpan);
      main.appendChild(nameLine);

      if (item.memo) {
        const memoDiv = document.createElement("div");
        memoDiv.className = "sub-memo";
        memoDiv.textContent = item.memo;
        main.appendChild(memoDiv);
      }

      const controls = document.createElement("div");
      controls.className = "sub-controls-inline";
      const prioGroup = document.createElement("div");
      prioGroup.className = "prio-group";
      prioGroup.setAttribute("role", "group");
      prioGroup.setAttribute("aria-label", item.name + " 해지 우선순위");

      ["cancel", "family", "keep"].forEach(function (pKey) {
        const pBtn = document.createElement("button");
        pBtn.type = "button";
        pBtn.className = "prio-btn" + (item.priority === pKey ? " active-" + pKey : "");
        pBtn.textContent = PRIORITIES[pKey].label;
        pBtn.setAttribute("aria-pressed", item.priority === pKey ? "true" : "false");
        pBtn.addEventListener("click", function () {
          item.priority = pKey;
          saveState();
          renderAll();
        });
        prioGroup.appendChild(pBtn);
      });
      controls.appendChild(prioGroup);

      if (item.isCustom) {
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "icon-del";
        delBtn.textContent = "삭제";
        delBtn.addEventListener("click", function () {
          state.items = state.items.filter(function (x) { return x.id !== item.id; });
          saveState();
          renderAll();
          toast.show("'" + item.name + "' 항목을 삭제했습니다.");
        });
        controls.appendChild(delBtn);
      }

      main.appendChild(controls);

      const amountCol = document.createElement("div");
      amountCol.className = "sub-amount-col";

      const editor = document.createElement("div");
      editor.className = "price-editor";
      const pInput = document.createElement("input");
      pInput.type = "number";
      pInput.min = "0";
      pInput.step = "100";
      pInput.className = "price-input";
      pInput.value = String(item.amount);
      pInput.setAttribute("aria-label", item.name + " 결제 금액");
      pInput.addEventListener("input", function () {
        item.amount = normalizeNonNegativeInt(pInput.value);
        saveState();
        updateDerivedOnly();
      });

      const unitSpan = document.createElement("span");
      unitSpan.className = "price-unit";
      unitSpan.textContent = "원";

      const cycleBtn = document.createElement("button");
      cycleBtn.type = "button";
      cycleBtn.className = "cycle-toggle";
      cycleBtn.textContent = item.cycle === "yearly" ? "연간" : "월간";
      cycleBtn.title = "클릭하여 월간/연간 주기 전환";
      cycleBtn.addEventListener("click", function () {
        item.cycle = item.cycle === "yearly" ? "monthly" : "yearly";
        saveState();
        renderAll();
      });

      editor.appendChild(pInput);
      editor.appendChild(unitSpan);
      editor.appendChild(cycleBtn);

      const annualHint = document.createElement("div");
      annualHint.className = "sub-annual-hint";
      annualHint.dataset.hintFor = item.id;
      annualHint.textContent = item.cycle === "yearly"
        ? ("월 환산 " + formatKRW(monthlyCost(item)))
        : ("연 " + formatKRW(annualCost(item)));

      amountCol.appendChild(editor);
      amountCol.appendChild(annualHint);

      row.appendChild(checkWrap);
      row.appendChild(main);
      row.appendChild(amountCol);
      list.appendChild(row);
    });
  }

  function renderSummaryAndReport(stats) {
    document.getElementById("kpiMonthly").textContent = formatKRW(stats.monthlyTotal);
    document.getElementById("kpiActiveCount").textContent = "이용 중 " + stats.activeCount + "건";
    document.getElementById("kpiAnnual").textContent = formatKRW(stats.annualTotal);
    document.getElementById("kpiYearlyPayments").textContent = "예상 결제 약 " + stats.yearlyPayments + "회/년";
    document.getElementById("kpiSavingsAnnual").textContent = formatKRW(stats.byPriority.cancel.annual) + "/년";
    document.getElementById("kpiSavingsMonthly").textContent = "월 " + formatKRW(stats.byPriority.cancel.monthly) + " · " + stats.byPriority.cancel.count + "건";
    document.getElementById("kpiFamilyCount").textContent = stats.byPriority.family.count + "건";
    document.getElementById("kpiFamilySub").textContent = "연 " + formatKRW(stats.byPriority.family.annual) + " · 계정 흔적 점검";

    const tag = document.getElementById("severityTag");
    const lead = document.getElementById("reportLead");
    tag.className = "severity-tag severity-" + stats.severity;
    if (stats.activeCount === 0) {
      tag.textContent = "입력 대기";
      lead.textContent = "활성화된 구독이 없습니다. 왼쪽에서 현재 이용 중인 자동 결제 항목을 체크해 주세요.";
    } else if (stats.severity === "high") {
      tag.textContent = "정리 시급";
      lead.textContent = "1년 동안 그대로 두면 적지 않은 금액과 반복 배송·계정 흔적이 동시에 남습니다. 즉시 정리 대상부터 먼저 점검하는 편이 좋습니다.";
    } else if (stats.severity === "mid") {
      tag.textContent = "정리 권장";
      lead.textContent = "생활에 필요한 구독과 정리 가능한 항목이 섞여 있습니다. 가족 공유 여부를 확인하고 중복 결제만 걷어내도 연간 지출이 크게 줄어듭니다.";
    } else {
      tag.textContent = "안정적 관리";
      lead.textContent = "불필요한 자동 결제가 적은 편입니다. 클라우드와 필수 계정의 결제일·공유 범위만 가볍게 기록해 두면 충분합니다.";
    }

    document.getElementById("traceTotalCost").textContent = formatKRW(stats.annualTotal);
    document.getElementById("traceRiskCount").textContent = stats.riskCount + "건";

    const traceList = document.getElementById("traceList");
    traceList.innerHTML = "";
    buildTracePoints(stats).forEach(function (pt, idx) {
      const li = document.createElement("li");
      const num = document.createElement("span");
      num.className = "trace-index";
      num.textContent = String(idx + 1).padStart(2, "0");
      const txt = document.createElement("span");
      txt.textContent = pt;
      li.appendChild(num);
      li.appendChild(txt);
      traceList.appendChild(li);
    });

    document.getElementById("breakdownMeta").textContent = "월 " + formatKRW(stats.monthlyTotal);
    const barList = document.getElementById("barList");
    barList.innerHTML = "";
    const entries = Object.keys(stats.byCategory).map(function (cat) {
      return { cat: cat, val: stats.byCategory[cat] };
    }).sort(function (a, b) { return b.val - a.val; });

    if (entries.length === 0 || stats.monthlyTotal === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.style.padding = "12px 0";
      empty.textContent = "활성 구독 금액을 입력하면 분류별 비중이 표시됩니다.";
      barList.appendChild(empty);
    } else {
      entries.forEach(function (e) {
        const pct = Math.round((e.val / stats.monthlyTotal) * 100);
        const wrap = document.createElement("div");
        const top = document.createElement("div");
        top.className = "bar-row-top";
        const name = document.createElement("span");
        name.className = "bar-cat-name";
        name.textContent = e.cat;
        const val = document.createElement("span");
        val.className = "bar-cat-val";
        val.textContent = formatKRW(e.val) + " (" + pct + "%)";
        top.appendChild(name);
        top.appendChild(val);

        const track = document.createElement("div");
        track.className = "bar-track";
        const fill = document.createElement("div");
        fill.className = "bar-fill";
        fill.style.width = pct + "%";
        track.appendChild(fill);

        wrap.appendChild(top);
        wrap.appendChild(track);
        barList.appendChild(wrap);
      });
    }
  }

  function renderChecklist(stats) {
    const grid = document.getElementById("prioSummaryGrid");
    grid.innerHTML = "";

    ["cancel", "family", "keep"].forEach(function (pKey) {
      const info = stats.byPriority[pKey];
      const card = document.createElement("button");
      card.type = "button";
      card.className = "prio-card";
      const isSelected = state.selectedPriorityFilter === pKey;
      card.setAttribute("aria-pressed", isSelected ? "true" : "false");
      card.addEventListener("click", function () {
        state.selectedPriorityFilter = (state.selectedPriorityFilter === pKey) ? "all" : pKey;
        renderChecklist(computeStats(state.items));
      });

      const label = document.createElement("div");
      label.className = "prio-card-label " + pKey;
      const lText = document.createElement("span");
      lText.textContent = PRIORITIES[pKey].label;
      const lCount = document.createElement("span");
      lCount.textContent = info.count + "건";
      label.appendChild(lText);
      label.appendChild(lCount);

      const amount = document.createElement("div");
      amount.className = "prio-card-amount";
      amount.textContent = formatKRW(info.annual) + "/년";

      const sub = document.createElement("div");
      sub.className = "prio-card-sub";
      sub.textContent = "월 " + formatKRW(info.monthly) + " · 완료 " + info.done + "/" + info.count;

      card.appendChild(label);
      card.appendChild(amount);
      card.appendChild(sub);
      grid.appendChild(card);
    });

    const totalActive = stats.activeCount;
    const pctDone = totalActive > 0 ? Math.round((stats.doneTotal / totalActive) * 100) : 0;
    document.getElementById("progressText").textContent = stats.doneTotal + " / " + totalActive + "건 (" + pctDone + "%)";
    document.getElementById("progressFill").style.width = pctDone + "%";

    const listItems = sortChecklistItems(stats.activeItems, state.selectedPriorityFilter);
    const listWrap = document.getElementById("checklistList");
    listWrap.innerHTML = "";

    if (listItems.length === 0) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = stats.activeCount === 0
        ? "점검할 활성 구독이 없습니다. 위 목록에서 이용 중인 항목을 체크해 주세요."
        : "선택한 분류에 해당하는 활성 항목이 없습니다. 분류 카드를 다시 눌러 전체 항목을 볼 수 있습니다.";
      listWrap.appendChild(empty);
      return;
    }

    listItems.forEach(function (it) {
      const row = document.createElement("div");
      row.className = "checklist-row" + (it.done ? " is-done" : "");

      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.className = "check-input";
      cb.checked = it.done;
      cb.setAttribute("aria-label", it.name + " 점검 완료 표시");
      cb.addEventListener("change", function () {
        it.done = cb.checked;
        saveState();
        renderChecklist(computeStats(state.items));
      });

      const info = document.createElement("div");
      const n = document.createElement("div");
      n.className = "cl-name";
      n.textContent = it.name;
      const note = document.createElement("div");
      note.className = "cl-note";
      note.textContent = it.category + (it.memo ? " · " + it.memo : "");
      info.appendChild(n);
      info.appendChild(note);

      const badgeCell = document.createElement("div");
      badgeCell.className = "cl-badge-cell";
      const badge = document.createElement("span");
      badge.className = "cl-badge " + it.priority;
      badge.textContent = PRIORITIES[it.priority].label;
      badgeCell.appendChild(badge);

      const hint = document.createElement("div");
      hint.className = "cl-note cl-action-hint";
      hint.textContent = PRIORITIES[it.priority].desc;

      const price = document.createElement("div");
      price.className = "cl-price";
      price.textContent = formatKRW(annualCost(it)) + "/년";

      row.appendChild(cb);
      row.appendChild(info);
      row.appendChild(badgeCell);
      row.appendChild(hint);
      row.appendChild(price);
      listWrap.appendChild(row);
    });
  }

  function updateDerivedOnly() {
    const stats = computeStats(state.items);
    state.items.forEach(function (it) {
      const el = document.querySelector('[data-hint-for="' + it.id + '"]');
      if (el) {
        el.textContent = it.cycle === "yearly"
          ? ("월 환산 " + formatKRW(monthlyCost(it)))
          : ("연 " + formatKRW(annualCost(it)));
      }
    });
    renderSummaryAndReport(stats);
    renderChecklist(stats);
  }

  function renderAll() {
    const stats = computeStats(state.items);
    renderCategoryTabs();
    renderSubList();
    renderSummaryAndReport(stats);
    renderChecklist(stats);
  }

  document.getElementById("addForm").addEventListener("submit", function (e) {
    e.preventDefault();
    const nameInput = document.getElementById("newName");
    const catInput = document.getElementById("newCategory");
    const amtInput = document.getElementById("newAmount");
    const cycleInput = document.getElementById("newCycle");
    const prioInput = document.getElementById("newPriority");
    const memoInput = document.getElementById("newMemo");
    const errEl = document.getElementById("formError");

    const validation = validateNewSubscriptionInput({
      name: nameInput.value,
      rawAmount: amtInput.value,
      category: catInput.value,
      cycle: cycleInput.value,
      priority: prioInput.value,
      memo: memoInput.value
    });

    if (!validation.ok) {
      errEl.textContent = validation.message;
      (validation.field === "name" ? nameInput : amtInput).focus();
      return;
    }

    errEl.textContent = "";
    const newItem = validation.item;
    state.items.unshift(newItem);
    state.selectedCategory = "전체";
    nameInput.value = "";
    amtInput.value = "";
    memoInput.value = "";
    saveState();
    renderAll();
    toast.show("'" + newItem.name + "' 항목을 추가했습니다.");
  });

  function handleCopyReport() {
    const stats = computeStats(state.items);
    copyText(buildPlainTextReport(stats)).then(function (result) {
      toast.show(
        result.ok
          ? "진단 결과 텍스트를 클립보드에 복사했습니다."
          : "복사에 실패했습니다. 직접 선택해 복사해 주세요."
      );
    });
  }
  document.getElementById("copyReportTopBtn").addEventListener("click", handleCopyReport);
  document.getElementById("copyReportSideBtn").addEventListener("click", handleCopyReport);

  const resetModal = document.getElementById("resetModal");
  function openModal() {
    resetModal.hidden = false;
    document.getElementById("resetDefaultBtn").focus();
  }
  function closeModal() {
    resetModal.hidden = true;
  }

  document.getElementById("openResetModalBtn").addEventListener("click", openModal);
  document.getElementById("cancelResetBtn").addEventListener("click", closeModal);
  resetModal.addEventListener("click", function (e) {
    if (e.target === resetModal) closeModal();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !resetModal.hidden) closeModal();
  });

  document.getElementById("resetDefaultBtn").addEventListener("click", function () {
    state.items = getDefaultItems();
    state.selectedCategory = "전체";
    state.selectedPriorityFilter = "all";
    saveState();
    renderAll();
    closeModal();
    toast.show("기본 예시 항목으로 초기화했습니다.");
  });

  document.getElementById("resetEmptyBtn").addEventListener("click", function () {
    state.items = getDefaultItems().map(function (it) {
      it.active = false;
      it.done = false;
      return it;
    });
    state.selectedCategory = "전체";
    state.selectedPriorityFilter = "all";
    saveState();
    renderAll();
    closeModal();
    toast.show("모든 체크와 직접 추가 항목을 비웠습니다.");
  });

  updateSaveStatus();
  renderAll();
}
