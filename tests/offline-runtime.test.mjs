import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeNonNegativeInt,
  formatWon,
  formatKRW,
  createStore,
  copyText,
  createToast
} from "../src/shared/offline-runtime.mjs";

function makeMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    }
  };
}

function makeFakeDocument({ execResult = true, execThrows = false } = {}) {
  const appended = [];
  const removed = [];
  const body = {
    appendChild(el) {
      el.parentNode = body;
      appended.push(el);
    },
    removeChild(el) {
      removed.push(el);
      el.parentNode = null;
    }
  };
  return {
    appended,
    removed,
    doc: {
      body,
      createElement(tag) {
        assert.equal(tag, "textarea");
        const attrs = {};
        return {
          value: "",
          style: {},
          parentNode: null,
          setAttribute(k, v) {
            attrs[k] = v;
          },
          getAttribute(k) {
            return attrs[k];
          },
          select() {}
        };
      },
      execCommand(cmd) {
        assert.equal(cmd, "copy");
        if (execThrows) throw new Error("copy blocked");
        return execResult;
      }
    }
  };
}

function makeFakeElement() {
  const classes = new Set();
  return {
    textContent: "",
    classList: {
      add(c) { classes.add(c); },
      remove(c) { classes.delete(c); },
      contains(c) { return classes.has(c); }
    }
  };
}

test("normalizeNonNegativeInt, formatWon, and formatKRW guard invalid and negative inputs", () => {
  assert.equal(normalizeNonNegativeInt(NaN), 0);
  assert.equal(normalizeNonNegativeInt(Infinity), 0);
  assert.equal(normalizeNonNegativeInt(-500), 0);
  assert.equal(normalizeNonNegativeInt(12.6), 13);
  assert.equal(normalizeNonNegativeInt(""), 0);
  assert.equal(normalizeNonNegativeInt(null), 0);
  assert.equal(normalizeNonNegativeInt(13500), 13500);

  assert.equal(formatWon(NaN), "0");
  assert.equal(formatWon(-100), "0");
  assert.equal(formatWon(13500), "13,500");
  assert.equal(formatKRW(13500), "13,500원");
  assert.equal(formatKRW("invalid"), "0원");
});

test("createStore handles missing key, valid load, corrupt JSON, parse rejection, and throwing storage", () => {
  const emptyStore = createStore("k", {
    storage: makeMemoryStorage(),
    fallback: () => ({ count: 0 })
  });
  assert.deepEqual(emptyStore.load(), { data: { count: 0 }, fromStorage: false, recovered: false });
  assert.deepEqual(emptyStore.save({ count: 3 }), { ok: true });

  const validStore = createStore("k", {
    storage: makeMemoryStorage({ k: JSON.stringify({ count: 7 }) }),
    fallback: () => ({ count: 0 }),
    parse: (p) => (typeof p.count === "number" ? { count: p.count } : null)
  });
  assert.deepEqual(validStore.load(), { data: { count: 7 }, fromStorage: true, recovered: false });

  const corruptStore = createStore("k", {
    storage: makeMemoryStorage({ k: "{broken-json" }),
    fallback: () => ({ count: 0 })
  });
  assert.deepEqual(corruptStore.load(), { data: { count: 0 }, fromStorage: false, recovered: true });

  const rejectedStore = createStore("k", {
    storage: makeMemoryStorage({ k: JSON.stringify({ bad: true }) }),
    fallback: () => ({ count: 0 }),
    parse: () => null
  });
  assert.deepEqual(rejectedStore.load(), { data: { count: 0 }, fromStorage: false, recovered: true });

  const throwingStorage = {
    getItem() { throw new Error("read denied"); },
    setItem() { throw new Error("quota exceeded"); }
  };
  const throwingStore = createStore("k", {
    storage: throwingStorage,
    fallback: () => ({ count: 1 })
  });
  assert.deepEqual(throwingStore.load(), { data: { count: 1 }, fromStorage: false, recovered: true });
  const saveRes = throwingStore.save({ count: 2 });
  assert.equal(saveRes.ok, false);
  assert.ok(saveRes.error instanceof Error);
});

test("copyText prefers navigator.clipboard.writeText and falls back cleanly without leaking textarea", async () => {
  let written = "";
  const okClip = await copyText("hello", {
    navigatorObj: { clipboard: { writeText: async (t) => { written = t; } } },
    documentObj: makeFakeDocument().doc
  });
  assert.deepEqual(okClip, { ok: true, method: "clipboard" });
  assert.equal(written, "hello");

  const rejectFake = makeFakeDocument({ execResult: true });
  const fallbackAfterReject = await copyText("fallback1", {
    navigatorObj: { clipboard: { writeText: async () => { throw new Error("denied"); } } },
    documentObj: rejectFake.doc
  });
  assert.deepEqual(fallbackAfterReject, { ok: true, method: "execCommand" });
  assert.equal(rejectFake.appended.length, 1);
  assert.equal(rejectFake.removed.length, 1);
  assert.equal(rejectFake.appended[0].style.top, "-9999px");
  assert.equal(rejectFake.appended[0].style.left, "-9999px");
  assert.equal(rejectFake.appended[0].style.opacity, "0");

  const missingClipFake = makeFakeDocument({ execResult: true });
  const fallbackNoClip = await copyText("fallback2", {
    navigatorObj: {},
    documentObj: missingClipFake.doc
  });
  assert.deepEqual(fallbackNoClip, { ok: true, method: "execCommand" });
  assert.equal(missingClipFake.removed.length, 1);

  const throwingFake = makeFakeDocument({ execThrows: true });
  const failedCopy = await copyText("fallback3", {
    navigatorObj: null,
    documentObj: throwingFake.doc
  });
  assert.deepEqual(failedCopy, { ok: false, method: "none" });
  assert.equal(throwingFake.appended.length, 1);
  assert.equal(throwingFake.removed.length, 1);
});

test("createToast manages active class, resets timer on rapid show, supports dispose, and no-ops on null", () => {
  let nextId = 1;
  const timers = new Map();
  const cleared = [];
  const el = makeFakeElement();

  const toast = createToast(el, {
    duration: 2000,
    setTimeoutFn: (fn, ms) => {
      const id = nextId++;
      timers.set(id, { fn, ms });
      return id;
    },
    clearTimeoutFn: (id) => {
      cleared.push(id);
      timers.delete(id);
    }
  });

  toast.show("첫 메시지");
  assert.equal(el.textContent, "첫 메시지");
  assert.equal(el.classList.contains("show"), true);
  assert.equal(timers.size, 1);

  toast.show("두 번째 메시지");
  assert.equal(el.textContent, "두 번째 메시지");
  assert.deepEqual(cleared, [1]);
  assert.equal(timers.size, 1);

  const remaining = timers.get(2);
  timers.delete(2);
  remaining.fn();
  assert.equal(el.classList.contains("show"), false);

  toast.show("세 번째 메시지");
  toast.hide();
  assert.equal(el.classList.contains("show"), false);

  toast.show("네 번째");
  toast.dispose();
  assert.equal(timers.size, 0);

  const nullToast = createToast(null, { documentObj: { querySelector: () => null } });
  assert.doesNotThrow(() => {
    nullToast.show("safe");
    nullToast.hide();
    nullToast.dispose();
  });
});
