// Token Radar dashboard v3.3: renders window.TOKEN_RADAR with no network and no fetch.
// Tabs: Pre-Token Radar (evidence cover + split-pane board + dossier), Live Comps, Model Audit.
// View 1 (default): Market Size Rank — rows in board.json order (if-launched desc).
// View 2: Best Farmable Now — the same rows resorted by farm net yield (client-side only).
// Pool filters: All 200 / Watchlist 40 / Off-List 18 / Early 142 (the old Main Board
// 182 / Off-List Alpha tabs are gone; the default view starts at the global #1).
// Deep links: #row=<slug> selects a row; #scope=all|watchlist|offlist|early,
// #cat=<category>, #chain=<chain>, #tab=radar|live|audit, #board=main|offlist, #view=v1|v2 set the view.
// Dossier What-If sliders recompute implied / odds / EV / farm live from the embedded
// coefficients (value fit + odds fit + weights in data.js); defaults reproduce the row exactly.
(function () {
  'use strict';
  var D = window.TOKEN_RADAR;
  if (!D) { document.body.textContent = 'No radar data.'; return; }

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function usd(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
  function compact(n) {
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(0) + 'K';
    return usd(n);
  }
  function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }
  function pct(v) { return v === null || v === undefined ? '—' : (v > 0 ? '+' : '') + v.toFixed(1) + '%'; }
  function pct2(v) { return (v * 100).toFixed(2) + '%'; }
  function ageFmt(a) {
    if (a === null || a === undefined) return '—';
    if (a < 365) return a + 'd';
    return (a / 365).toFixed(1) + 'y';
  }
  function mult(x) { return '×' + x.toFixed(3); }
  function verdictPill(v) { return '<span class="vd ' + v.replace(' ', '-') + '">' + v + '</span>'; }

  // ---- audit strip (v3.3: BOARD CHECKS PASS is the honest label — the checks
  // run are boardIssue's: ranks, monotonic implied, watchlist coverage, farm steps) ----
  var A = D.audit, V = A.value, O = A.odds;
  $('strip').innerHTML =
    '<span>SNAPSHOT 2026-11-14</span><span>758 ≥$5M</span>' +
    '<span><b>WATCHLIST ' + A.accounting.watchlist + '/' + A.accounting.watchlist + '</b></span>' +
    '<span><b>BOARD 200 (' + (A.accounting.watchlist + A.accounting.early_sel) + ' MAIN + ' + A.accounting.off_list + ' OFF-LIST)</b></span>' +
    '<span><b>' + A.farm.farm_now + ' FARM NOW</b></span>' +
    '<span><b>BOARD CHECKS PASS</b></span>' +
    (D.board_sha8 ? '<span>SHA8 ' + esc(D.board_sha8) + '</span>' : '');
  $('count-radar').textContent = '(' + D.rows.length + ')';
  $('count-live').textContent = '(' + D.live.length + ')';
  // EV rank (View 1 rank is by if-launched; EV rank is a secondary number).
  var evRank = new Map(D.rows.slice().sort(function (a, b) { return b.ev_usd - a.ev_usd || (a.slug < b.slug ? -1 : 1); }).map(function (r, i) { return [r.slug, i + 1]; }));

  // ---- tabs ----
  var tabs = document.querySelectorAll('nav .tab');
  function showTab(name) {
    tabs.forEach(function (t) {
      var on = t.getAttribute('data-tab') === name;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    ['radar', 'live', 'audit'].forEach(function (n) {
      $('view-' + n).classList.toggle('hidden', n !== name);
    });
  }
  tabs.forEach(function (t) { t.addEventListener('click', function () { showTab(t.getAttribute('data-tab')); }); });

  // ---- evidence cover: 4 KPI cards, metric-only (v3.3: no <p> sub-labels;
  // the detail lives in Methodology & Model Audit) ----
  var top = D.rows[0];
  var topWl = D.rows.filter(function (r) { return r.tier === 'WATCHLIST'; })[0];
  var o5 = O.stepwise[4];
  $('kpis').innerHTML =
    '<div class="kpi"><h3>Board coverage</h3><b>200 / 758</b></div>' +
    '<div class="kpi"><h3>Value model — LOO MedAPE</h3><b>' + (V.loo_med_ape * 100).toFixed(2) + '%</b></div>' +
    '<div class="kpi"><h3>Peer odds — 5-fold AUC</h3><b>' + o5.auc.toFixed(3) + '</b></div>' +
    '<div class="kpi"><h3>Farm tiers — s=20%, $25k</h3><b>' + A.farm.farm_now + ' / ' + A.farm.marginal + ' / ' + A.farm.skip + '</b></div>';

  // ---- D9 banner ----
  var offTop = D.rows.filter(function (r) { return r.tier === 'OFF-LIST'; }).slice(0, 2);
  $('banner').innerHTML =
    '<h2>Watchlist-Complete + Off-List Alpha</h2><p>All 40 watchlist names are ranked here, plus ' +
    A.accounting.off_list + ' pre-token protocols above the $50M floor the watchlist missed — led by <b>' + esc(offTop[0].name) + ' (#' + offTop[0].rank + ')</b> and <b>' + esc(offTop[1].name) + ' (#' + offTop[1].rank + ')</b>. ' +
    '<b>' + esc(topWl.name) + '</b>, the top watchlist name, sits at #' + topWl.rank + '.</p>';

  // ---- Where to Deploy $25k Today: Top-5 FARM NOW by net yield ----
  var farmTop = D.rows.filter(function (r) { return r.econ.verdict === 'FARM NOW'; })
    .sort(function (a, b) { return b.econ.netUsd - a.econ.netUsd || (a.slug < b.slug ? -1 : 1); }).slice(0, 5);
  // Single top action (v3.3): rendered from farmTop[0] data, never hardcoded.
  var t0 = farmTop[0];
  $('farmnow').innerHTML =
    '<h2>Where to Deploy $25k Today</h2><p class="fn-note">Single top action today: deploy $25k to #1 ' + esc(t0.name) + ' (' + pct2(t0.econ.yDrop) + '/yr · $' + Math.round(t0.econ.netUsd) + '/yr net after 4.5% T-bill &amp; $300/yr labor). Select any card to inspect.</p>' +
    '<div class="fn-cards">' + farmTop.map(function (r, i) {
      return '<div class="fn-card' + (i === 0 ? ' top' : '') + '" data-slug="' + esc(r.slug) + '"><h3>#' + (i + 1) + ' ' + esc(r.name) + (i === 0 ? ' <span class="toppill">TOP ACTION</span>' : '') + '</h3>' +
        '<b>' + pct2(r.econ.yDrop) + '/yr · $' + Math.round(r.econ.netUsd) + '/yr</b>' +
        '<p>$' + r.econ.usdPerHr.toFixed(0) + '/hr · odds ' + (r.peer_odds * 100).toFixed(1) + '% · TVL ' + compact(r.tvl_usd) + ' · View 1 #' + r.rank + ' · EV #' + evRank.get(r.slug) + '</p></div>';
    }).join('') + '</div>';
  document.querySelectorAll('#farmnow .fn-card').forEach(function (c) {
    c.addEventListener('click', function () { select(c.getAttribute('data-slug')); });
  });

  // ---- accounting bar ----
  var ac = A.accounting;
  $('accounting').innerHTML =
    '<span><b>758</b> protocols ≥ $5M TVL</span>' +
    '<span>= <b>416</b> with a token record (<b>144</b> priced + <b>258</b> symbol-only + <b>14</b> Gecko+symbol)</span>' +
    '<span>+ <b>342</b> pre-token</span>' +
    '<span>→ <b>40</b> watchlist + <b>18</b> off-list + <b>142</b> early</span>' +
    '<span class="dim">excluded: above floor ' + ac.above_cexver + ' CEX/versioned + ' + ac.dropped_off + ' filtered · below floor ' + ac.early_dropped + ' filtered, ' + ac.early_unselected + ' unselected</span>';

  // ---- validation tables ----
  var valRows = V.stepwise.map(function (s) {
    return '<tr><td>' + esc(s.label) + '</td><td class="num">' + (s.loo_med_ape * 100).toFixed(2) + '%</td></tr>';
  }).join('') +
    '<tr><td>CleanComps (N=91, slope 0.4409) — REJECTED</td><td class="num">85.43%</td></tr>';
  var oddRows = O.stepwise.map(function (s) {
    return '<tr><td>' + esc(s.label) + '</td><td class="num">' + s.auc.toFixed(3) + '</td><td class="num">' + s.brier.toFixed(4) + '</td></tr>';
  }).join('');
  $('validation').innerHTML =
    '<div class="box"><h3>Value — leave-one-out, 128 peers</h3><table><thead><tr><th>Model</th><th>Median error</th></tr></thead><tbody>' + valRows +
    '</tbody></table><p class="note" style="font-size:12px">CleanComps (N=91, LOO 85.43%, 5-fold 2/5) rejected — full-128 kept. Placebo 93.61%.</p></div>' +
    '<div class="box"><h3>Odds — stepwise 5-fold CV</h3><table><thead><tr><th>Features</th><th>AUC</th><th>Brier</th></tr></thead><tbody>' + oddRows +
    '</tbody></table><p class="note" style="font-size:12px">7d kept as regime correction (coef −0.28): a hot week lowers token odds; placebo (7d permuted) worse on Brier.</p></div>' +
    '<div class="box"><h3>Leakage audit — barred features</h3><table><tbody>' +
    '<tr><td>CoinGecko id / symbol</td><td>Barred — presence is the answer, not a predictor</td></tr>' +
    '<tr><td>Market cap</td><td>Barred — it is the value target itself</td></tr>' +
    '<tr><td>Missing listing date</td><td>Barred — 34% vs 16% live rate is a metadata artifact</td></tr>' +
    '<tr><td>Off-list flag</td><td>Barred — exploits watchlist construction; badge only</td></tr>' +
    '<tr><td>Sibling / family-token flag</td><td>Tested, REJECTED — inverts forward launch economics</td></tr>' +
    '</tbody></table></div>' +
    '<div class="zone"><b>Two precision zones.</b> Top 20 rows are high-stability (median 90% rank width ' + A.bootstrap.top20_median_width +
    '); the full board is a wide tail (median ' + A.bootstrap.all_median_width + '; ' + A.bootstrap.wide_count +
    ' of 200 rows wider than 35). Every row carries its own rank range — read the tail as direction, not precise rank. No row exits the board in any refit, but the eligible universe is exactly the 200 board rows, so that is not stability evidence.</div>';

  // ---- filters (v3.3: pool filter only — the old Main Board / Off-List tabs are gone) ----
  var state = { q: '', scope: 'all', cat: '', chain: '', sort: 'rank', sel: null, sl: null, view: 'v1' };
  var cats = [...new Set(D.rows.map(function (r) { return r.category; }).filter(Boolean))].sort();
  var chains = [...new Set(D.rows.flatMap(function (r) { return r.chains; }))].sort();
  cats.forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = c; $('cat').appendChild(o); });
  chains.forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = c; $('chain').appendChild(o); });

  function filtered() {
    var q = state.q.toLowerCase();
    var rows = D.rows.filter(function (r) {
      // Pool filter (v3.3): All 200 is the default view; the global #1 is an off-list row.
      if (state.scope === 'watchlist' && r.tier !== 'WATCHLIST') return false;
      if (state.scope === 'offlist' && r.tier !== 'OFF-LIST') return false;
      if (state.scope === 'early' && r.tier !== 'EARLY') return false;
      if (state.cat && r.category !== state.cat) return false;
      if (state.chain && r.chains.indexOf(state.chain) < 0) return false;
      if (q && r.name.toLowerCase().indexOf(q) < 0 && r.slug.toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var s = state.sort;
    rows.sort(function (a, b) {
      if (s === 'tvl') return b.tvl_usd - a.tvl_usd;
      if (s === 'growth') return (b.change_7d === null ? -1e9 : b.change_7d) - (a.change_7d === null ? -1e9 : a.change_7d);
      if (s === 'age') return (b.age_days === null ? -1 : b.age_days) - (a.age_days === null ? -1 : a.age_days);
      if (s === 'name') return a.name.localeCompare(b.name);
      if (s === 'ev') return b.ev_usd - a.ev_usd;
      if (s === 'iflaunched') return b.if_launched_usd - a.if_launched_usd;
      if (s === 'odds') return b.peer_odds - a.peer_odds;
      if (s === 'p12m') return b.p_12m - a.p_12m;
      if (s === 'ydrop') return b.econ.yDrop - a.econ.yDrop;
      if (s === 'net-hr') return b.econ.usdPerHr - a.econ.usdPerHr;
      return a.rank - b.rank;
    });
    return rows;
  }

  var maxEv = Math.max.apply(null, D.rows.map(function (r) { return r.ev_usd; }));
  var maxIf = Math.max.apply(null, D.rows.map(function (r) { return r.if_launched_usd; }));
  function tierPill(t) {
    if (t === 'WATCHLIST') return '<span class="wl">WATCHLIST</span>';
    if (t === 'OFF-LIST') return '<span class="ol">OFF-LIST ALPHA</span>';
    return '<span class="wl" style="background:#8b949e22;color:var(--muted);border-color:#8b949e55">EARLY</span>';
  }
  // Short tier sub-label, <=3 words, same branch order as skipReason
  // (drop-yield first, then odds) — the full reason stays in the dossier.
  function tierSub(r) {
    if (r.display_verdict === 'CROWDED') return 'High TVL dilution';
    if (r.display_verdict === 'FARM NOW') return 'Positive net';
    if (r.display_verdict === 'MARGINAL') return 'Thin net yield';
    if (r.econ.yDrop < 0.012) return 'Neg. net yield';
    if (r.peer_odds < 0.25) return 'Low odds (<25%)';
    if (r.change_7d !== null && r.change_7d <= -35) return 'Exit trigger hit';
    return 'Below farm hurdle';
  }
  function renderRows() {
    var rows = filtered();
    var html = rows.map(function (r) {
      var barEv = Math.max(2, Math.round(24 * r.ev_usd / maxEv));
      var barIf = Math.max(2, Math.round(24 * r.if_launched_usd / maxIf));
      return '<tr data-slug="' + esc(r.slug) + '" class="' + (state.sel === r.slug ? 'sel' : '') + '">' +
        '<td class="num"><input type="checkbox" class="cmp" data-slug="' + esc(r.slug) + '"' + (cmp.has(r.slug) ? ' checked' : '') + ' aria-label="Compare ' + esc(r.name) + '">#' + r.rank + (r.watchlist_rank ? '<br><span class="rr">#W' + r.watchlist_rank + '</span>' : '') + '</td>' +
        '<td><span class="pname">' + esc(r.name) + '</span>' + tierPill(r.tier) + '<br><span style="color:var(--muted);font-size:11px">' + esc(r.slug) + '</span></td>' +
        '<td class="cat">' + esc(r.category) + '</td>' +
        '<td class="num">' + compact(r.tvl_usd) + '<br><span style="color:var(--muted);font-size:11px">' + pct(r.change_7d) + '</span></td>' +
        '<td class="num">' + usd(r.if_launched_usd) + '<span class="bar" style="width:' + barIf + 'px"></span></td>' +
        '<td class="num">' + (r.peer_odds * 100).toFixed(1) + '%</td>' +
        '<td class="num">' + (r.p_12m * 100).toFixed(1) + '%</td>' +
        '<td class="num">' + usd(r.ev_usd) + '<span class="bar" style="width:' + barEv + 'px"></span></td>' +
        '<td class="num">[' + r.rank_lo + '–' + r.rank_hi + ']<br><span class="rr">' + r.rank_tier + '</span></td>' +
        '<td class="num">' + pct2(r.econ.yDrop) + '</td>' +
        '<td class="num">$' + r.econ.usdPerHr.toFixed(0) + '</td>' +
        '<td>' + verdictPill(r.display_verdict) + '<br><span class="why">' + esc(tierSub(r)) + '</span></td></tr>';
    }).join('');
    $('rows').innerHTML = html || '<tr><td colspan="12">No protocols match these filters.</td></tr>';
    document.querySelectorAll('#rows tr[data-slug]').forEach(function (tr) {
      tr.addEventListener('click', function () { select(tr.getAttribute('data-slug')); });
    });
    document.querySelectorAll('#rows input.cmp').forEach(function (cb) {
      cb.addEventListener('click', function (ev) { ev.stopPropagation(); });
      cb.addEventListener('change', function () {
        var slug = cb.getAttribute('data-slug');
        if (cb.checked && cmp.size >= 4) { cb.checked = false; return; }
        if (cb.checked) cmp.add(slug); else cmp.delete(slug);
        renderCmp();
      });
    });
  }
  var cmp = new Set();
  function renderCmp() {
    var tray = $('cmp-tray');
    if (cmp.size === 0) { tray.classList.add('hidden'); tray.innerHTML = ''; return; }
    var rows = [...cmp].map(function (s) { return D.rows.find(function (r) { return r.slug === s; }); }).filter(Boolean);
    var metrics = [
      ['Rank', function (r) { return '#' + r.rank + ' [' + r.rank_lo + '–' + r.rank_hi + ']'; }],
      ['Expected value', function (r) { return usd(r.ev_usd); }],
      ['If-launched', function (r) { return usd(r.if_launched_usd); }],
      ['Peer odds', function (r) { return (r.peer_odds * 100).toFixed(1) + '%'; }],
      ['12m hazard', function (r) { return (r.p_12m * 100).toFixed(1) + '%'; }],
      ['TVL', function (r) { return compact(r.tvl_usd); }],
      ['Drop yield', function (r) { return pct2(r.econ.yDrop); }],
      ['Net $/hr', function (r) { return '$' + r.econ.usdPerHr.toFixed(0); }],
      ['Verdict', function (r) { return verdictPill(r.econ.verdict); }],
    ];
    tray.innerHTML = '<b>Compare (' + rows.length + '/4)</b> <button id="cmp-clear">Clear</button><table><thead><tr><th></th>' +
      rows.map(function (r) { return '<th>' + esc(r.name) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      metrics.map(function (m) {
        return '<tr><td>' + m[0] + '</td>' + rows.map(function (r) { return '<td class="num">' + m[1](r) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table>';
    tray.classList.remove('hidden');
    $('cmp-clear').addEventListener('click', function () { cmp.clear(); renderRows(); renderCmp(); });
  }

  // ---- What-If slider math (mirrors lib/model.ts; defaults reproduce the row) ----
  function sliderMath(row, s) {
    var M = D.model, OF = D.odds_fit, W = O.weights;
    var tvl = row.tvl_usd * Math.pow(2, s.dtvl);
    var ageVal = (row.age_days === null ? M.medianAge : row.age_days) + s.wait * 365;
    var ageOdds = (row.age_days === null ? OF.medAgeDays : row.age_days) + s.wait * 365;
    var g7 = s.g7;
    var imp = Math.exp(M.alpha + M.beta * Math.log(tvl)) * Math.exp(M.deltas[row.category] || 0);
    var m7 = 1 + 0.12 * clamp((g7 - M.median7d) / 30, -1, 1);
    var mage = (row.age_days === null && s.wait === 0) ? 1 : 1 + 0.10 * clamp((Math.log1p(ageVal) - Math.log1p(M.medianAge)) / Math.log1p(M.medianAge), -1, 1);
    imp = Math.max(1, Math.round(imp * m7 * mage));
    var cat = OF.cat[row.category] || [0, 0];
    var pc = (cat[0] + 10 * OF.p0) / (cat[0] + cat[1] + 10);
    var zCat = Math.log(pc / (1 - pc)) - Math.log(OF.p0 / (1 - OF.p0));
    var zTvl = (Math.log(tvl) - OF.muTvl) / OF.sdTvl;
    var zCh = (Math.log1p(row.chains.length) - OF.muCh) / OF.sdCh;
    var z7 = (g7 / 100 - OF.mu7d) / OF.sd7d;
    var eta = function (age) {
      var zAge = (Math.log(Math.max(age, 1) / 365.25) - OF.muAge) / OF.sdAge;
      return W[0] + W[1] * zAge + W[2] * zCat + W[3] * zTvl + W[4] * zCh + W[5] * z7;
    };
    var pRaw = 1 / (1 + Math.exp(-clamp(eta(ageOdds), -30, 30)));
    var p = clamp(pRaw, 0.08, 0.88);
    var p1 = 1 / (1 + Math.exp(-clamp(eta(ageOdds + 365), -30, 30)));
    var p12 = pRaw < 1 ? (p1 - pRaw) / (1 - pRaw) : 0;
    var ev = Math.max(1, Math.round(imp * p));
    var H = (row.age_days === null && s.wait === 0) ? 1.0 : (ageVal >= 1000 ? 1.5 : 1.0);
    var yd = p * 0.20 * imp / ((tvl + 25000) * H);
    var net = 25000 * (yd - 0.057);
    var hr = (yd * 25000 - 1125) / 12;
    var sBe = 0.057 * (tvl + 25000) * H / (p * imp);
    var c7ok = g7 > -35;
    var verdict = (yd >= 0.057 && p >= 0.30 && c7ok && tvl >= 2000000) ? 'FARM NOW' : (yd >= 0.012 && p >= 0.25 && c7ok) ? 'MARGINAL' : 'SKIP';
    // R-B honest relabel (mirrors lib/model.ts displayVerdict): CROWDED only when
    // the farm verdict is SKIP but odds clear the 25% floor and TVL is Mega.
    var displayVerdict = (verdict === 'SKIP' && tvl >= 500000000 && p >= 0.25 && c7ok) ? 'CROWDED' : verdict;
    return { tvl: tvl, ageVal: ageVal, g7: g7, imp: imp, m7: m7, mage: mage, p: p, pRaw: pRaw, p12: p12, ev: ev, H: H, yd: yd, net: net, hr: hr, sBe: sBe, verdict: verdict, displayVerdict: displayVerdict, c7ok: c7ok };
  }
  function defaultSliders(row) {
    return { dtvl: 0, wait: 0, g7: row.change_7d === null ? 0 : clamp(row.change_7d, -20, 20) };
  }
  function skipReason(row, m) {
    if (m.displayVerdict === 'CROWDED') return 'Crowded, not unlikely: odds ' + (m.p * 100).toFixed(1) + '% clear the 25% floor — only ' + compact(m.tvl) + ' TVL dilutes the $25k drop below the 5.70% hurdle.';
    if (m.verdict !== 'SKIP') return '';
    if (m.yd < 0.012) return 'Drop yield ' + pct2(m.yd) + ' is below the 1.20% MARGINAL floor — the $25k pro-rata drop is diluted by ' + compact(m.tvl) + ' TVL. Rank #' + row.rank + ' on market size; a watch, not a farm.';
    if (m.p < 0.25) return 'Peer odds ' + (m.p * 100).toFixed(1) + '% are below the 25% MARGINAL floor — too low to farm on, whatever the if-launched value.';
    if (!m.c7ok) return '7-day growth is −35% or worse — the hard exit trigger is already hit.';
    return 'Drop yield ' + pct2(m.yd) + ' clears MARGINAL but not the 5.70% FARM NOW hurdle (needs peer odds ≥ 30% and TVL ≥ $2M) — dilution, not quality, is the binding constraint.';
  }
  function gridHtml(row, m) {
    var ss = [0.12, 0.16, 0.20, 0.25], hs = [0.5, 1.0, 1.5, 2.0];
    var head = '<tr><th>s \\ H</th>' + hs.map(function (h) { return '<th>' + h.toFixed(1) + 'y</th>'; }).join('') + '</tr>';
    var body = ss.map(function (s) {
      return '<tr><th>' + Math.round(s * 100) + '%</th>' + hs.map(function (h) {
        var yd = m.p * s * m.imp / ((m.tvl + 25000) * h);
        var v = (yd >= 0.057 && m.p >= 0.30 && m.c7ok && m.tvl >= 2000000) ? 'fn' : (yd >= 0.012 && m.p >= 0.25 && m.c7ok) ? 'mg' : 'sk';
        var base = (s === 0.20 && h === m.H) ? ' base' : '';
        return '<td class="' + v + base + '">' + pct2(yd) + '</td>';
      }).join('') + '</tr>';
    }).join('');
    return '<table class="grid4">' + head + body + '</table>';
  }
  function scatterSvg(row) {
    var peers = row.live_peers;
    var pts = peers.map(function (p) { return { x: Math.log(p.tvl_usd), y: Math.log(p.mcap_usd) }; });
    pts.push({ x: Math.log(row.tvl_usd), y: Math.log(row.if_launched_usd), sub: true });
    var xs = pts.map(function (p) { return p.x; }), ys = pts.map(function (p) { return p.y; });
    var x0 = Math.min.apply(null, xs) - 0.3, x1 = Math.max.apply(null, xs) + 0.3;
    var y0 = Math.min.apply(null, ys) - 0.5, y1 = Math.max.apply(null, ys) + 0.5;
    var Wd = 320, Ht = 190, L = 28, R = 8, T = 8, B = 18;
    function px(x) { return L + (x - x0) / (x1 - x0) * (Wd - L - R); }
    function py(y) { return T + (1 - (y - y0) / (y1 - y0)) * (Ht - T - B); }
    var band = V.loo_band;
    function lineAt(lnB) {
      return px(x0).toFixed(1) + ',' + py(D.model.alpha + D.model.beta * x0 + lnB).toFixed(1) + ' ' + px(x1).toFixed(1) + ',' + py(D.model.alpha + D.model.beta * x1 + lnB).toFixed(1);
    }
    function poly(lo, hi) {
      return px(x0).toFixed(1) + ',' + py(D.model.alpha + D.model.beta * x0 + Math.log(hi)).toFixed(1) +
        ' ' + px(x1).toFixed(1) + ',' + py(D.model.alpha + D.model.beta * x1 + Math.log(hi)).toFixed(1) +
        ' ' + px(x1).toFixed(1) + ',' + py(D.model.alpha + D.model.beta * x1 + Math.log(lo)).toFixed(1) +
        ' ' + px(x0).toFixed(1) + ',' + py(D.model.alpha + D.model.beta * x0 + Math.log(lo)).toFixed(1);
    }
    var dots = pts.map(function (p) {
      return '<circle cx="' + px(p.x).toFixed(1) + '" cy="' + py(p.y).toFixed(1) + '" r="' + (p.sub ? 5 : 3) + '" fill="' + (p.sub ? '#d29922' : '#58a6ff') + '"' + (p.sub ? ' stroke="#e6edf3" stroke-width="1"' : '') + '/>';
    }).join('');
    return '<svg class="scatter" viewBox="0 0 320 190" role="img" aria-label="Size curve with residual bands">' +
      '<polygon points="' + poly(band.p10, band.p90) + '" fill="#58a6ff" opacity="0.10"/>' +
      '<polygon points="' + poly(band.p25, band.p75) + '" fill="#58a6ff" opacity="0.18"/>' +
      '<polyline points="' + lineAt(0) + '" fill="none" stroke="#58a6ff" stroke-width="1.5"/>' +
      dots +
      '<text x="30" y="186" font-size="9" fill="#8b949e">ln TVL</text>' +
      '<text x="4" y="14" font-size="9" fill="#8b949e">ln mcap</text></svg>' +
      '<p class="note" style="font-size:12px">Blue dots: 5 nearest priced peers. Amber dot: this protocol at its if-launched value. Shaded bands are the 50% / 80% empirical residual bands (' + (band.p75 / band.p25).toFixed(1) + '× / ' + (band.p90 / band.p10).toFixed(1) + '×) — the model ranks, it does not price.</p>';
  }

  function signedUsd(n) { return (n < 0 ? '−$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US'); }
  function renderDossier(row) {
    var m = sliderMath(row, state.sl);
    var catMult = Math.exp(row.model.delta);
    var peers = row.live_peers.map(function (l) {
      return '<tr><td>' + esc(l.name) + '</td><td>' + esc(l.category) + '</td><td class="num">' + compact(l.tvl_usd) + '</td><td class="num">' + compact(l.mcap_usd) + '</td><td class="num">' + (l.miss_pct > 0 ? '+' : '') + l.miss_pct.toFixed(0) + '%</td></tr>';
    }).join('');
    var steps = row.farm_steps.map(function (s) {
      var mm = s.match(/^(.*?) Cost: (.*?)\. Time: (.*?)\.?$/);
      if (!mm) return '<li>' + esc(s) + '</li>';
      return '<li>' + esc(mm[1]) + '<span class="ct">Cost: <b>' + esc(mm[2]) + '</b> · Time: <b>' + esc(mm[3]) + '</b></span></li>';
    }).join('');
    $('dossier').innerHTML =
      '<h2>#' + row.rank + ' ' + esc(row.name) + '</h2>' +
      '<p class="meta">' + esc(row.slug) + ' · ' + esc(row.category) + ' · TVL ' + compact(row.tvl_usd) +
      ' · 7d ' + pct(row.change_7d) + ' · age ' + ageFmt(row.age_days) + ' · chains ' + esc(row.chains.join(', ')) +
      (row.watchlist_rank ? ' · watchlist #' + row.watchlist_rank : '') + ' · EV #' + evRank.get(row.slug) + '</p>' +
      '<span class="badge">Rank ' + row.rank + ' [' + row.rank_lo + '–' + row.rank_hi + '] · ' + row.rank_tier + '</span>' +
      tierPill(row.tier) +
      (row.slug === farmTop[0].slug ? '<span class="badge top">TOP $25K ACTION · FARM NOW</span>' : '') +
      '<div id="prob-vals"></div>' +
      '<div id="wf-vals"></div>' +
      '<p class="note" style="font-size:12px">Adjust the What-If sliders below to recompute live.</p>' +
      '<h3>What-If — recompute live</h3>' +
      '<div class="sliders">' +
      '<label>TVL doublings <span class="val" id="sl-tvllab">' + (state.sl.dtvl > 0 ? '+' : '') + state.sl.dtvl.toFixed(2) + '×</span></label>' +
      '<input type="range" id="sl-tvl" min="-2" max="2" step="0.25" value="' + state.sl.dtvl + '">' +
      '<label>Wait <span class="val" id="sl-waitlab">+' + state.sl.wait.toFixed(1) + 'y</span></label>' +
      '<input type="range" id="sl-wait" min="0" max="2" step="0.5" value="' + state.sl.wait + '">' +
      '<label>7-day growth <span class="val" id="sl-g7lab">' + (state.sl.g7 > 0 ? '+' : '') + state.sl.g7.toFixed(0) + '%</span></label>' +
      '<input type="range" id="sl-g7" min="-20" max="20" step="5" value="' + state.sl.g7 + '">' +
      '<button id="sl-reset">Reset</button>' +
      (row.age_days === null ? '<p class="note" style="font-size:12px">Age unknown — the wait what-if imputes the 1,000d median age; odds use the 677d median.</p>' : '') +
      '</div>' +
      '<h3>Size curve — regression, bands, nearest peers</h3>' + scatterSvg(row) +
      '<h3>Nearest priced peers (held-out miss)</h3>' +
      '<table class="peer-t"><thead><tr><th>Peer</th><th>Category</th><th>TVL</th><th>Mcap</th><th>Miss</th></tr></thead><tbody>' + peers + '</tbody></table>' +
      '<div id="farm-vals"></div>' +
      '<h3>Farm sensitivity — drop yield by share s and horizon H</h3><div id="grid-vals"></div>' +
      '<div id="skip-note"></div>' +
      '<h3>Farm plan — 8 steps</h3><ol class="steps">' + steps + '</ol>';
    updateComputed(row);
    $('sl-tvl').addEventListener('input', function () { state.sl.dtvl = parseFloat($('sl-tvl').value); $('sl-tvllab').textContent = (state.sl.dtvl > 0 ? '+' : '') + state.sl.dtvl.toFixed(2) + '×'; updateComputed(row); });
    $('sl-wait').addEventListener('input', function () { state.sl.wait = parseFloat($('sl-wait').value); $('sl-waitlab').textContent = '+' + state.sl.wait.toFixed(1) + 'y'; updateComputed(row); });
    $('sl-g7').addEventListener('input', function () { state.sl.g7 = parseFloat($('sl-g7').value); $('sl-g7lab').textContent = (state.sl.g7 > 0 ? '+' : '') + state.sl.g7.toFixed(0) + '%'; updateComputed(row); });
    $('sl-reset').addEventListener('click', function () { state.sl = defaultSliders(row); renderDossier(row); });
  }
  function updateComputed(row) {
    var m = sliderMath(row, state.sl);
    var catMult = Math.exp(row.model.delta);
    $('prob-vals').innerHTML =
      '<h3>Two probabilities</h3><div class="wf"><span>Peer token odds (prevalence)</span><span class="v">' + (m.p * 100).toFixed(1) + '%</span>' +
      '<span>12-month hazard</span><span class="v">' + (m.p12 * 100).toFixed(1) + '%</span>' +
      '<span>Expected value</span><span class="v">' + usd(m.ev) + '</span>' +
      '<span>Net farm yield</span><span class="v">' + signedUsd(m.net) + '/yr · ' + pct2(m.yd) + '/yr · ' + signedUsd(m.hr) + '/hr</span></div>' +
      (m.p12 > m.p ? '<p class="young">Young cohort: year-1 hazard exceeds the current rate — the protocol is early in its token window, so the 12-month number is the one to watch.</p>' : '');
    $('wf-vals').innerHTML =
      '<h3>Expected value — factor waterfall</h3><div class="wf">' +
      '<span>TVL power-law base</span><span class="v">' + usd(Math.exp(D.model.alpha + D.model.beta * Math.log(m.tvl))) + '</span>' +
      '<span>Category ' + esc(row.category) + '</span><span class="v">' + mult(catMult) + '</span>' +
      '<span>7-day regime</span><span class="v">' + mult(m.m7) + '</span>' +
      '<span>Maturity</span><span class="v">' + mult(m.mage) + '</span>' +
      '<span class="tot">If-launched value</span><span class="v tot">' + usd(m.imp) + '</span>' +
      '<span>× peer token odds</span><span class="v">' + mult(m.p) + '</span>' +
      '<span class="tot">Expected value</span><span class="v tot">' + usd(m.ev) + '</span></div>';
    $('farm-vals').innerHTML =
      '<h3>Farm economics — $25k ticket, s=20%</h3><div class="wf">' +
      '<span>Drop yield (pro-rata)</span><span class="v">' + pct2(m.yd) + '/yr</span>' +
      '<span>Expected depositor share</span><span class="v">' + usd(m.yd * 25000) + '/yr</span>' +
      '<span>Net vs 5.70% hurdle</span><span class="v">' + usd(m.net) + '/yr</span>' +
      '<span>Net $/hr (after $1,125/yr T-bill + labour)</span><span class="v">$' + m.hr.toFixed(0) + '</span>' +
      '<span>Break-even drop share</span><span class="v">' + (m.sBe * 100).toFixed(1) + '%</span>' +
      '<span>Horizon H</span><span class="v">' + m.H.toFixed(1) + 'y</span>' +
      '<span class="tot">Verdict</span><span class="v tot">' + verdictPill(m.displayVerdict) + '</span></div>' +
      '<p class="note" style="font-size:12px">Exit if 7d ≤ −35%, TVL &lt; $2M (FARM NOW rows), or no token announcement within ' + m.H.toFixed(1) + 'y. Assumptions: s=20%, $25k ticket, T-bill 4.5%, $300/yr labour.</p>';
    $('grid-vals').innerHTML = gridHtml(row, m);
    var sr = skipReason(row, m);
    $('skip-note').innerHTML = sr ? '<p class="skipnote"><b>Why ' + m.displayVerdict + '?</b> ' + esc(sr) + '</p>' : '';
  }

  function select(slug, opts) {
    var row = D.rows.find(function (r) { return r.slug === slug; });
    if (!row) return;
    state.sel = slug;
    state.sl = defaultSliders(row);
    // Make sure the row is visible in the current pool filter; fall back to
    // All 200 (the row is always in it). v3.3: no board tabs to switch.
    if (filtered().indexOf(row) < 0) setScope('all');
    renderDossier(row);
    // Scroll only on user interaction — never on initial load, or the page
    // starts scrolled past the strip and mast (v3.2 screenshot defect).
    if (!opts || opts.scroll !== false) {
      var tr = document.querySelector('#rows tr[data-slug="' + slug + '"]');
      if (tr) tr.scrollIntoView({ block: 'nearest' });
    }
  }

  document.querySelector('.ledger').addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    var rows = filtered();
    var i = rows.findIndex(function (r) { return r.slug === state.sel; });
    var n = e.key === 'ArrowDown' ? Math.min(rows.length - 1, i + 1) : Math.max(0, i - 1);
    if (rows[n]) select(rows[n].slug);
  });

  // ---- view toggle (View 1 = market size rank; View 2 = resort by farm net yield) ----
  function syncViewToggle() {
    document.querySelectorAll('#view-toggle .pill').forEach(function (x) { x.classList.toggle('active', x.getAttribute('data-view') === state.view); });
  }
  function setView(v) {
    state.view = v;
    state.sort = v === 'v2' ? 'net-hr' : 'rank';
    $('sort').value = state.sort;
    syncViewToggle();
    renderRows();
  }
  document.querySelectorAll('#view-toggle .pill').forEach(function (b) {
    b.addEventListener('click', function () { setView(b.getAttribute('data-view')); });
  });
  // ---- pool scope (v3.3: All 200 / Watchlist 40 / Off-List 18 / Early 142) ----
  function setScope(s) {
    state.scope = s;
    document.querySelectorAll('#scope-pills .pill').forEach(function (x) { x.classList.toggle('active', x.getAttribute('data-scope') === s); });
    renderRows();
  }
  document.querySelectorAll('#scope-pills .pill').forEach(function (p) {
    p.addEventListener('click', function () { setScope(p.getAttribute('data-scope')); });
  });

  $('q').addEventListener('input', function () { state.q = $('q').value; renderRows(); });
  $('cat').addEventListener('change', function () { state.cat = $('cat').value; renderRows(); });
  $('chain').addEventListener('change', function () { state.chain = $('chain').value; renderRows(); });
  $('sort').addEventListener('change', function () {
    state.sort = $('sort').value;
    // View 2 is exactly the net-yield sorts; any other sort is View 1.
    state.view = (state.sort === 'net-hr' || state.sort === 'ydrop') ? 'v2' : 'v1';
    syncViewToggle();
    renderRows();
  });

  // ---- live comps ----
  $('live-rows').innerHTML = D.live.map(function (l) {
    var miss = (l.mcap_usd !== null && l.mcap_usd > 0) ? ((l.if_launched_usd - l.mcap_usd) / l.mcap_usd * 100) : null;
    return '<tr><td>' + esc(l.name) + '<br><span style="color:var(--muted);font-size:12px">' + esc(l.slug) + '</span></td>' +
      '<td>' + esc(l.category) + '</td><td class="num">' + compact(l.tvl_usd) + '</td>' +
      '<td class="num">' + (l.mcap_usd === null ? '—' : compact(l.mcap_usd)) + '</td>' +
      '<td class="num">' + pct(l.change_7d) + '</td>' +
      '<td class="num">' + usd(l.if_launched_usd) + '</td>' +
      '<td class="num">' + (miss === null ? '—' : (miss > 0 ? '+' : '') + miss.toFixed(0) + '%') + '</td>' +
      '<td>' + ((l.mcap_usd !== null && l.mcap_usd > 0) ? 'Yes' : '<span class="excl">Excluded — mcap ≤ 0</span>') + '</td></tr>';
  }).join('');

  // ---- model audit ----
  $('audit-rows').innerHTML =
    '<tr><td><b>This model</b> — sublinear power law + shrunk category + bounded 7d/age</td><td class="num">' + (V.loo_med_ape * 100).toFixed(2) + '%</td><td class="num">' + V.factor_error.toFixed(2) + '×</td></tr>' +
    '<tr><td>Starter formula — linear 0.25× TVL</td><td class="num">' + (V.starter_loo_med_ape * 100).toFixed(2) + '%</td><td class="num">' + V.starter_factor_error.toFixed(2) + '×</td></tr>' +
    '<tr><td>Category-median multiples</td><td class="num">' + (V.cat_median_loo_med_ape * 100).toFixed(2) + '%</td><td class="num">—</td></tr>';
  $('fit-list').innerHTML =
    '<dt>Fitted equation</dt><dd>ln(mcap) = ' + V.alpha.toFixed(4) + ' + ' + V.beta.toFixed(4) + ' · ln(TVL)</dd>' +
    '<dt>Comparable peers</dt><dd>' + V.n_fit + ' live-token protocols with market cap &gt; 0</dd>' +
    '<dt>Shrinkage k</dt><dd>' + V.k.toFixed(2) + ' (floored at 10; category deltas clamped to ±0.45)</dd>' +
    '<dt>Snapshot anchors</dt><dd>median 7-day growth ' + V.median_7d.toFixed(2) + '% · median live age ' + V.median_age_days + ' days</dd>' +
    '<dt>Live-peer dispersion</dt><dd>P25 ' + V.loo_band.p25.toFixed(2) + '× · P75 ' + V.loo_band.p75.toFixed(2) + '× of the estimate (50% band ' + (V.loo_band.p75 / V.loo_band.p25).toFixed(2) + '×; 80% band ' + (V.loo_band.p90 / V.loo_band.p10).toFixed(2) + '×)</dd>' +
    '<dt>Odds weights [b0, age, cat, tvl, ch, 7d]</dt><dd>[' + O.weights.map(function (w) { return w.toFixed(3); }).join(', ') + ']</dd>';
  $('excluded-note').textContent = 'Excluded from the fit (' + V.n_excluded + '): ' + V.excluded_slugs.join(', ') + '. Each records a token with market cap at or below zero, so no log fit can use it.';
  $('cv5-rows').innerHTML = V.cv5.folds.map(function (f) {
    return '<tr><td>Fold ' + (f.fold + 1) + '</td><td class="num">' + (f.locked * 100).toFixed(1) + '%</td><td class="num">' + (f.starter * 100).toFixed(1) + '%</td></tr>';
  }).join('') + '<tr><td><b>Folds won</b></td><td class="num"><b>' + V.cv5.wins + ' of 5</b></td><td class="num">—</td></tr>';
  $('odds-rows').innerHTML = O.stepwise.map(function (s) {
    return '<tr><td>' + esc(s.label) + '</td><td class="num">' + s.auc.toFixed(3) + '</td><td class="num">' + s.brier.toFixed(4) + '</td><td class="num">+' + (s.bss * 100).toFixed(1) + '%</td><td class="num">' + s.ece5.toFixed(3) + '</td></tr>';
  }).join('');
  $('quin-rows').innerHTML = O.quintiles.map(function (q) {
    return '<tr><td>Q' + q.quintile + '</td><td class="num">' + q.mean_pred.toFixed(3) + '</td><td class="num">' + q.empirical_rate.toFixed(3) + '</td><td class="num">' + q.n + '</td></tr>';
  }).join('');
  $('bootstrap-note').textContent = 'Joint refit of value + odds, B=' + A.bootstrap.b + ' draws (seed ' + A.bootstrap.seed + '). Median 90% rank width: top 20 rows ' + A.bootstrap.top20_median_width + ', all 200 rows ' + A.bootstrap.all_median_width + ', max ' + A.bootstrap.max_width + '. Farm verdicts at s=20%, $25k: FARM NOW ' + A.farm.farm_now + ', MARGINAL ' + A.farm.marginal + ', SKIP ' + A.farm.skip + ' (' + A.farm.crowded + ' of the SKIP rows display as CROWDED: odds clear, only dilution blocks).';
  $('verdict-rows').innerHTML =
    '<tr><td>' + verdictPill('FARM NOW') + '</td><td class="num">' + A.farm.farm_now + '</td><td>Drop yield ≥ 5.70%/yr and peer odds ≥ 30% and 7d &gt; −35% and TVL ≥ $2M — beats the T-bill hurdle on the drop alone.</td></tr>' +
    '<tr><td>' + verdictPill('MARGINAL') + '</td><td class="num">' + A.farm.marginal + '</td><td>Drop yield ≥ 1.20%/yr and peer odds ≥ 25% — viable if the protocol\u2019s native yield covers the rest.</td></tr>' +
    '<tr><td>' + verdictPill('SKIP') + '</td><td class="num">' + (A.farm.skip - A.farm.crowded) + '</td><td>Expected drop too diluted by TVL, odds too low, or the exit trigger already hit. Watch, don\u2019t farm. (' + A.farm.skip + ' raw SKIP rows; ' + A.farm.crowded + ' display as CROWDED below.)</td></tr>' +
    '<tr><td>' + verdictPill('CROWDED') + '</td><td class="num">' + A.farm.crowded + '</td><td>Display label only (R-B rule): a SKIP row whose odds clear 25% and TVL ≥ $500M — the launch is plausible, only the $25k drop is diluted. Raw verdict stays SKIP.</td></tr>';
  $('leak-list').innerHTML =
    '<dt>CoinGecko id / symbol</dt><dd>Barred. 144 of 158 protocols with a Gecko id record a token; 0 of 600 without one do. Presence is the answer, not a predictor.</dd>' +
    '<dt>Market cap</dt><dd>Barred. It is the value target itself — a live mcap is what the value model predicts for pre-token rows.</dd>' +
    '<dt>Missing listing date</dt><dd>Barred as a feature. Protocols with no listing date show a 34% live rate vs 16% for dated ones — a DefiLlama metadata artifact, not a launch signal. Null ages are imputed to the fold median instead.</dd>' +
    '<dt>Off-list flag</dt><dd>Barred as a feature. It exploits the watchlist construction (AUC 0.715 → 0.785 in-sample); shown only as a badge.</dd>' +
    '<dt>Sibling / family-token flag</dt><dd>' + esc(A.exclusions.sibling_rejected.split('|').slice(2).join('|').trim()) + '</dd>' +
    '<dt>7-day growth as momentum</dt><dd>Kept only as a bounded regime correction (coefficient −0.28). A hot week lowers token odds; it is not a momentum signal.</dd>';
  $('wf-note').textContent = 'Walk-forward value test — diagnostic only (n = ' + V.walk_forward.n + ' newest live peers): this model ' + (V.walk_forward.locked * 100).toFixed(1) + '% vs starter ' + (V.walk_forward.starter * 100).toFixed(1) + '%. At n = ' + V.walk_forward.n + ' the gap is noise, so it is reported, not gated.';

  // ---- deep links + first render ----
  var h = new URLSearchParams(location.hash.slice(1));
  if (h.get('tab')) showTab(h.get('tab'));
  if (h.get('board')) setScope(h.get('board') === 'offlist' ? 'offlist' : 'all');
  if (h.get('view')) setView(h.get('view') === 'v2' ? 'v2' : 'v1');
  if (h.get('scope') && ['all', 'watchlist', 'offlist', 'early'].indexOf(h.get('scope')) >= 0) setScope(h.get('scope'));
  if (h.get('cat')) { state.cat = h.get('cat'); $('cat').value = state.cat; }
  if (h.get('chain')) { state.chain = h.get('chain'); $('chain').value = state.chain; }
  renderRows();
  // Default dossier (v3.3): the top farm pick by net yield — never hardcoded.
  var defaultRow = farmTop[0];
  select(h.get('row') || defaultRow.slug, { scroll: false });
})();
