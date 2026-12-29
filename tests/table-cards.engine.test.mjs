import test from "node:test";
import assert from "node:assert/strict";
import {
  MENU_DATA,
  QUESTION_DECK,
  createDefaultTablePrefs,
  parseTablePrefs,
  serializeTablePrefs,
  pickRandom,
  drawMenu,
  getCurrentCard,
  nextCardIndex,
  pad2,
  buildTableSummaryLine
} from "../src/apps/table-cards/engine.mjs";

test("pickRandom uses injected rng, retries on exclude, and handles 0/1 item lists", () => {
  assert.equal(pickRandom([], "a"), "");
  assert.equal(pickRandom(["only"], "only"), "only");

  const seq = [0.0, 0.75];
  let i = 0;
  const rng = () => seq[i++];
  assert.equal(pickRandom(["a", "b"], "a", rng), "b");
  assert.equal(i, 2);
});

test("drawMenu returns valid items for all 3 conditions and 4 relations", () => {
  Object.keys(MENU_DATA).forEach((condition) => {
    Object.keys(QUESTION_DECK).forEach((relation) => {
      const menu = drawMenu(condition, relation, {}, () => 0.25);
      assert.ok(MENU_DATA[condition].main.includes(menu.main));
      assert.ok(MENU_DATA[condition].side.includes(menu.side));
      assert.ok(MENU_DATA[condition].soup.includes(menu.soup));
      assert.equal(menu.note, MENU_DATA[condition].notes[relation]);
    });
  });
});

test("getCurrentCard and nextCardIndex wrap around deck length", () => {
  const rel = "가족";
  const lastIdx = QUESTION_DECK[rel].length - 1;
  const card = getCurrentCard(rel, { [rel]: lastIdx });
  assert.equal(card.displayNum, QUESTION_DECK[rel].length);
  assert.equal(card.total, QUESTION_DECK[rel].length);

  const wrapped = nextCardIndex(rel, { [rel]: lastIdx });
  assert.equal(wrapped[rel], 0);
  assert.equal(pad2(1), "01");
  assert.equal(pad2(12), "12");
});

test("parseTablePrefs validates and recovers while serializeTablePrefs preserves schema", () => {
  assert.equal(parseTablePrefs(null), null);
  assert.equal(parseTablePrefs([]), null);

  const sanitized = parseTablePrefs({
    relation: "없는관계",
    condition: "없는컨디션",
    cardIndex: { "가족": 3, "혼밥": 999, "연인/친구": -1, "직장/동료": 2.5 }
  });
  assert.deepEqual(sanitized, {
    relation: "가족",
    condition: "따뜻하게",
    cardIndex: { "가족": 3, "혼밥": 0, "연인/친구": 0, "직장/동료": 0 }
  });

  const defaults = createDefaultTablePrefs();
  assert.deepEqual(serializeTablePrefs({ ...defaults, extra: "ignored" }), {
    relation: "가족",
    condition: "따뜻하게",
    cardIndex: { "가족": 0, "혼밥": 0, "연인/친구": 0, "직장/동료": 0 }
  });
});

test("buildTableSummaryLine preserves exact display format", () => {
  const line = buildTableSummaryLine({
    relation: "가족",
    condition: "따뜻하게",
    cardIndex: { "가족": 0, "혼밥": 0, "연인/친구": 0, "직장/동료": 0 },
    menu: { main: "두부 버섯전골", side: "시금치 된장무침", soup: "구수한 보리차" }
  });
  assert.equal(
    line,
    `[가족 · 따뜻하게] 오늘 저녁: 두부 버섯전골 + 시금치 된장무침 + 구수한 보리차 | 질문: "${QUESTION_DECK["가족"][0][0]}"`
  );
});
