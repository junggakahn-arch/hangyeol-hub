import { normalizeNonNegativeInt, formatKRW } from "../../shared/offline-runtime.mjs";

export const SUBSCRIPTION_STORAGE_KEY = "hangyeol_subscription_diagnostic_v1";

export const CATEGORIES = ["전체", "OTT", "음악", "클라우드", "멤버십", "생필품 정기배송", "생산성·독서"];

export const PRIORITIES = {
  cancel: { label: "즉시 정리", desc: "사용 빈도 낮음·중복 결제" },
  family: { label: "가족 공유 확인", desc: "해지 전 사진·계정·수령자 확인" },
  keep: { label: "유지", desc: "핵심 생활·업무 필수 구독" }
};

export function getDefaultItems() {
  return [
    { id: "ott-netflix", name: "넷플릭스", category: "OTT", amount: 13500, cycle: "monthly", active: true, priority: "family", done: false, memo: "가족 프로필 공유 여부 확인", isCustom: false },
    { id: "ott-youtube", name: "유튜브 프리미엄", category: "OTT", amount: 14900, cycle: "monthly", active: true, priority: "keep", done: false, memo: "영상·음원 겸용 사용 중", isCustom: false },
    { id: "ott-tving", name: "티빙", category: "OTT", amount: 13500, cycle: "monthly", active: true, priority: "cancel", done: false, memo: "최근 시청 기록 점검", isCustom: false },
    { id: "ott-disney", name: "디즈니+", category: "OTT", amount: 9900, cycle: "monthly", active: false, priority: "cancel", done: false, memo: "필요 시에만 단기 구독", isCustom: false },
    { id: "music-spotify", name: "스포티파이", category: "음악", amount: 10900, cycle: "monthly", active: true, priority: "keep", done: false, memo: "플레이리스트 보관", isCustom: false },
    { id: "music-melon", name: "멜론", category: "음악", amount: 10900, cycle: "monthly", active: false, priority: "cancel", done: false, memo: "음원 앱 중복 여부 확인", isCustom: false },
    { id: "cloud-icloud", name: "iCloud+ (200GB)", category: "클라우드", amount: 3300, cycle: "monthly", active: true, priority: "family", done: false, memo: "사진·연락처 백업 보관 중", isCustom: false },
    { id: "cloud-google", name: "Google One (100GB)", category: "클라우드", amount: 2400, cycle: "monthly", active: true, priority: "family", done: false, memo: "드라이브·메일 용량 연계", isCustom: false },
    { id: "member-coupang", name: "쿠팡 와우 멤버십", category: "멤버십", amount: 7890, cycle: "monthly", active: true, priority: "keep", done: false, memo: "생활 필수 주문 이용", isCustom: false },
    { id: "member-naver", name: "네이버플러스 멤버십", category: "멤버십", amount: 4900, cycle: "monthly", active: true, priority: "cancel", done: false, memo: "적립 혜택 실제 사용량 대조", isCustom: false },
    { id: "deliv-water", name: "먹는샘물 2L 정기배송", category: "생필품 정기배송", amount: 16400, cycle: "monthly", active: true, priority: "family", done: false, memo: "매달 셋째 주 수요일 자동 결제 예시", isCustom: false },
    { id: "deliv-detergent", name: "세제·휴지 정기배송", category: "생필품 정기배송", amount: 18000, cycle: "monthly", active: false, priority: "cancel", done: false, memo: "재고 누적 여부 확인", isCustom: false },
    { id: "deliv-supplement", name: "영양제 정기구독", category: "생필품 정기배송", amount: 29000, cycle: "monthly", active: true, priority: "cancel", done: false, memo: "복용 주기 밀림 점검", isCustom: false },
    { id: "prod-ebook", name: "전자책 정기구독", category: "생산성·독서", amount: 9900, cycle: "monthly", active: false, priority: "cancel", done: false, memo: "월 독서량 기준 유지 검토", isCustom: false }
  ];
}

function defaultMakeId() {
  return "custom-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6);
}

export function normalizeSubscriptionItem(it, makeId = defaultMakeId) {
  const src = it && typeof it === "object" ? it : {};
  return {
    id: String(src.id || makeId()),
    name: String(src.name || "이름 없는 구독"),
    category: CATEGORIES.indexOf(src.category) > 0 ? src.category : "생산성·독서",
    amount: normalizeNonNegativeInt(src.amount),
    cycle: src.cycle === "yearly" ? "yearly" : "monthly",
    active: Boolean(src.active),
    priority: PRIORITIES[src.priority] ? src.priority : "cancel",
    done: Boolean(src.done),
    memo: String(src.memo || ""),
    isCustom: Boolean(src.isCustom)
  };
}

