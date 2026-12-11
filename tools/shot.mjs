// Renders the built dashboard (out/dashboard) in headless Chromium and takes the
// three screenshots the entry needs: board, detail view, filtered view.
// Run from the repo root: node tools/shot.mjs
//
// v4.2: default view is By $25K Yield, so row 1 = hero card 1 (katana-dex)
// and the dossier defaults to it. Detail shot pins By EV + veda (EV #1).
// Filtered watchlist shot keeps default yield sort (first = reti-pooling)
// with the dossier pinned to steakhouse-financial.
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
    name: 'board.png',
    url: base,
    expect: { scope: 'all', rows: 200, dossier: 'Katana DEX', firstSlug: 'katana-dex' },
  },
  {
    name: 'detail.png',
    url: `${base}#sort=ev&row=veda`,
    expect: { scope: 'all', rows: 200, dossier: 'Veda', firstSlug: 'veda' },
  },
  {
    name: 'filtered.png',
    url: `${base}#scope=watchlist&row=steakhouse-financial`,
    expect: { scope: 'watchlist', rows: 40, dossier: 'Steakhouse', firstSlug: 'reti-pooling' },
  },
  {
    // v3.5 pixel gate: same board view at the narrower 1280x800 viewport.
    name: 'board-1280.png',
    url: base,
    viewport: { width: 1280, height: 800 },
    expect: { scope: 'all', rows: 200, dossier: 'Katana DEX', firstSlug: 'katana-dex' },
  },
];

