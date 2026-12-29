import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { build, bundleInlineScripts, encodeRepoPath, verify } from "../scripts/hub-pipeline.mjs";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function makeFixture(mutate) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hangyeol-hub-test-"));
  const appRel = "apps/한결_테스트_미니앱_2026-12-28.html";
  const catalog = {
    brand: {
      name: "한결",
      englishName: "Hangyeol",
      mark: "한",
      tagline: "테스트 허브",
      eyebrow: "테스트",
      copyrightYear: 2026,
      aiDisclosure: "AI 도구와 협업하여 제작되었습니다.",
    },
    featuredPreview: {
      title: "테스트 소설",
      displayTitle: "『테스트 소설』",
      shortDisplayTitle: "『테스트』",
      badge: "무료 공개",
      kicker: "Test",
      sectionHeading: "테스트 맛보기",
      sectionSub: "설명",
      description: "본문",
      previewHeroSub: "요약",
      previewFile: "3min-preview.html",
      previewBodyFile: "src/preview/3min-body.html",
      coverImage: "assets/cover.jpg",
      coverAlt: "표지",
      chapters: [{ id: "ch1", label: "1화", pill: "1화. 시작" }],
      purchaseUrl: "https://junggakahn.gumroad.com/l/test",
      priceLabel: "$9",
      totalChaptersLabel: "4~25화",
      previewFooterNote: "창작물",
    },
    linkedUtility: {
      badge: "연계 생활 도구",
      meta: "테스트",
      navLabel: "도구 ↗",
      heroLabel: "도구 열기 ↗",
      previewHeroLabel: "도구 열기 ↗",
      previewContinueLabel: "도구 열기 ↗",
      title: "테스트 도구",
      workSubtitle: "연계",
      description: "설명",
      footMeta: "외부",
      ctaLabel: "열기 ↗",
      url: "https://junggakahn-arch.github.io/zero-cost-miniapps/test.html",
    },
    companionApps: [
      {
        badge: "동반 미니앱 01",
        meta: "무료",
        title: "테스트 미니앱",
        workSubtitle: "『테스트』 동반 웹앱",
        description: "설명",
        footMeta: "오프라인",
        ctaLabel: "바로 열기 →",
        file: appRel,
        expectedHeading: "테스트 미니앱",
        localStorageKey: "hangyeol_test_v1",
      },
    ],
    previewFontStorageKey: "hangyeol_preview_fontsize",
  };

  fs.mkdirSync(path.join(dir, "apps"), { recursive: true });
  fs.mkdirSync(path.join(dir, "assets"), { recursive: true });
  fs.mkdirSync(path.join(dir, "src/shared"), { recursive: true });
  fs.mkdirSync(path.join(dir, "src/preview"), { recursive: true });

  fs.writeFileSync(path.join(dir, "catalog.json"), JSON.stringify(catalog, null, 2), "utf8");
  fs.writeFileSync(path.join(dir, "assets/cover.jpg"), "fake", "utf8");
  fs.writeFileSync(path.join(dir, "src/shared/hub-tokens.css"), "    :root {\n      --bg: #faf7f2;\n    }", "utf8");
  fs.writeFileSync(path.join(dir, "src/preview/3min-body.html"), "<article id=\"ch1\"><p>깨끗한 본문입니다.</p></article>\n", "utf8");
  fs.writeFileSync(
    path.join(dir, appRel),
    "<!DOCTYPE html><html><head><title>테스트 미니앱</title></head><body><h1>테스트 미니앱</h1><svg xmlns=\"http://www.w3.org/2000/svg\"></svg><script>var K='hangyeol_test_v1';</script></body></html>",
    "utf8"
  );
  fs.writeFileSync(path.join(dir, "GLOSSARY.md"), "# Test\n", "utf8");
  fs.writeFileSync(path.join(dir, "README.md"), "# Test\n", "utf8");

  build(dir, { write: true });
  if (mutate) mutate(dir, appRel);
  return dir;
}

test("encodeRepoPath percent-encodes Korean path segments while preserving slashes", () => {
  assert.equal(
    encodeRepoPath("apps/한결_테스트_2026-12-28.html"),
    "apps/%ED%95%9C%EA%B2%B0_%ED%85%8C%EC%8A%A4%ED%8A%B8_2026-12-28.html"
  );
});

