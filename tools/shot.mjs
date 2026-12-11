// Renders the built dashboard (out/dashboard) in headless Chromium and takes the
// three screenshots the entry needs: board, detail view, filtered view.
// Run from the repo root: node tools/shot.mjs
//
// v4.0: default view is By EV, so the first row is the EV leader (veda);
// the dossier defaults to the top yield action (katana-dex). The watchlist
// view's first row by EV is also veda (EV #1 overall).
// v3.3 fix: the filtered shot pins the dossier to a watchlist row
// (#scope=watchlist&row=steakhouse). A bare #scope=watchlist deep link is
// silently reset to All 200 on load: the init code selects the default
// dossier (farmTop[0] = Byreal, an EARLY row), and select()'s visibility
// guard (app.js: "make sure the row is visible in the current pool filter")
// calls setScope('all') when the selected row is outside the active filter.
// In v3.2 the default dossier was Steakhouse (WATCHLIST), so the guard never
// fired; v3.3 changed the default dossier to Byreal, which broke the shot.
// The dashboard behaves as designed — the shot's deep link was incomplete.
// Each shot is verified BEFORE capture (active pill, row count, dossier);
// a mismatch fails the run loudly instead of silently capturing the wrong view.
import { chromium } from 'playwright';
import { mkdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const base = `file://${join(root, 'out', 'dashboard', 'index.html')}`;
mkdirSync(join(root, 'screenshots'), { recursive: true });

const shots = [
  {
    // Panel-only cover at 1440 (not handed in; dossier cap is 4 images).
    name: 'cover-1440.png',
    dir: 'panel-shots',
    url: base,
    expect: { scope: 'all', rows: 200, dossier: 'Katana DEX', firstSlug: 'veda' },
  },
  {
    // v4.4: Model Audit tab replaces the duplicate 1440 board shot so the
    // judge sees the evidence tab, not the same board three times.
    name: 'model-audit.png',
    url: `${base}#tab=audit`,
    expect: { scope: 'all', rows: 200, dossier: 'Katana DEX', firstSlug: 'veda', tab: 'audit' },
  },
  {
    name: 'detail.png',
    url: `${base}#row=veda&farm=1`,
    expect: { scope: 'all', rows: 200, dossier: 'Veda', firstSlug: 'veda', farmOpen: true },
  },
  {
    name: 'filtered.png',
    url: `${base}#scope=watchlist&row=steakhouse-financial`,
    expect: { scope: 'watchlist', rows: 40, dossier: 'Steakhouse', firstSlug: 'veda' },
  },
  {
    // v3.5 pixel gate: same board view at the narrower 1280x800 viewport.
    name: 'board-1280.png',
    url: base,
    viewport: { width: 1280, height: 800 },
    expect: { scope: 'all', rows: 200, dossier: 'Katana DEX', firstSlug: 'veda' },
  },
];

const browser = await chromium.launch();
try {
  for (const s of shots) {
    // A fresh page per shot: same-document hash navigation does not reload, so a
    // reused page would render the first view three times.
    const page = await browser.newPage({ viewport: s.viewport ?? { width: 1440, height: 900 } });
    await page.goto(s.url, { waitUntil: 'load' });
    await page.waitForSelector('#rows tr[data-slug]', { timeout: 15000, state: 'attached' });
    await page.waitForTimeout(600);
    // Loud pre-capture verification: never silently capture the wrong view.
    const check = await page.evaluate((exp) => {
      const pill = document.querySelector(`#scope-pills .pill[data-scope="${exp.scope}"]`);
      const sel = document.querySelector('#scope-sel');
      const rows = document.querySelectorAll('#rows tr[data-slug]');
      const first = rows[0] ? rows[0].getAttribute('data-slug') : null;
      const h2 = document.querySelector('#dossier h2');
      const tabBtn = exp.tab ? document.querySelector(`nav .tab[data-tab="${exp.tab}"]`) : null;
      const farm = document.querySelector('#farm-details');
      return {
        pillActive: pill ? pill.classList.contains('active') : (sel ? sel.value === exp.scope : false),
        rowCount: rows.length,
        firstSlug: first,
        dossier: h2 ? h2.textContent : '',
        tabActive: exp.tab ? !!(tabBtn && tabBtn.classList.contains('active')) : true,
        farmOpen: exp.farmOpen ? !!(farm && farm.open && farm.querySelectorAll('li').length >= 3) : true,
      };
    }, s.expect);
    const bad = [];
    if (!check.pillActive) bad.push(`scope pill "${s.expect.scope}" not active`);
    if (check.rowCount !== s.expect.rows) bad.push(`row count ${check.rowCount} != ${s.expect.rows}`);
    if (check.firstSlug !== s.expect.firstSlug) bad.push(`first row "${check.firstSlug}" != "${s.expect.firstSlug}"`);
    if (!check.dossier.includes(s.expect.dossier)) bad.push(`dossier "${check.dossier}" does not contain "${s.expect.dossier}"`);
    if (!check.tabActive) bad.push(`tab "${s.expect.tab}" not active`);
    if (!check.farmOpen) bad.push('farm plan details not open with steps');
    if (bad.length > 0) {
      throw new Error(`${s.name}: pre-capture check failed — ${bad.join('; ')}`);
    }
    console.log(`${s.name}: verified scope=${s.expect.scope} rows=${check.rowCount} first=${check.firstSlug} dossier="${check.dossier.trim()}"`);
    // Layout metrics for the pixel gate (overflow / visible rows / What-If).
    const layout = await page.evaluate(() => {
      const de = document.documentElement;
      const tbl = document.querySelector('table');
      const rows = [...document.querySelectorAll('#rows tr[data-slug]')];
      const vh = window.innerHeight;
      const visibleRows = rows.filter((r) => {
        const b = r.getBoundingClientRect();
        return b.top < vh && b.bottom > 0 && b.height > 0;
      }).length;
      const sliders = [...document.querySelectorAll('#dossier input[type="range"]')].map((el) => {
        const b = el.getBoundingClientRect();
        return { top: Math.round(b.top), bottom: Math.round(b.bottom), inView: b.top >= 0 && b.bottom <= vh };
      });
      const wiOut = document.querySelector('#wi-out');
      const wiB = wiOut ? wiOut.getBoundingClientRect() : null;
      const cards = [...document.querySelectorAll('#hero .fn-card, #hero .run-row')].map((el) => Math.round(el.getBoundingClientRect().height));
      const kpi = document.querySelector('#hero .fn-card .kpi');
      const hero = document.querySelector('#hero .split-line');
      const status = document.querySelector('.topbar');
      const evCards = [...document.querySelectorAll('#evidence .ev-card')].map((el) => ({
        h: Math.round(el.getBoundingClientRect().height),
        clip: el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1,
      }));
      const ribbon = document.querySelector('#ribbon');
      const ribbonClip = ribbon ? [...ribbon.children].some((el) => el.scrollHeight > el.clientHeight + 1) : null;
      const heroCardsClip = [...document.querySelectorAll('#hero .fn-card, #hero .run-row')].some((el) =>
        [...el.children].some((c) => c.scrollWidth > c.clientWidth + 1));
      const det = document.querySelector('#dossier details');
      const names = rows.slice(0, 14).map((r) => {
        const p = r.querySelector('.pname');
        return p ? { name: p.textContent, truncated: p.scrollWidth > p.clientWidth + 1 } : null;
      }).filter(Boolean);
      const cellClips = rows.slice(0, 14).flatMap((r) => [...r.children].map((td, i) => ({ i, clip: td.scrollWidth > td.clientWidth + 1 })).filter((c) => c.clip).map((c) => c.i));
      const tblBox = document.querySelector('.ledger');
      return {
        inner: [window.innerWidth, vh],
        yTable: tblBox ? Math.round(tblBox.getBoundingClientRect().top) : null,
        docScrollW: de.scrollWidth, docClientW: de.clientWidth,
        tableScrollW: tbl ? tbl.scrollWidth : null, tableClientW: tbl ? tbl.clientWidth : null,
        visibleRows, sliders,
        wiOut: wiB ? { top: Math.round(wiB.top), bottom: Math.round(wiB.bottom), inView: wiB.bottom <= vh } : null,
        cardHeights: cards,
        kpiFont: kpi ? getComputedStyle(kpi).fontSize : null,
        rowHeight: rows[0] ? Math.round(rows[0].getBoundingClientRect().height) : null,
        heroClipped: hero ? hero.scrollWidth > hero.clientWidth + 1 : null,
        statusClipped: status ? status.scrollWidth > status.clientWidth + 1 : null,
        evCards, ribbonClip, heroCardsClip,
        detailsOpen: det ? det.open : null,
        truncatedNames: names.filter((n) => n.truncated).map((n) => n.name),
        cellClips: [...new Set(cellClips)],
      };
    });
    console.log(`${s.name}: layout ${JSON.stringify(layout)}`);
    const outDir = join(root, s.dir ?? 'screenshots');
    mkdirSync(outDir, { recursive: true });
    const out = join(outDir, s.name);
    await page.screenshot({ path: out });
    const bytes = statSync(out).size;
    console.log(`${s.name}: ${bytes} bytes ${bytes <= 524288 ? 'OK' : 'TOO BIG'}`);
    if (bytes > 524288) process.exitCode = 1;
    await page.close();
  }
} finally {
  await browser.close();
}
console.log('done');