const browser = await chromium.launch();
try {
  for (const s of shots) {
    // A fresh page per shot: same-document hash navigation does not reload, so a
    // reused page would render the first view three times.
    const page = await browser.newPage({ viewport: s.viewport ?? { width: 1440, height: 900 } });
    await page.goto(s.url, { waitUntil: 'load' });
    await page.waitForSelector('#rows tr[data-slug]', { timeout: 15000 });
    await page.waitForTimeout(600);
    // Loud pre-capture verification: never silently capture the wrong view.
    const check = await page.evaluate((exp) => {
      const pill = document.querySelector(`#scope-pills .pill[data-scope="${exp.scope}"]`);
      const sel = document.querySelector('#scope-sel');
      const rows = document.querySelectorAll('#rows tr[data-slug]');
      const first = rows[0] ? rows[0].getAttribute('data-slug') : null;
      const h2 = document.querySelector('#dossier h2');
      return {
        pillActive: pill ? pill.classList.contains('active') : (sel ? sel.value === exp.scope : false),
        rowCount: rows.length,
        firstSlug: first,
        dossier: h2 ? h2.textContent : '',
      };
    }, s.expect);
    const bad = [];
    if (!check.pillActive) bad.push(`scope pill "${s.expect.scope}" not active`);
    if (check.rowCount !== s.expect.rows) bad.push(`row count ${check.rowCount} != ${s.expect.rows}`);
    if (check.firstSlug !== s.expect.firstSlug) bad.push(`first row "${check.firstSlug}" != "${s.expect.firstSlug}"`);
    if (!check.dossier.includes(s.expect.dossier)) bad.push(`dossier "${check.dossier}" does not contain "${s.expect.dossier}"`);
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
      const cards = [...document.querySelectorAll('#hero .fn-card')].map((el) => Math.round(el.getBoundingClientRect().height));
      const kpi = document.querySelector('#hero .fn-card .kpi');
      const hero = document.querySelector('#hero .split-line');
      const status = document.querySelector('.topbar');
      const proofCols = [...document.querySelectorAll('#proof .col')].map((el) => ({
        h: Math.round(el.getBoundingClientRect().height),
        clip: [...el.children].some((c) => c.scrollWidth > c.clientWidth + 1),
      }));
      const heroEl = document.querySelector('#hero');
      const heroClip = heroEl ? [...heroEl.querySelectorAll('.hero-title,.hero-sub')].some((c) => c.scrollWidth > c.clientWidth + 1) : null;
      const thead = document.querySelector('.board-table thead');
      const yTableStart = thead ? Math.round(thead.getBoundingClientRect().top) : null;
      const headerH = status ? Math.round(status.getBoundingClientRect().height) : null;
      const proofEl = document.querySelector('#proof');
      const proofH = proofEl ? Math.round(proofEl.getBoundingClientRect().height) : null;
      const kpiFonts = [...document.querySelectorAll('#hero .fn-card .kpi')].map((el) => getComputedStyle(el).fontSize);
      const form = document.querySelector('#dossier .formnote');
      const formulaVisible = form ? !form.closest('details') && form.getBoundingClientRect().height > 0 : false;
      const heroCard1 = document.querySelector('#hero .fn-card');
      const heroCard1Slug = heroCard1 ? heroCard1.getAttribute('data-slug') : null;
      const tierText = document.body.innerText;
      const sortYieldActive = document.querySelector('#sort-pills .pill[data-sort="yield"]')?.classList.contains('active') ?? null;
      const heroCardsClip = [...document.querySelectorAll('#hero .fn-card')].some((el) =>
        [...el.children].some((c) => c.scrollWidth > c.clientWidth + 1));
      const det = document.querySelector('#dossier details');
      const names = rows.slice(0, 14).map((r) => {
        const p = r.querySelector('.pname');
        return p ? { name: p.textContent, truncated: p.scrollWidth > p.clientWidth + 1 } : null;
      }).filter(Boolean);
      const cellClips = rows.slice(0, 14).flatMap((r) => [...r.children].map((td, i) => ({ i, clip: td.scrollWidth > td.clientWidth + 1 })).filter((c) => c.clip).map((c) => c.i));
      return {
        inner: [window.innerWidth, vh],
        docScrollW: de.scrollWidth, docClientW: de.clientWidth,
        tableScrollW: tbl ? tbl.scrollWidth : null, tableClientW: tbl ? tbl.clientWidth : null,
        visibleRows, sliders,
        wiOut: wiB ? { top: Math.round(wiB.top), bottom: Math.round(wiB.bottom), inView: wiB.bottom <= vh } : null,
        cardHeights: cards,
        kpiFont: kpi ? getComputedStyle(kpi).fontSize : null,
        rowHeight: rows[0] ? Math.round(rows[0].getBoundingClientRect().height) : null,
        heroClipped: hero ? hero.scrollWidth > hero.clientWidth + 1 : null,
        statusClipped: status ? status.scrollWidth > status.clientWidth + 1 : null,
        proofCols, heroClip, yTableStart, headerH, proofH, kpiFonts,
        formulaVisible, heroCard1Slug, sortYieldActive,
        hasCycleFarm: tierText.includes('CYCLE-FARM'),
        hasSkipDiluted: tierText.includes('SKIP-DILUTED'),
        hasStrict12m: tierText.includes('strict 12m 0/200'),
        heroCardsClip,
        detailsOpen: det ? det.open : null,
        truncatedNames: names.filter((n) => n.truncated).map((n) => n.name),
        cellClips: [...new Set(cellClips)],
      };
    });
    console.log(`${s.name}: layout ${JSON.stringify(layout)}`);
    // Hard pixel gate (R19): y_table <= 275 @1280, no proof/hero clipping,
    // formula visible, tier labels + strict-12m verbatim, row1 = hero card 1
    // on the default board shots.
    const gate = [];
    if (layout.docScrollW > layout.docClientW + 1) gate.push(`doc overflow ${layout.docScrollW}>${layout.docClientW}`);
    if ((s.viewport?.width ?? 1440) <= 1280 && layout.yTableStart > 275) gate.push(`yTableStart ${layout.yTableStart} > 275`);
    if (layout.proofCols.some((c) => c.clip)) gate.push('proof strip clip');
    if (layout.heroClip) gate.push('hero head clip');
    if (layout.heroCardsClip) gate.push('hero card clip');
    if (!layout.formulaVisible) gate.push('inspector formula not visible');
    if (!layout.hasCycleFarm || !layout.hasSkipDiluted) gate.push('tier labels missing');
    if (!layout.hasStrict12m) gate.push('strict 12m 0/200 missing');
    if (s.name.startsWith('board') && layout.heroCard1Slug !== s.expect.firstSlug) gate.push('row1 != hero card1');
    if (layout.truncatedNames.length) gate.push(`truncated names ${layout.truncatedNames.join(',')}`);
    if (gate.length) throw new Error(`${s.name}: pixel gate failed — ${gate.join('; ')}`);
    const out = join(root, 'screenshots', s.name);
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
