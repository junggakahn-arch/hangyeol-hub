import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ALLOWED_EXTERNAL_NAMESPACES = new Set(["http://www.w3.org/2000/svg"]);
const FORBIDDEN_CROSS_BRAND_TERMS = ["금천", "서은", "오션", "생대구", "밀키트", "RMR", "검로드"];

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function encodeRepoPath(relPath) {
  return relPath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function renderIndexHtml(catalog, hubTokensCss) {
  const { brand, featuredPreview: fp, linkedUtility: lu, companionApps } = catalog;

  const chapterPills = fp.chapters
    .map((ch) => `            <span class="pill">${escapeHtml(ch.pill)}</span>`)
    .join("\n");

  const appCards = companionApps
    .map(
      (app) => `        <article class="card">
          <div class="card-top"><span class="badge">${escapeHtml(app.badge)}</span><span class="card-meta">${escapeHtml(app.meta)}</span></div>
          <h3>${escapeHtml(app.title)}</h3>
          <div class="sub">${escapeHtml(app.workSubtitle)}</div>
          <p>${escapeHtml(app.description)}</p>
          <div class="card-foot">
            <span class="card-meta">${escapeHtml(app.footMeta)}</span>
            <a class="card-link" href="${escapeHtml(encodeRepoPath(app.file))}">${escapeHtml(app.ctaLabel)}</a>
          </div>
        </article>`
    )
    .join("\n\n");

  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#faf7f2">
  <meta name="description" content="${escapeHtml(brand.name)} 작품 무료 체험 허브 — ${escapeHtml(fp.displayTitle)} 1~3화 무료 맛보기와 작품 동반 생활 미니앱 3종.">
  <title>${escapeHtml(brand.name)} — 작품 무료 체험 · 동반 미니앱 허브</title>
  <style>
${hubTokensCss}
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body {
      margin: 0;
      background:
        radial-gradient(ellipse at 85% 0%, rgba(35, 78, 112, .08), transparent 36rem),
        radial-gradient(ellipse at 10% 30%, rgba(154, 75, 44, .06), transparent 30rem),
        var(--bg);
      color: var(--ink);
      font-family: "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", -apple-system, BlinkMacSystemFont, sans-serif;
      line-height: 1.65;
      -webkit-font-smoothing: antialiased;
    }
    a { color: inherit; }
    .wrap { width: min(1040px, calc(100% - 36px)); margin-inline: auto; }
    .topbar {
      border-bottom: 1px solid var(--line);
      background: rgba(250, 247, 242, .9);
      backdrop-filter: blur(8px);
      position: sticky; top: 0; z-index: 20;
    }
    .nav {
      display: flex; align-items: center; justify-content: space-between;
      gap: 16px; padding: 15px 0; flex-wrap: wrap;
    }
    .brand {
      display: inline-flex; align-items: center; gap: 10px;
      text-decoration: none; font-weight: 800; letter-spacing: -.02em;
    }
    .brand-mark {
      display: grid; place-items: center; width: 34px; height: 34px;
      border-radius: 10px; background: var(--blue); color: #fff;
      font-family: "Noto Serif KR", Georgia, serif; font-size: 16px;
    }
    .brand small { display: block; color: var(--muted); font-size: 11px; font-weight: 500; }
    .nav-links { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
    .nav-links a { font-size: 13px; font-weight: 700; text-decoration: none; color: var(--muted); }
    .nav-links a:hover { color: var(--blue); }
    .nav-cta {
      padding: 8px 14px; border-radius: 10px;
      background: var(--blue); color: #fff !important; font-size: 12.5px !important;
    }
    .nav-cta:hover { background: var(--blue-deep); }
    .hero { padding: 62px 0 42px; text-align: center; }
    .eyebrow {
      display: inline-flex; align-items: center; gap: 7px;
      padding: 6px 13px; border-radius: 999px;
      background: var(--blue-soft); color: var(--blue);
      font-size: 12px; font-weight: 800; letter-spacing: .03em;
    }
    h1 {
      margin: 18px auto 14px; max-width: 760px;
      font-family: "Noto Serif KR", "Batang", Georgia, serif;
      font-size: clamp(30px, 5.5vw, 50px); line-height: 1.2; letter-spacing: -.035em;
      word-break: keep-all;
    }
    .hero-copy {
      max-width: 620px; margin: 0 auto; color: var(--muted);
      font-size: clamp(15px, 2vw, 17px); word-break: keep-all;
    }
    .hero-actions {
      display: flex; justify-content: center; flex-wrap: wrap; gap: 11px; margin-top: 26px;
    }
    .btn {
      display: inline-flex; align-items: center; justify-content: center;
      min-height: 46px; padding: 0 20px; border-radius: 12px;
      font-size: 14px; font-weight: 700; text-decoration: none;
      border: 1px solid transparent; transition: transform .16s ease, background .16s ease;
    }
    .btn:hover { transform: translateY(-2px); }
    .btn-primary { background: var(--blue); color: #fff; box-shadow: 0 8px 22px rgba(35, 78, 112, .2); }
    .btn-primary:hover { background: var(--blue-deep); }
    .btn-warm { background: var(--warm-soft); color: var(--warm); border-color: rgba(154, 75, 44, .26); }
    .btn-warm:hover { background: #f8e5db; }
    .btn-quiet { background: var(--paper); color: var(--ink); border-color: var(--line); }
    .btn-quiet:hover { border-color: var(--blue); color: var(--blue); }
    .section { padding: 34px 0; }
    .section-head { margin-bottom: 20px; }
    .kicker { font-size: 11px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: var(--warm); }
    .section-head h2 {
      margin: 6px 0 6px; font-size: clamp(22px, 3.6vw, 30px);
      font-family: "Noto Serif KR", Georgia, serif; letter-spacing: -.03em;
    }
    .section-head p { margin: 0; color: var(--muted); font-size: 14.5px; }
    .featured-card {
      display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(240px, .75fr);
      gap: 26px; align-items: center;
      padding: clamp(24px, 4vw, 38px);
      background: var(--paper); border: 1px solid var(--line);
      border-radius: 24px; box-shadow: var(--shadow);
    }
    .featured-img {
      width: 100%; border-radius: 16px; border: 1px solid var(--line); display: block;
    }
    .pill-row { display: flex; flex-wrap: wrap; gap: 7px; margin: 14px 0 20px; }
    .pill {
      padding: 5px 10px; border-radius: 999px; font-size: 12px; font-weight: 700;
      background: #f4f0e8; color: #3d4854;
    }
    .featured-card h3 {
      margin: 10px 0 8px; font-size: clamp(22px, 3.5vw, 30px);
      font-family: "Noto Serif KR", Georgia, serif; line-height: 1.25;
    }
    .featured-card p { margin: 0 0 12px; color: var(--muted); font-size: 14.5px; word-break: keep-all; }
    .grid {
      display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px;
    }
    .card {
      display: flex; flex-direction: column;
      padding: 24px; background: var(--paper);
      border: 1px solid var(--line); border-radius: var(--radius);
      box-shadow: 0 6px 20px rgba(30, 36, 43, .04);
      transition: transform .18s ease, border-color .18s ease;
    }
    .card:hover { transform: translateY(-2px); border-color: rgba(35, 78, 112, .35); }
    .card-top {
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
      margin-bottom: 14px;
    }
    .badge {
      display: inline-block; padding: 4px 10px; border-radius: 999px;
      font-size: 11px; font-weight: 800; background: var(--blue-soft); color: var(--blue);
    }
    .badge-warm { background: var(--warm-soft); color: var(--warm); }
    .card h3 { margin: 0 0 6px; font-size: 19px; line-height: 1.35; letter-spacing: -.02em; word-break: keep-all; }
    .card .sub { margin: 0 0 10px; font-size: 12.5px; font-weight: 700; color: var(--warm); }
    .card p { margin: 0 0 18px; color: var(--muted); font-size: 14px; word-break: keep-all; }
    .card-foot {
      margin-top: auto; padding-top: 14px; border-top: 1px solid var(--line);
      display: flex; align-items: center; justify-content: space-between; gap: 10px;
    }
    .card-meta { font-size: 12px; color: var(--muted); font-weight: 600; }
    .card-link {
      display: inline-flex; align-items: center; justify-content: center;
      min-height: 38px; padding: 0 14px; border-radius: 10px;
      background: var(--blue); color: #fff; font-size: 13px; font-weight: 700;
      text-decoration: none;
    }
    .card-link:hover { background: var(--blue-deep); }
    .bottom-cta {
      margin: 24px 0 46px;
      padding: clamp(26px, 4vw, 40px);
      border-radius: 24px;
      background: linear-gradient(135deg, #1b3b55, #295476);
      color: #fff;
      display: flex; align-items: center; justify-content: space-between;
      gap: 22px; flex-wrap: wrap;
    }
    .bottom-cta h2 {
      margin: 0 0 6px; font-size: clamp(21px, 3.5vw, 27px);
      font-family: "Noto Serif KR", Georgia, serif;
    }
    .bottom-cta p { margin: 0; color: rgba(255,255,255,.84); font-size: 14.5px; }
    .bottom-cta .btn-primary { background: #fff; color: var(--blue-deep); }
    .bottom-cta .btn-warm { background: rgba(255,255,255,.15); color: #fff; border-color: rgba(255,255,255,.32); }
    footer {
      border-top: 1px solid var(--line);
      padding: 24px 0 36px;
      color: var(--muted); font-size: 12.5px;
    }
    .footer-inner {
      display: flex; align-items: center; justify-content: space-between;
      gap: 12px; flex-wrap: wrap;
    }
    @media (max-width: 780px) {
      .featured-card { grid-template-columns: 1fr; }
      .grid { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <header class="topbar">
    <nav class="nav wrap" aria-label="주요 메뉴">
      <a class="brand" href="#top">
        <span class="brand-mark">${escapeHtml(brand.mark)}</span>
        <span>${escapeHtml(brand.name)}<small>${escapeHtml(brand.tagline)}</small></span>
      </a>
      <div class="nav-links">
        <a href="#preview">신간 맛보기</a>
        <a href="#apps">동반 미니앱</a>
        <a href="${escapeHtml(lu.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(lu.navLabel)}</a>
        <a class="nav-cta" href="${escapeHtml(fp.purchaseUrl)}" target="_blank" rel="noopener noreferrer">완결판 구매 (${escapeHtml(fp.priceLabel)}) ↗</a>
      </div>
    </nav>
  </header>

  <main id="top" class="wrap">
    <section class="hero">
      <span class="eyebrow">${escapeHtml(brand.eyebrow)}</span>
      <h1>이야기를 먼저 읽고,<br>일상의 도구를 바로 써 보세요</h1>
      <p class="hero-copy">${escapeHtml(brand.name)}의 신간 장편소설 ${escapeHtml(fp.displayTitle)} 1~3화 무료 맛보기와 작품 속 생활 도구 3종을 로그인·결제·외부 전송 없이 브라우저에서 바로 체험할 수 있습니다.</p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="${escapeHtml(fp.previewFile)}">${escapeHtml(fp.shortDisplayTitle)} 1~3화 무료 맛보기</a>
        <a class="btn btn-warm" href="${escapeHtml(fp.purchaseUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(fp.shortDisplayTitle)} 완결판 구매 (${escapeHtml(fp.priceLabel)}) ↗</a>
        <a class="btn btn-quiet" href="${escapeHtml(lu.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(lu.heroLabel)}</a>
      </div>
    </section>

    <section class="section" id="preview" aria-labelledby="preview-title">
      <div class="section-head">
        <div class="kicker">${escapeHtml(fp.kicker)}</div>
        <h2 id="preview-title">${escapeHtml(fp.sectionHeading)}</h2>
        <p>${escapeHtml(fp.sectionSub)}</p>
      </div>
      <article class="featured-card">
        <div>
          <span class="badge badge-warm">${escapeHtml(fp.badge)}</span>
          <h3>${escapeHtml(fp.title)}</h3>
          <p>${escapeHtml(fp.description)}</p>
          <div class="pill-row">
${chapterPills}
          </div>
          <div class="hero-actions" style="justify-content:flex-start;margin-top:8px;">
            <a class="btn btn-primary" href="${escapeHtml(fp.previewFile)}">1~3화 바로 읽기 →</a>
            <a class="btn btn-warm" href="${escapeHtml(fp.purchaseUrl)}" target="_blank" rel="noopener noreferrer">완결판 (${escapeHtml(fp.priceLabel)}) 구매하기 ↗</a>
          </div>
        </div>
        <div>
          <img class="featured-img" src="${escapeHtml(fp.coverImage)}" alt="${escapeHtml(fp.coverAlt)}" loading="lazy">
        </div>
      </article>
    </section>

    <section class="section" id="apps" aria-labelledby="apps-title">
      <div class="section-head">
        <div class="kicker">Companion Mini-Apps</div>
        <h2 id="apps-title">${escapeHtml(brand.name)} 작품 동반 무료 미니앱</h2>
        <p>모든 기록은 내 기기 브라우저(localStorage)에만 저장되며 외부 서버로 전송되지 않습니다.</p>
      </div>
      <div class="grid">
${appCards}

        <article class="card">
          <div class="card-top"><span class="badge badge-warm">${escapeHtml(lu.badge)}</span><span class="card-meta">${escapeHtml(lu.meta)}</span></div>
          <h3>${escapeHtml(lu.title)}</h3>
          <div class="sub">${escapeHtml(lu.workSubtitle)}</div>
          <p>${escapeHtml(lu.description)}</p>
          <div class="card-foot">
            <span class="card-meta">${escapeHtml(lu.footMeta)}</span>
            <a class="card-link" href="${escapeHtml(lu.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(lu.ctaLabel)}</a>
          </div>
        </article>
      </div>
    </section>

    <section class="bottom-cta" aria-labelledby="bottom-cta-title">
      <div>
        <h2 id="bottom-cta-title">${escapeHtml(fp.displayTitle)} 완결판 만나보기</h2>
        <p>1~3화 무료 맛보기에 이어 ${escapeHtml(fp.totalChaptersLabel)} 전편을 단행본(${escapeHtml(fp.priceLabel)})으로 소장하실 수 있습니다.</p>
      </div>
      <div class="hero-actions" style="margin-top:0;">
        <a class="btn btn-primary" href="${escapeHtml(fp.purchaseUrl)}" target="_blank" rel="noopener noreferrer">완결판 구매하기 (${escapeHtml(fp.priceLabel)}) ↗</a>
        <a class="btn btn-warm" href="${escapeHtml(lu.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(lu.navLabel)}</a>
      </div>
    </section>
  </main>

  <footer>
    <div class="footer-inner wrap">
      <span>© ${escapeHtml(brand.copyrightYear)} ${escapeHtml(brand.name)}(${escapeHtml(brand.englishName)})</span>
      <span>${escapeHtml(brand.aiDisclosure)}</span>
    </div>
  </footer>
</body>
</html>
`;
}

function renderPreviewHtml(catalog, hubTokensCss, previewBodyHtml) {
  const { brand, featuredPreview: fp, linkedUtility: lu, previewFontStorageKey } = catalog;
  const chapterLinks = fp.chapters
    .map((ch) => `        <a class="chip" href="#${escapeHtml(ch.id)}">${escapeHtml(ch.label)}</a>`)
    .join("\n");

  const tokensWithPreviewSize = hubTokensCss.replace(
    /(\n\s*\})$/,
    `\n      --font-size: 17px;$1`
  );

  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#faf7f2">
  <meta name="description" content="${escapeHtml(brand.name)} 장편소설 ${escapeHtml(fp.displayTitle)} 1~3화 무료 맛보기.">
  <title>${escapeHtml(fp.displayTitle)} 1~3화 무료 맛보기 — ${escapeHtml(brand.name)}</title>
  <style>
${tokensWithPreviewSize}
    * { box-sizing: border-box; }
    html { scroll-behavior: smooth; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--ink);
      font-family: "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", -apple-system, BlinkMacSystemFont, sans-serif;
      line-height: 1.85;
      -webkit-font-smoothing: antialiased;
    }
    a { color: inherit; }
    .topbar {
      position: sticky; top: 0; z-index: 20;
      background: rgba(250, 247, 242, .94);
      backdrop-filter: blur(8px);
      border-bottom: 1px solid var(--line);
    }
    .topbar-inner {
      width: min(920px, calc(100% - 32px));
      margin: 0 auto;
      padding: 12px 0;
      display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
    }
    .back-link {
      text-decoration: none; font-weight: 700; font-size: 14px; color: var(--blue);
    }
    .top-nav { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .chip {
      display: inline-flex; align-items: center; justify-content: center;
      padding: 6px 11px; border-radius: 999px; border: 1px solid var(--line);
      background: var(--paper); font-size: 12px; font-weight: 700; text-decoration: none;
      color: var(--ink); cursor: pointer;
    }
    .chip:hover { border-color: var(--blue); color: var(--blue); }
    .chip-cta {
      background: var(--blue); color: #fff; border-color: var(--blue);
    }
    .chip-cta:hover { background: #193b57; color: #fff; }
    .hero {
      width: min(740px, calc(100% - 32px));
      margin: 36px auto 24px;
      padding: 32px 28px;
      background: var(--paper);
      border: 1px solid var(--line);
      border-radius: 20px;
      box-shadow: 0 10px 32px rgba(30, 36, 43, .05);
    }
    .eyebrow {
      display: inline-block; padding: 5px 11px; border-radius: 999px;
      background: var(--blue-soft); color: var(--blue);
      font-size: 12px; font-weight: 800; letter-spacing: .04em;
    }
    .hero h1 {
      margin: 14px 0 8px;
      font-family: "Noto Serif KR", "Batang", Georgia, serif;
      font-size: clamp(26px, 5vw, 38px); line-height: 1.25; letter-spacing: -.03em;
    }
    .hero-sub { margin: 0 0 18px; color: var(--muted); font-size: 15px; }
    .cta-row { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 18px; }
    .btn {
      display: inline-flex; align-items: center; justify-content: center;
      min-height: 44px; padding: 0 18px; border-radius: 12px;
      font-size: 14px; font-weight: 700; text-decoration: none;
      border: 1px solid transparent; transition: transform .15s ease;
    }
    .btn:hover { transform: translateY(-1px); }
    .btn-primary { background: var(--blue); color: #fff; }
    .btn-primary:hover { background: #1a3d5a; }
    .btn-secondary { background: var(--accent-soft); color: var(--accent); border-color: rgba(154, 75, 44, .25); }
    .btn-secondary:hover { background: #f8e5db; }
    .btn-outline { background: var(--paper); color: var(--ink); border-color: var(--line); }
    .reader-controls {
      width: min(740px, calc(100% - 32px));
      margin: 0 auto 18px;
      display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
      font-size: 13px; color: var(--muted);
    }
    .font-btns { display: inline-flex; gap: 6px; }
    .font-btns button {
      padding: 5px 10px; border-radius: 8px; border: 1px solid var(--line);
      background: var(--paper); color: var(--ink); font-size: 12px; font-weight: 700; cursor: pointer;
    }
    .font-btns button.active { background: var(--blue); color: #fff; border-color: var(--blue); }
    main { width: min(740px, calc(100% - 32px)); margin: 0 auto; }
    .chapter {
      background: var(--paper);
      border: 1px solid var(--line);
      border-radius: 20px;
      padding: clamp(24px, 5vw, 44px);
      margin-bottom: 28px;
      box-shadow: 0 8px 28px rgba(30, 36, 43, .04);
    }
    .chapter-head { margin-bottom: 22px; padding-bottom: 16px; border-bottom: 1px solid var(--line); }
    .ch-tag { font-size: 12px; font-weight: 800; color: var(--accent); letter-spacing: .04em; }
    .chapter-head h2 {
      margin: 6px 0 0;
      font-family: "Noto Serif KR", "Batang", Georgia, serif;
      font-size: clamp(22px, 4vw, 28px); line-height: 1.3; letter-spacing: -.025em;
    }
    .ch-figure { margin: 0 0 24px; }
    .ch-figure img {
      display: block; width: 100%; height: auto; border-radius: 14px;
      border: 1px solid var(--line);
    }
    .chapter-body {
      font-family: "Noto Serif KR", "Batang", "AppleMyungjo", Georgia, serif;
      font-size: var(--font-size);
      line-height: 1.95;
      word-break: keep-all;
    }
    .chapter-body p { margin: 0 0 1.25em; }
    .note-card {
      margin: 1.4em 0; padding: 14px 18px;
      background: #f6f3ed; border-left: 3px solid var(--blue);
      border-radius: 8px; font-family: "Apple SD Gothic Neo", "Noto Sans KR", sans-serif;
      font-size: 0.92em; color: #2b3440;
    }
    .inline-note {
      padding: 2px 6px; border-radius: 5px; background: #f3efe8;
      font-family: "Apple SD Gothic Neo", "Noto Sans KR", sans-serif; font-size: .92em;
    }
    .scene-break { border: 0; border-top: 1px dashed var(--line); margin: 28px 0; }
    .continue-box {
      background: linear-gradient(135deg, #1d3c57, #274f70);
      color: #fff;
      border-radius: 22px;
      padding: clamp(26px, 5vw, 40px);
      margin: 12px 0 42px;
    }
    .continue-box .eyebrow { background: rgba(255,255,255,.16); color: #fff; }
    .continue-box h2 {
      margin: 14px 0 10px; font-size: clamp(22px, 4vw, 29px); line-height: 1.3;
      font-family: "Noto Serif KR", Georgia, serif;
    }
    .continue-box p { margin: 0 0 20px; color: rgba(255,255,255,.86); font-size: 15px; }
    .continue-box .btn-primary { background: #fff; color: #193b57; }
    .continue-box .btn-primary:hover { background: #eef4f9; }
    .continue-box .btn-secondary { background: rgba(255,255,255,.14); color: #fff; border-color: rgba(255,255,255,.32); }
    .continue-box .btn-secondary:hover { background: rgba(255,255,255,.24); }
    footer {
      border-top: 1px solid var(--line);
      padding: 24px 16px 36px;
      text-align: center;
      color: var(--muted);
      font-size: 12.5px;
    }
    footer p { margin: 4px 0; }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <a class="back-link" href="index.html">← ${escapeHtml(brand.name)} 허브</a>
      <nav class="top-nav" aria-label="회차 및 이동">
${chapterLinks}
        <a class="chip" href="${escapeHtml(lu.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(lu.navLabel)}</a>
        <a class="chip chip-cta" href="${escapeHtml(fp.purchaseUrl)}" target="_blank" rel="noopener noreferrer">완결판 구매 (${escapeHtml(fp.priceLabel)}) ↗</a>
      </nav>
    </div>
  </header>

  <section class="hero">
    <span class="eyebrow">${escapeHtml(brand.name)} 장편소설 · 1~3화 무료 맛보기</span>
    <h1>${escapeHtml(fp.displayTitle)}</h1>
    <p class="hero-sub">${escapeHtml(fp.previewHeroSub)}</p>
    <div class="cta-row">
      <a class="btn btn-primary" href="${escapeHtml(fp.purchaseUrl)}" target="_blank" rel="noopener noreferrer">완결판(전 25화) 구매하기 (${escapeHtml(fp.priceLabel)}) ↗</a>
      <a class="btn btn-secondary" href="${escapeHtml(lu.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(lu.previewHeroLabel)}</a>
      <a class="btn btn-outline" href="#ch1">1화 바로 읽기 ↓</a>
    </div>
  </section>

  <div class="reader-controls">
    <span>글자 크기 (기기 내부 저장)</span>
    <div class="font-btns" role="group" aria-label="글자 크기 조절">
      <button type="button" data-size="15">작게</button>
      <button type="button" data-size="17" class="active">보통</button>
      <button type="button" data-size="19">크게</button>
    </div>
  </div>

  <main>
${previewBodyHtml.trimEnd()}

    <section class="continue-box" aria-labelledby="continue-title">
      <span class="eyebrow">무료 맛보기(1~3화) 종료</span>
      <h2 id="continue-title">4화~25화 완결편은 단행본에서 이어 읽으실 수 있습니다</h2>
      <p>${escapeHtml(fp.displayTitle)} 완결판에는 1~25화 전편과 삽화가 수록되어 있습니다. 병원 방문 전 질문과 처방을 정리할 수 있는 ‘02. 3분 진료 수첩’ 무료 웹앱도 함께 활용해 보세요.</p>
      <div class="cta-row">
        <a class="btn btn-primary" href="${escapeHtml(fp.purchaseUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(fp.displayTitle)} 완결판 (${escapeHtml(fp.priceLabel)}) ↗</a>
        <a class="btn btn-secondary" href="${escapeHtml(lu.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(lu.previewContinueLabel)}</a>
        <a class="btn btn-secondary" href="index.html">${escapeHtml(brand.name)} 허브로 돌아가기</a>
      </div>
    </section>
  </main>

  <footer>
    <p>© ${escapeHtml(brand.copyrightYear)} ${escapeHtml(brand.name)}(${escapeHtml(brand.englishName)}) · ${escapeHtml(fp.previewFooterNote)}</p>
    <p>${escapeHtml(brand.aiDisclosure)}</p>
  </footer>

  <script>
    (function () {
      var KEY = '${previewFontStorageKey}';
      var btns = document.querySelectorAll('.font-btns button');
      function applySize(sz) {
        document.documentElement.style.setProperty('--font-size', sz + 'px');
        btns.forEach(function (b) {
          b.classList.toggle('active', b.getAttribute('data-size') === String(sz));
        });
      }
      try {
        var saved = localStorage.getItem(KEY);
        if (saved === '15' || saved === '17' || saved === '19') applySize(saved);
      } catch (e) {}
      btns.forEach(function (b) {
        b.addEventListener('click', function () {
          var sz = b.getAttribute('data-size');
          applySize(sz);
          try { localStorage.setItem(KEY, sz); } catch (e) {}
        });
      });
    })();
  </script>
</body>
</html>
`;
}

const INLINE_SCRIPT_MARKER = "<!-- INLINE_SCRIPT -->";

export function bundleInlineScripts(modules, bootstrapCall) {
  const sections = modules.map(({ label, code }) => {
    if (/<\/script/i.test(code)) {
      throw new Error(`[bundle] ${label}: contains forbidden </script sequence`);
    }
    if (/^\s*export\s+default\b/m.test(code)) {
      throw new Error(`[bundle] ${label}: export default is not supported for inline bundling`);
    }
    if (/^\s*export\s*\{/m.test(code)) {
      throw new Error(`[bundle] ${label}: export { ... } is not supported for inline bundling`);
    }
    if (/\bimport\s*\(/.test(code)) {
      throw new Error(`[bundle] ${label}: dynamic import() is not supported for inline bundling`);
    }

    const stripped = code
      .replace(/^import\s+[\s\S]*?\s+from\s+["'][^"']+["'];?\s*$/gm, "")
      .replace(/^export\s+(?=(?:async\s+)?(?:function|const|let|var|class)\b)/gm, "")
      .trim();

    const indented = stripped
      .split("\n")
      .map((line) => (line.length > 0 ? `      ${line}` : ""))
      .join("\n");

    return `      /* --- ${label} --- */\n${indented}`;
  });

  const boot = bootstrapCall ? `\n\n      ${bootstrapCall}();` : "";
  return `<script>\n    (function () {\n      "use strict";\n\n${sections.join("\n\n")}${boot}\n    })();\n  </script>`;
}

export function build(rootDir, { write = true } = {}) {
  const catalog = JSON.parse(fs.readFileSync(path.join(rootDir, "catalog.json"), "utf8"));
  const hubTokensCss = fs.readFileSync(path.join(rootDir, "src/shared/hub-tokens.css"), "utf8").trimEnd();
  const previewBodyHtml = fs.readFileSync(path.join(rootDir, catalog.featuredPreview.previewBodyFile), "utf8");

  const outputs = {
    "index.html": renderIndexHtml(catalog, hubTokensCss),
    [catalog.featuredPreview.previewFile]: renderPreviewHtml(catalog, hubTokensCss, previewBodyHtml),
  };

  const appsToInline = catalog.companionApps.filter((app) => Boolean(app.sourceDir));
  if (appsToInline.length > 0) {
    const runtimeCode = fs.readFileSync(path.join(rootDir, "src/shared/offline-runtime.mjs"), "utf8");
    for (const app of appsToInline) {
      const templatePath = path.join(rootDir, app.sourceDir, "template.html");
      const enginePath = path.join(rootDir, app.sourceDir, "engine.mjs");
      const viewPath = path.join(rootDir, app.sourceDir, "view.mjs");
      const templateHtml = fs.readFileSync(templatePath, "utf8");
      if (!templateHtml.includes(INLINE_SCRIPT_MARKER)) {
        throw new Error(`[build] ${app.sourceDir}/template.html missing ${INLINE_SCRIPT_MARKER} marker`);
      }
      const engineCode = fs.readFileSync(enginePath, "utf8");
      const viewCode = fs.readFileSync(viewPath, "utf8");
      const inlineScript = bundleInlineScripts(
        [
          { label: "src/shared/offline-runtime.mjs", code: runtimeCode },
          { label: `${app.sourceDir}/engine.mjs`, code: engineCode },
          { label: `${app.sourceDir}/view.mjs`, code: viewCode },
        ],
        app.bootstrap
      );
      outputs[app.file] = templateHtml.replace(INLINE_SCRIPT_MARKER, () => inlineScript);
    }
  }

  if (write) {
    for (const [relPath, content] of Object.entries(outputs)) {
      const dest = path.join(rootDir, relPath);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, content, "utf8");
    }
  }

  return outputs;
}

function stripNonVisibleHtml(html) {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, " ");
}

function extractLocalRefs(html) {
  const refs = [];
  const pattern = /\b(?:href|src)\s*=\s*"([^"]+)"/gi;
  let match;
  while ((match = pattern.exec(html)) !== null) {
    const raw = match[1].trim();
    if (!raw || raw.startsWith("#") || raw.startsWith("http://") || raw.startsWith("https://") || raw.startsWith("mailto:") || raw.startsWith("data:")) {
      continue;
    }
    const clean = raw.split("#")[0].split("?")[0];
    if (clean) {
      refs.push(decodeURIComponent(clean));
    }
  }
  return refs;
}

function listHtmlFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".html"))
    .sort()
    .map((f) => path.join(dir, f));
}

export function verify(rootDir) {
  const errors = [];
  const catalogPath = path.join(rootDir, "catalog.json");
  if (!fs.existsSync(catalogPath)) {
    return { ok: false, errors: ["[catalog] Missing catalog.json"] };
  }
  const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));
  const appsDir = path.join(rootDir, "apps");
  const appFiles = listHtmlFiles(appsDir);

  // 1. Offline single-file check on apps/*.html
  for (const appFile of appFiles) {
    const rel = path.relative(rootDir, appFile);
    const html = fs.readFileSync(appFile, "utf8");
    const urls = html.match(/https?:\/\/[^\s"'<>]+/gi) || [];
    for (const url of urls) {
      if (!ALLOWED_EXTERNAL_NAMESPACES.has(url)) {
        errors.push(`[offline-apps] ${rel}: unexpected external URL ${url}`);
      }
    }
    if (/<script[^>]+src\s*=/i.test(html)) {
      errors.push(`[offline-apps] ${rel}: external <script src> is forbidden`);
    }
    if (/<link[^>]+href\s*=/i.test(html)) {
      errors.push(`[offline-apps] ${rel}: external <link href> is forbidden`);
    }
    if (/\bfetch\s*\(|XMLHttpRequest|sendBeacon/.test(html)) {
      errors.push(`[offline-apps] ${rel}: network call API is forbidden`);
    }
  }

  // 2. Local links & assets integrity on hub pages
  const hubPages = ["index.html", catalog.featuredPreview.previewFile];
  for (const page of hubPages) {
    const full = path.join(rootDir, page);
    if (!fs.existsSync(full)) {
      errors.push(`[local-links] Missing hub page: ${page}`);
      continue;
    }
    const html = fs.readFileSync(full, "utf8");
    for (const ref of extractLocalRefs(html)) {
      const target = path.join(rootDir, ref);
      if (!fs.existsSync(target)) {
        errors.push(`[local-links] ${page}: missing target ${ref}`);
      }
    }
  }

  // 3. Raw Markdown artifacts in rendered HTML text nodes
  const allHtmlFiles = [
    ...hubPages.map((p) => path.join(rootDir, p)).filter((p) => fs.existsSync(p)),
    ...appFiles,
  ];
  for (const file of allHtmlFiles) {
    const rel = path.relative(rootDir, file);
    const text = stripNonVisibleHtml(fs.readFileSync(file, "utf8"));
    if (text.includes("**")) {
      errors.push(`[raw-markdown] ${rel}: found raw '**' in rendered text`);
    }
    if (text.includes("`")) {
      errors.push(`[raw-markdown] ${rel}: found stray backtick in rendered text`);
    }
  }

  // 4. Catalog parity, AI disclosure, and cross-brand scan
  const indexHtmlPath = path.join(rootDir, "index.html");
  const indexHtml = fs.existsSync(indexHtmlPath) ? fs.readFileSync(indexHtmlPath, "utf8") : "";
  for (const app of catalog.companionApps) {
    const fullApp = path.join(rootDir, app.file);
    if (!fs.existsSync(fullApp)) {
      errors.push(`[catalog-and-brand] Missing companion app file: ${app.file}`);
      continue;
    }
    const appHtml = fs.readFileSync(fullApp, "utf8");
    const encodedHref = encodeRepoPath(app.file);
    if (!indexHtml.includes(escapeHtml(app.title))) {
      errors.push(`[catalog-and-brand] index.html missing app title: ${app.title}`);
    }
    if (!indexHtml.includes(escapeHtml(app.workSubtitle))) {
      errors.push(`[catalog-and-brand] index.html missing app subtitle: ${app.workSubtitle}`);
    }
    if (!indexHtml.includes(encodedHref)) {
      errors.push(`[catalog-and-brand] index.html missing encoded link: ${encodedHref}`);
    }
    if (!appHtml.includes(app.expectedHeading)) {
      errors.push(`[catalog-and-brand] ${app.file} missing expected heading: ${app.expectedHeading}`);
    }
    if (!appHtml.includes(app.localStorageKey)) {
      errors.push(`[catalog-and-brand] ${app.file} missing localStorage key: ${app.localStorageKey}`);
    }
  }

  for (const page of hubPages) {
    const full = path.join(rootDir, page);
    if (fs.existsSync(full)) {
      const html = fs.readFileSync(full, "utf8");
      if (!html.includes("AI 도구와 협업하여")) {
        errors.push(`[catalog-and-brand] ${page}: missing AI collaboration disclosure`);
      }
    }
  }

  const listSourceFiles = (dir) => {
    if (!fs.existsSync(dir)) return [];
    const results = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        results.push(...listSourceFiles(full));
      } else if (/\.(?:mjs|js|html|css)$/i.test(entry.name)) {
        results.push(full);
      }
    }
    return results.sort();
  };
  const scanTargets = [
    ...allHtmlFiles,
    ...listSourceFiles(path.join(rootDir, "src")),
    catalogPath,
    path.join(rootDir, "GLOSSARY.md"),
    path.join(rootDir, "README.md"),
  ];
  const adrDir = path.join(rootDir, "docs/adr");
  if (fs.existsSync(adrDir)) {
    for (const f of fs.readdirSync(adrDir).filter((n) => n.endsWith(".md"))) {
      scanTargets.push(path.join(adrDir, f));
    }
  }
  for (const target of scanTargets) {
    if (!fs.existsSync(target)) continue;
    const rel = path.relative(rootDir, target);
    const content = fs.readFileSync(target, "utf8");
    for (const term of FORBIDDEN_CROSS_BRAND_TERMS) {
      if (content.includes(term)) {
        errors.push(`[catalog-and-brand] ${rel}: forbidden cross-brand term "${term}"`);
      }
    }
  }

  // 5. Build drift check
  try {
    const expectedOutputs = build(rootDir, { write: false });
    for (const [relPath, expected] of Object.entries(expectedOutputs)) {
      const full = path.join(rootDir, relPath);
      if (!fs.existsSync(full)) {
        errors.push(`[build-drift] Missing built file: ${relPath}`);
      } else {
        const actual = fs.readFileSync(full, "utf8");
        if (actual !== expected) {
          errors.push(`[build-drift] ${relPath} differs from build() output`);
        }
      }
    }
  } catch (err) {
    errors.push(`[build-drift] build() failed: ${err.message}`);
  }

  return { ok: errors.length === 0, errors };
}

function main() {
  const command = process.argv[2];
  const rootDir = process.cwd();

  if (command === "build") {
    const outputs = build(rootDir, { write: true });
    console.log(`Built ${Object.keys(outputs).length} file(s): ${Object.keys(outputs).join(", ")}`);
    return;
  }

  if (command === "verify") {
    const result = verify(rootDir);
    if (!result.ok) {
      console.error(`FAIL (${result.errors.length} issue(s)):`);
      for (const err of result.errors) {
        console.error(`  - ${err}`);
      }
      process.exitCode = 1;
      return;
    }
    console.log("PASS: offline-apps, local-links, raw-markdown, catalog-and-brand, build-drift");
    return;
  }

  console.error("Usage: node scripts/hub-pipeline.mjs <build|verify>");
  process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