export function parseSubscriptionPayload(parsed, makeId = defaultMakeId) {
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.items)) return null;
  return {
    items: parsed.items.map((it) => normalizeSubscriptionItem(it, makeId)),
    savedAt: typeof parsed.savedAt === "string" ? parsed.savedAt : ""
  };
}

export function monthlyCost(item) {
  const amt = normalizeNonNegativeInt(item && item.amount);
  return item && item.cycle === "yearly" ? Math.round(amt / 12) : amt;
}

export function annualCost(item) {
  const amt = normalizeNonNegativeInt(item && item.amount);
  return item && item.cycle === "yearly" ? amt : amt * 12;
}

export function computeStats(items) {
  const list = Array.isArray(items) ? items : [];
  const activeItems = list.filter((it) => Boolean(it.active));
  let monthlyTotal = 0;
  let annualTotal = 0;
  let yearlyPayments = 0;
  const byCategory = {};
  const byPriority = {
    cancel: { count: 0, monthly: 0, annual: 0, done: 0 },
    family: { count: 0, monthly: 0, annual: 0, done: 0 },
    keep: { count: 0, monthly: 0, annual: 0, done: 0 }
  };
  let cloudCount = 0;
  let deliveryCount = 0;
  let mediaCount = 0;
  let doneTotal = 0;

  activeItems.forEach((it) => {
    const m = monthlyCost(it);
    const a = annualCost(it);
    monthlyTotal += m;
    annualTotal += a;
    yearlyPayments += it.cycle === "yearly" ? 1 : 12;

    byCategory[it.category] = (byCategory[it.category] || 0) + m;

    const pKey = PRIORITIES[it.priority] ? it.priority : "cancel";
    byPriority[pKey].count += 1;
    byPriority[pKey].monthly += m;
    byPriority[pKey].annual += a;
    if (it.done) {
      byPriority[pKey].done += 1;
      doneTotal += 1;
    }

    if (it.category === "클라우드") cloudCount += 1;
    if (it.category === "생필품 정기배송") deliveryCount += 1;
    if (it.category === "OTT" || it.category === "음악") mediaCount += 1;
  });

  const riskCount = byPriority.cancel.count + byPriority.family.count;
  let severity = "low";
  if (annualTotal >= 1200000 || byPriority.cancel.count >= 3 || deliveryCount >= 2) {
    severity = "high";
  } else if (annualTotal >= 480000 || byPriority.cancel.count >= 1 || byPriority.family.count >= 2) {
    severity = "mid";
  }

  return {
    activeItems,
    activeCount: activeItems.length,
    monthlyTotal,
    annualTotal,
    yearlyPayments,
    byCategory,
    byPriority,
    cloudCount,
    deliveryCount,
    mediaCount,
    doneTotal,
    riskCount,
    severity
  };
}

export function buildTracePoints(stats) {
  const points = [];
  if (stats.activeCount === 0) {
    points.push("현재 체크된 활성 구독이 없습니다. 왼쪽 목록에서 이용 중인 항목을 선택하거나 직접 추가해 보세요.");
    return points;
  }
  points.push("1년 동안 약 " + stats.yearlyPayments + "회의 자동 결제가 별도 확인 없이 반복되어 총 " + formatKRW(stats.annualTotal) + "이 계좌에서 빠져나갑니다.");
  if (stats.deliveryCount > 0) {
    points.push("생필품 정기배송 " + stats.deliveryCount + "건은 부재 중에도 연간 약 " + (stats.deliveryCount * 12) + "회 물리적 택배 흔적으로 문 앞에 쌓입니다.");
  }
  if (stats.cloudCount > 0) {
    points.push("클라우드 " + stats.cloudCount + "건은 사진·문서·연락처가 담긴 채 유지되므로, 해지 전 백업과 접근 권한 메모를 남겨 두어야 합니다.");
  }
  if (stats.byPriority.family.count > 0) {
    points.push("가족 공유 확인이 필요한 " + stats.byPriority.family.count + "건(연 " + formatKRW(stats.byPriority.family.annual) + ")은 예고 없이 해지하면 가족의 일상 동선까지 끊길 수 있습니다.");
  }
  if (stats.byPriority.cancel.count > 0) {
    points.push("즉시 정리 대상 " + stats.byPriority.cancel.count + "건을 그대로 두면 1년 뒤 " + formatKRW(stats.byPriority.cancel.annual) + "이 그대로 누수됩니다.");
  }
  if (stats.mediaCount > 0 && points.length < 5) {
    points.push("OTT·음악 구독 " + stats.mediaCount + "건은 시청·청취 기록과 로그인 세션이 각 플랫폼에 1년 이상 잔존합니다.");
  }
  return points.slice(0, 5);
}

