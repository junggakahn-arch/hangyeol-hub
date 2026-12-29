import { createStore, copyText, createToast } from "../../shared/offline-runtime.mjs";
import {
  TABLE_STORAGE_KEY,
  MENU_DATA,
  QUESTION_DECK,
  createDefaultTablePrefs,
  parseTablePrefs,
  serializeTablePrefs,
  drawMenu,
  getCurrentCard,
  nextCardIndex,
  pad2,
  buildTableSummaryLine
} from "./engine.mjs";

export function initTableCardsApp() {
  const store = createStore(TABLE_STORAGE_KEY, {
    fallback: createDefaultTablePrefs,
    parse: parseTablePrefs,
    serialize: serializeTablePrefs
  });

  const initialPrefs = store.load().data;
  const state = {
    relation: initialPrefs.relation,
    condition: initialPrefs.condition,
    menu: { main: "", side: "", soup: "", note: "" },
    cardIndex: initialPrefs.cardIndex,
    isFlipped: false,
    isSpinning: false,
    drawCount: 1
  };

  const els = {
    relationChips: document.querySelectorAll("#relationChips .chip-btn"),
    conditionChips: document.querySelectorAll("#conditionChips .chip-btn"),
    drawCounter: document.getElementById("drawCounter"),
    menuBadge: document.getElementById("menuBadge"),
    reelMainRow: document.getElementById("reelMainRow"),
    reelSideRow: document.getElementById("reelSideRow"),
    reelSoupRow: document.getElementById("reelSoupRow"),
    reelMain: document.getElementById("reelMain"),
    reelSide: document.getElementById("reelSide"),
    reelSoup: document.getElementById("reelSoup"),
    menuNote: document.getElementById("menuNote"),
    spinBtn: document.getElementById("spinBtn"),
    spinIcon: document.getElementById("spinIcon"),
    cardBadge: document.getElementById("cardBadge"),
    cardScene: document.getElementById("cardScene"),
    cardFrontIndex: document.getElementById("cardFrontIndex"),
    cardBackRelation: document.getElementById("cardBackRelation"),
    cardBackNum: document.getElementById("cardBackNum"),
    qLine1: document.getElementById("qLine1"),
    qLine2: document.getElementById("qLine2"),
    qLine3: document.getElementById("qLine3"),
    flipBtn: document.getElementById("flipBtn"),
    nextCardBtn: document.getElementById("nextCardBtn"),
    summaryLine: document.getElementById("summaryLine"),
    copyBtn: document.getElementById("copyBtn"),
    toast: document.getElementById("toast")
  };

  const toast = createToast(els.toast, { duration: 2200 });
  let spinTimers = [];

  function savePrefs() {
    store.save(state);
  }

  function renderChips() {
    els.relationChips.forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(btn.dataset.relation === state.relation));
    });
    els.conditionChips.forEach(function (btn) {
      btn.setAttribute("aria-pressed", String(btn.dataset.condition === state.condition));
    });
  }

  function renderMenu() {
    els.menuBadge.textContent = state.condition;
    els.reelMain.textContent = state.menu.main;
    els.reelSide.textContent = state.menu.side;
    els.reelSoup.textContent = state.menu.soup;
    els.menuNote.textContent = state.menu.note;
  }

  function renderCard() {
    const card = getCurrentCard(state.relation, state.cardIndex);
    els.cardBadge.textContent = card.relation + " · " + card.displayNum + " / " + card.total;
    els.cardFrontIndex.textContent = "CARD " + pad2(card.displayNum) + " · " + card.relation;
    els.cardBackRelation.textContent = card.relation + " 식탁 질문";
    els.cardBackNum.textContent = pad2(card.displayNum) + " / " + pad2(card.total);

    els.qLine1.textContent = card.lines[0];
    els.qLine2.textContent = card.lines[1];
    els.qLine3.textContent = card.lines[2];

    els.cardScene.classList.toggle("is-flipped", state.isFlipped);
    els.cardScene.setAttribute("aria-pressed", String(state.isFlipped));
    els.flipBtn.textContent = state.isFlipped ? "카드 다시 덮기" : "카드 뒤집기";
  }

  function renderMeta() {
    els.drawCounter.textContent = "오늘 뽑은 조합 " + state.drawCount + "회";
    els.summaryLine.textContent = buildTableSummaryLine(state);
  }

  function renderAll() {
    renderChips();
    renderMenu();
    renderCard();
    renderMeta();
  }

  function clearSpinTimers() {
    spinTimers.forEach(function (id) {
      clearInterval(id);
      clearTimeout(id);
    });
    spinTimers = [];
  }

  function assignFreshMenu(incrementCount) {
    state.menu = drawMenu(state.condition, state.relation, state.menu);
    if (incrementCount) {
      state.drawCount += 1;
    }
  }

  function spinRoulette() {
    if (state.isSpinning) return;
    const pool = MENU_DATA[state.condition];
    const reducedMotion = window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reducedMotion) {
      assignFreshMenu(true);
      renderMenu();
      renderMeta();
      toast.show("새 저녁 조합을 골랐어요.");
      return;
    }

    clearSpinTimers();
    state.isSpinning = true;
    els.spinBtn.disabled = true;
    els.spinIcon.classList.add("spinning-icon");

    const nextMenu = drawMenu(state.condition, state.relation, state.menu);

    const rows = [
      { row: els.reelMainRow, el: els.reelMain, list: pool.main, target: nextMenu.main, stopAt: 420 },
      { row: els.reelSideRow, el: els.reelSide, list: pool.side, target: nextMenu.side, stopAt: 700 },
      { row: els.reelSoupRow, el: els.reelSoup, list: pool.soup, target: nextMenu.soup, stopAt: 980 }
    ];

    rows.forEach(function (item) {
      item.row.classList.remove("locked");
      item.row.classList.add("spinning");

      const intervalId = setInterval(function () {
        item.el.textContent = item.list[Math.floor(Math.random() * item.list.length)];
      }, 70);
      spinTimers.push(intervalId);

      const stopId = setTimeout(function () {
        clearInterval(intervalId);
        item.el.textContent = item.target;
        item.row.classList.remove("spinning");
        item.row.classList.add("locked");
        const unlockId = setTimeout(function () {
          item.row.classList.remove("locked");
        }, 340);
        spinTimers.push(unlockId);
      }, item.stopAt);
      spinTimers.push(stopId);
    });

    const finishId = setTimeout(function () {
      state.menu = nextMenu;
      state.drawCount += 1;
      state.isSpinning = false;
      els.spinBtn.disabled = false;
      els.spinIcon.classList.remove("spinning-icon");
      renderMenu();
      renderMeta();
      savePrefs();
    }, 1030);
    spinTimers.push(finishId);
  }

  function toggleCardFlip() {
    state.isFlipped = !state.isFlipped;
    renderCard();
  }

  function drawNextCard() {
    state.cardIndex = nextCardIndex(state.relation, state.cardIndex);
    state.isFlipped = true;
    state.drawCount += 1;
    renderCard();
    renderMeta();
    savePrefs();
  }

  function copySummary() {
    copyText(buildTableSummaryLine(state)).then(function (result) {
      toast.show(
        result.ok
          ? "오늘 뽑은 조합을 한 줄로 복사했어요."
          : "복사가 제한된 환경입니다. 위 문장을 직접 선택해 주세요."
      );
    });
  }

  // Bind events
  els.relationChips.forEach(function (btn) {
    btn.addEventListener("click", function () {
      const next = btn.dataset.relation;
      if (!QUESTION_DECK[next] || next === state.relation) return;
      state.relation = next;
      state.menu.note = MENU_DATA[state.condition].notes[state.relation];
      state.isFlipped = false;
      renderAll();
      savePrefs();
    });
  });

  els.conditionChips.forEach(function (btn) {
    btn.addEventListener("click", function () {
      const next = btn.dataset.condition;
      if (!MENU_DATA[next] || next === state.condition) return;
      state.condition = next;
      if (state.isSpinning) {
        clearSpinTimers();
        state.isSpinning = false;
        els.spinBtn.disabled = false;
        els.spinIcon.classList.remove("spinning-icon");
        [els.reelMainRow, els.reelSideRow, els.reelSoupRow].forEach(function (r) {
          r.classList.remove("spinning", "locked");
        });
      }
      assignFreshMenu(false);
      renderAll();
      savePrefs();
    });
  });

  els.spinBtn.addEventListener("click", spinRoulette);
  els.flipBtn.addEventListener("click", toggleCardFlip);
  els.nextCardBtn.addEventListener("click", drawNextCard);
  els.copyBtn.addEventListener("click", copySummary);

  els.cardScene.addEventListener("click", toggleCardFlip);
  els.cardScene.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggleCardFlip();
    }
  });

  assignFreshMenu(false);
  renderAll();
}
