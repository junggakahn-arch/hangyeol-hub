export function normalizeNonNegativeInt(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.round(n);
}

export function formatWon(value) {
  return normalizeNonNegativeInt(value).toLocaleString("ko-KR");
}

export function formatKRW(value) {
  return `${formatWon(value)}원`;
}

export function createStore(key, { fallback, parse, serialize, storage } = {}) {
  const resolveStorage = () => {
    if (storage !== undefined) return storage;
    try {
      return typeof window !== "undefined" ? window.localStorage : null;
    } catch {
      return null;
    }
  };

  const getFallback = () => (typeof fallback === "function" ? fallback() : fallback);

  return {
    load() {
      const store = resolveStorage();
      if (!store || typeof store.getItem !== "function") {
        return { data: getFallback(), fromStorage: false, recovered: false };
      }

      let raw = null;
      try {
        raw = store.getItem(key);
      } catch {
        return { data: getFallback(), fromStorage: false, recovered: true };
      }

      if (raw === null || raw === undefined || raw === "") {
        return { data: getFallback(), fromStorage: false, recovered: false };
      }

      try {
        const parsed = JSON.parse(raw);
        if (typeof parse === "function") {
          const sanitized = parse(parsed);
          if (sanitized === null || sanitized === undefined) {
            return { data: getFallback(), fromStorage: false, recovered: true };
          }
          return { data: sanitized, fromStorage: true, recovered: false };
        }
        return { data: parsed, fromStorage: true, recovered: false };
      } catch {
        return { data: getFallback(), fromStorage: false, recovered: true };
      }
    },

    save(value) {
      const store = resolveStorage();
      if (!store || typeof store.setItem !== "function") {
        return { ok: false, error: new Error("storage unavailable") };
      }
      try {
        const payload = typeof serialize === "function" ? serialize(value) : JSON.stringify(value);
        const serialized = typeof payload === "string" ? payload : JSON.stringify(payload);
        store.setItem(key, serialized);
        return { ok: true };
      } catch (error) {
        return { ok: false, error };
      }
    }
  };
}

export async function copyText(text, { navigatorObj, documentObj } = {}) {
  const value = String(text ?? "");
  const nav = navigatorObj !== undefined
    ? navigatorObj
    : (typeof navigator !== "undefined" ? navigator : null);
  const doc = documentObj !== undefined
    ? documentObj
    : (typeof document !== "undefined" ? document : null);

  if (nav && nav.clipboard && typeof nav.clipboard.writeText === "function") {
    try {
      await nav.clipboard.writeText(value);
      return { ok: true, method: "clipboard" };
    } catch {
      // Fall through to execCommand fallback.
    }
  }

  if (!doc || typeof doc.createElement !== "function" || !doc.body) {
    return { ok: false, method: "none" };
  }

  const ta = doc.createElement("textarea");
  ta.value = value;
  ta.setAttribute("readonly", "readonly");
  ta.style.position = "fixed";
  ta.style.top = "-9999px";
  ta.style.left = "-9999px";
  ta.style.opacity = "0";
  doc.body.appendChild(ta);
  try {
    if (typeof ta.select === "function") ta.select();
    const ok = typeof doc.execCommand === "function" ? Boolean(doc.execCommand("copy")) : false;
    return { ok, method: ok ? "execCommand" : "none" };
  } catch {
    return { ok: false, method: "none" };
  } finally {
    if (ta.parentNode && typeof ta.parentNode.removeChild === "function") {
      ta.parentNode.removeChild(ta);
    } else if (typeof doc.body.removeChild === "function") {
      doc.body.removeChild(ta);
    }
  }
}

export function createToast(
  elOrSelector,
  {
    activeClass = "show",
    duration = 2200,
    documentObj,
    setTimeoutFn,
    clearTimeoutFn
  } = {}
) {
  const doc = documentObj !== undefined
    ? documentObj
    : (typeof document !== "undefined" ? document : null);
  const schedule = setTimeoutFn || setTimeout;
  const cancel = clearTimeoutFn || clearTimeout;
  let timer = null;

  const resolveEl = () => {
    if (!elOrSelector) return null;
    if (typeof elOrSelector === "string") {
      return doc && typeof doc.querySelector === "function"
        ? doc.querySelector(elOrSelector)
        : null;
    }
    return elOrSelector;
  };

  const clearTimer = () => {
    if (timer !== null) {
      cancel(timer);
      timer = null;
    }
  };

  return {
    show(message, customDuration) {
      const el = resolveEl();
      if (!el) return;
      el.textContent = String(message ?? "");
      el.classList.add(activeClass);
      clearTimer();
      const ms = customDuration !== undefined ? customDuration : duration;
      timer = schedule(() => {
        timer = null;
        el.classList.remove(activeClass);
      }, ms);
    },

    hide() {
      clearTimer();
      const el = resolveEl();
      if (el) el.classList.remove(activeClass);
    },

    dispose() {
      clearTimer();
    }
  };
}