export function formatTimeHHMM(now = new Date()) {
  return String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
}

export function buildPlainTextReport(stats, now = new Date()) {
  const lines = [];
  const dateStr = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");

  lines.push("[한결 · 디지털 구독·유예 자가진단기 리포트]");
  lines.push("진단일: " + dateStr);
  lines.push("");
  lines.push("■ 핵심 요약");
  lines.push("- 활성 구독: " + stats.activeCount + "건");
  lines.push("- 월간 누수액: " + formatKRW(stats.monthlyTotal));
  lines.push("- 연간 누수액: " + formatKRW(stats.annualTotal) + " (연간 약 " + stats.yearlyPayments + "회 결제)");
  lines.push("- 즉시 정리 절감 가능액: 월 " + formatKRW(stats.byPriority.cancel.monthly) + " / 연 " + formatKRW(stats.byPriority.cancel.annual) + " (" + stats.byPriority.cancel.count + "건)");
  lines.push("- 가족 공유·인수인계 확인 필요: " + stats.byPriority.family.count + "건 (연 " + formatKRW(stats.byPriority.family.annual) + ")");
  lines.push("");
  lines.push("■ 1년 방치 시 남는 디지털 흔적 리포트");
  buildTracePoints(stats).forEach((pt, idx) => {
    lines.push((idx + 1) + ". " + pt);
  });
  lines.push("");
  lines.push("■ 해지 우선순위 체크리스트");
  ["cancel", "family", "keep"].forEach((pKey) => {
    const group = stats.activeItems.filter((it) => it.priority === pKey);
    lines.push("[" + PRIORITIES[pKey].label + " · " + group.length + "건]");
    if (group.length === 0) {
      lines.push("  - 해당 항목 없음");
    } else {
      group.forEach((it) => {
        const mark = it.done ? "[완료]" : "[대기]";
        const cycleStr = it.cycle === "yearly" ? "연 " + formatKRW(it.amount) : "월 " + formatKRW(it.amount);
        lines.push("  " + mark + " " + it.name + " (" + it.category + ", " + cycleStr + ")");
      });
    }
  });
  lines.push("");
  lines.push("※ 본 웹앱은 AI 도구와 협업하여 제작되었습니다. 입력한 정보는 기기 내부에만 저장되며 외부로 전송되지 않습니다.");
  return lines.join("\n");
}

export function sortChecklistItems(activeItems, priorityFilter = "all") {
  const orderMap = { cancel: 0, family: 1, keep: 2 };
  return (Array.isArray(activeItems) ? activeItems : [])
    .filter((it) => priorityFilter === "all" || it.priority === priorityFilter)
    .sort((a, b) => {
      if (orderMap[a.priority] !== orderMap[b.priority]) {
        return orderMap[a.priority] - orderMap[b.priority];
      }
      return annualCost(b) - annualCost(a);
    });
}

export function validateNewSubscriptionInput({ name, rawAmount, category, cycle, priority, memo }, makeId = defaultMakeId) {
  const trimmedName = String(name ?? "").trim();
  const trimmedAmt = String(rawAmount ?? "").trim();
  if (!trimmedName) {
    return { ok: false, field: "name", message: "서비스 또는 품목 이름을 입력해 주세요." };
  }
  const numAmt = Number(trimmedAmt);
  if (trimmedAmt === "" || numAmt < 0 || !Number.isFinite(numAmt)) {
    return { ok: false, field: "amount", message: "0원 이상의 올바른 금액을 입력해 주세요." };
  }
  return {
    ok: true,
    item: {
      id: makeId(),
      name: trimmedName,
      category: CATEGORIES.indexOf(category) > 0 ? category : "생산성·독서",
      amount: Math.round(numAmt),
      cycle: cycle === "yearly" ? "yearly" : "monthly",
      active: true,
      priority: PRIORITIES[priority] ? priority : "cancel",
      done: false,
      memo: String(memo ?? "").trim(),
      isCustom: true
    }
  };
}