test("build and verify pass on a clean fixture (SVG namespace allowed)", () => {
  const dir = makeFixture();
  try {
    const res = verify(dir);
    assert.equal(res.ok, true, res.errors.join("\n"));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("verify rejects external URL and fetch() inside apps/*.html", () => {
  const dir = makeFixture((d, appRel) => {
    const fp = path.join(d, appRel);
    fs.writeFileSync(fp, fs.readFileSync(fp, "utf8").replace("</body>", "<script>fetch('https://example.com')</script></body>"), "utf8");
  });
  try {
    const res = verify(dir);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes("[offline-apps]") && e.includes("https://example.com")));
    assert.ok(res.errors.some((e) => e.includes("[offline-apps]") && e.includes("network call")));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("verify rejects broken local asset reference", () => {
  const dir = makeFixture((d) => {
    fs.rmSync(path.join(d, "assets/cover.jpg"));
  });
  try {
    const res = verify(dir);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes("[local-links]") && e.includes("assets/cover.jpg")));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("verify rejects raw Markdown backticks and ** in rendered HTML text", () => {
  const dir = makeFixture((d) => {
    fs.writeFileSync(
      path.join(d, "src/preview/3min-body.html"),
      "<article id=\"ch1\"><blockquote class=\"note-card\">항목A` `항목B **강조**</blockquote></article>\n",
      "utf8"
    );
    build(d, { write: true });
  });
  try {
    const res = verify(dir);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes("[raw-markdown]") && e.includes("backtick")));
    assert.ok(res.errors.some((e) => e.includes("[raw-markdown]") && e.includes("**")));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("verify rejects cross-brand forbidden keyword", () => {
  const dir = makeFixture((d) => {
    fs.writeFileSync(path.join(d, "README.md"), "# 금천 혼입 테스트\n", "utf8");
  });
  try {
    const res = verify(dir);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes("[catalog-and-brand]") && e.includes("금천")));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("verify rejects catalog parity mismatch when localStorage key is missing", () => {
  const dir = makeFixture((d, appRel) => {
    const fp = path.join(d, appRel);
    fs.writeFileSync(fp, fs.readFileSync(fp, "utf8").replace("hangyeol_test_v1", "wrong_key"), "utf8");
  });
  try {
    const res = verify(dir);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes("[catalog-and-brand]") && e.includes("hangyeol_test_v1")));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("verify rejects build drift on hand-edited index.html", () => {
  const dir = makeFixture((d) => {
    const fp = path.join(d, "index.html");
    fs.writeFileSync(fp, fs.readFileSync(fp, "utf8") + "\n<!-- drift -->\n", "utf8");
  });
  try {
    const res = verify(dir);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes("[build-drift]")));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("verify passes on real hangyeol-hub repository", () => {
  const res = verify(REPO_ROOT);
  assert.equal(res.ok, true, res.errors.join("\n"));
});

test("bundleInlineScripts strips single/multi-line import and export and rejects unsafe constructs", () => {
  const bundled = bundleInlineScripts(
    [
      {
        label: "a.mjs",
        code: "import { foo } from './x.mjs';\nexport const VAL = 42;\nexport function add(a, b) { return a + b; }\n"
      },
      {
        label: "b.mjs",
        code: "import {\n  VAL,\n  add\n} from './a.mjs';\nexport async function run() { return add(VAL, 1); }\n"
      }
    ],
    "run"
  );
  assert.ok(!/^import\s/m.test(bundled));
  assert.ok(!/^export\s/m.test(bundled));
  assert.ok(bundled.includes("run();"));

  const scriptMatch = bundled.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(scriptMatch);
  assert.doesNotThrow(() => new vm.Script(scriptMatch[1]));

  assert.throws(
    () => bundleInlineScripts([{ label: "bad.mjs", code: "const s = '</script>';" }]),
    /<\/script/i
  );
  assert.throws(
    () => bundleInlineScripts([{ label: "bad.mjs", code: "export default 1;" }]),
    /export default/
  );
});

test("verify detects build drift on hand-edited inlined apps/*.html", () => {
  const dir = makeFixture((d, appRel) => {
    const catalogPath = path.join(d, "catalog.json");
    const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
    catalog.companionApps[0].sourceDir = "src/apps/demo";
    catalog.companionApps[0].bootstrap = "initDemo";
    fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2), "utf8");

    fs.mkdirSync(path.join(d, "src/apps/demo"), { recursive: true });
    fs.writeFileSync(path.join(d, "src/shared/offline-runtime.mjs"), "export function helper() { return 1; }\n", "utf8");
    fs.writeFileSync(
      path.join(d, "src/apps/demo/template.html"),
      "<!DOCTYPE html><html><body><h1>테스트 미니앱</h1><!-- INLINE_SCRIPT --></body></html>\n",
      "utf8"
    );
    fs.writeFileSync(
      path.join(d, "src/apps/demo/engine.mjs"),
      "export const KEY = 'hangyeol_test_v1';\n",
      "utf8"
    );
    fs.writeFileSync(
      path.join(d, "src/apps/demo/view.mjs"),
      "import { helper } from '../../shared/offline-runtime.mjs';\nimport { KEY } from './engine.mjs';\nexport function initDemo() { return [KEY, helper()]; }\n",
      "utf8"
    );

    build(d, { write: true });
    const appPath = path.join(d, appRel);
    fs.writeFileSync(appPath, fs.readFileSync(appPath, "utf8") + "<!-- hand edit -->\n", "utf8");
  });

  try {
    const res = verify(dir);
    assert.equal(res.ok, false);
    assert.ok(res.errors.some((e) => e.includes("[build-drift]") && e.includes("apps/")));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("all 3 real built companion mini-apps compile cleanly via vm.Script and do not leak window.__latestBillText", () => {
  const catalog = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "catalog.json"), "utf8"));
  assert.equal(catalog.companionApps.length, 3);
  for (const app of catalog.companionApps) {
    const html = fs.readFileSync(path.join(REPO_ROOT, app.file), "utf8");
    const matches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    assert.equal(matches.length, 1, `${app.file}: expected exactly 1 inline <script>`);
    assert.doesNotThrow(() => new vm.Script(matches[0][1], { filename: app.file }));
    assert.equal(html.includes("window.__latestBillText"), false, `${app.file}: should not leak window.__latestBillText`);
  }
});

