// Token Radar dashboard: renders window.TOKEN_RADAR with no network and no fetch.
// Tabs: Pre-Token Radar (status-bar cover + split-pane board + dossier), Live
// Comps, Model Audit. Board.json ranks By EV (if-launched x peer odds); the
// default view is By Yield (net farm yield), By EV / By Size one click away.
// One farm engine everywhere: deploy min($25k, 0.25% of TVL), g = p*s*V/TVL,
// 1-cycle net at ever-TGE odds minus 1yr 4.5% T-bill + 12h labor (not
// annualized). What-If is closed-form partial equilibrium (p fixed, V scaled
// by k^beta, hold horizon T with compounded carry) and defaults reproduce
// the row exactly.
(function () {
  'use strict';
  var D = window.TOKEN_RADAR;
  if (!D) { document.body.textContent = 'No radar data.'; return; }
  var A = D.audit, V = A.value, O = A.odds;

  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function usd(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
  function signedUsd(n) { return (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US'); }
  function compact(n) {
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(0) + 'K';
    return usd(n);
  }
  function clamp(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }
  function pct(v) { return v === null || v === undefined ? '—' : (v > 0 ? '+' : '') + v.toFixed(1) + '%'; }
  function pct2(v) { return (v * 100).toFixed(2) + '%'; }
  function ageFmt(a) { return a === null || a === undefined ? '—' : a < 365 ? a + 'd' : (a / 365).toFixed(1) + 'y'; }
  function mult(x) { return '×' + x.toFixed(3); }
  function badgeLabel(v) { return v === 'SKIP · TVL' ? 'TVL DILUTED' : v; }
  function verdictPill(v) { var l = badgeLabel(v); return '<span class="vd ' + l.replace(/\s+/g, '-') + '">' + l + '</span>'; }
  // display-layer hourly figures: netHr is cycle net over the 12h labor
  // budget; pre-labor adds the $25/h reservation wage back (engine values
  // themselves are untouched)
  var BASE_HOURS = 12, WAGE = 25;
  function netHr(net) { return Math.round(net / BASE_HOURS); }
  function signed(n) { return (n < 0 ? '-$' : '+$') + Math.abs(Math.round(n)).toLocaleString('en-US'); }
  function signedHr(n) { return (n < 0 ? '-$' : '+$') + Math.abs(n) + '/h'; }

  // ---- closed-form economics (mirrors lib/model.ts farmEcon + What-If) ----
  // T = hold horizon in years (default 1): carry compounds at 4.5% and labor
  // is 12h per year held. At T=1 this is exactly the stored row economics.
  var K_STOPS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4];
  function econ(row, s, k, T) {
    T = T || 1;
    var p = clamp(row.peer_odds, 0, 1);
    var tvl = k * row.tvl_usd;
    var v = row.if_launched_usd * Math.pow(k, D.model.beta);
    var dep = Math.min(25000, 0.0025 * tvl);
    var g = p * v * s / tvl;
    var carry = Math.pow(1.045, T) - 1;
    var hr = (dep * g - dep * carry) / (12 * T);
    var net = dep * g - dep * carry - 300 * T;
    var tier = net > 0 ? 'FARM NOW' : g > carry ? 'MARGINAL' : 'SKIP';
    var badge = tier === 'SKIP' && tvl >= 1e9 ? 'TVL DILUTED' : tier;
    return { tvl: tvl, v: v, ev: p * v, dep: dep, g: g, hr: hr, net: net, tier: tier, badge: badge };
  }
  window.TOKEN_RADAR_ECON = econ;

  // ---- timing diagnostics (on-the-fly from stored fields; pure carry
  // accounting, no fitted hazard): breakeven wait clock, breakeven 1yr odds,
  // and 2yr / 12m-odds / half-drop-share stress nets ----
  function diag(row) {
    var e = row.econ, dep = e.deployUsd, g = e.yDrop;
    var p = clamp(row.peer_odds, 0, 1);
    var gross = dep * g;
    var tbe = null;
    if (e.netUsd > 0 && gross > 0) {
      var lo = 1, hi = 10;
      for (var i = 0; i < 40; i++) {
        var mid = (lo + hi) / 2;
        if (dep * (Math.pow(1.045, mid) - 1) + 300 * mid < gross) lo = mid; else hi = mid;
      }
      tbe = (lo + hi) / 2;
    }
    return {
      tbe: tbe,
      pbe: gross > 0 ? Math.min(1, p * (0.045 * dep + 300) / gross) : null,
      net2: gross - dep * (Math.pow(1.045, 2) - 1) - 600,
      net12: dep * (g * (p > 0 ? row.p_12m / p : 0) - 0.045) - 300,
      nets10: dep * (0.5 * g - 0.045) - 300
    };
  }
  window.TOKEN_RADAR_DIAG = diag;

  // ---- status bar + header (trust badges, no error-rate cover) ----
  var cv = O.cv[0];
  var ac0 = A.accounting;
  $('statusbar').innerHTML =
    'SNAPSHOT 2026-11-14 · BOARD <b>' + D.rows.length + ' (' + (ac0.watchlist + ac0.early_sel) + ' + ' + ac0.off_list + ' OFF-LIST)</b>' +
    ' · CV AUC <b>' + cv.auc.toFixed(3) + '</b> · <b>0 LEAK</b>' +
    ' · HURDLE <b>4.5% + 12H ($300)</b>' +
    ' · <span class="g">' + A.farm.farm_now + ' FARM NOW</span> · ' + A.farm.marginal + ' MARGINAL · ' + A.farm.skip + ' SKIP';
  $('prov').innerHTML =
    'Model: grouped-CV peer odds (AUC ' + cv.auc.toFixed(3) + ', BSS +' + (cv.bss * 100).toFixed(1) + '%, ECE ' + cv.ece5.toFixed(3) + ') + TVL power law (N=' + V.n_fit + ').<br>' +
    'Sealed 14 Nov 2026 snapshot — zero special-casing.';
  $('count-radar').textContent = '(' + D.rows.length + ')';
  $('count-live').textContent = '(' + D.live.length + ')';
  $('scope-farm').textContent = 'Farm Now ' + A.farm.farm_now;
  $('scope-marginal').textContent = 'Marginal ' + A.farm.marginal;
  $('scope-skip').textContent = 'Skip ' + A.farm.skip;

  // ---- tabs ----
  var tabs = document.querySelectorAll('nav .tab');
  function showTab(name) {
    tabs.forEach(function (t) {
      var on = t.getAttribute('data-tab') === name;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    ['radar', 'live', 'audit'].forEach(function (n) { $('view-' + n).classList.toggle('hidden', n !== name); });
  }
  tabs.forEach(function (t) { t.addEventListener('click', function () { showTab(t.getAttribute('data-tab')); }); });

  // ---- Top 5 farm actions (Net desc; never a negative-Net card) ----
  var farmTop = D.rows.filter(function (r) { return r.econ.verdict === 'FARM NOW'; })
    .sort(function (a, b) { return b.econ.netUsd - a.econ.netUsd || b.econ.yDrop - a.econ.yDrop || b.ev_usd - a.ev_usd; }).slice(0, 5);
  var actionRank = new Map(farmTop.map(function (r, i) { return [r.slug, i + 1]; }));
  var topAction = farmTop[0];
  function k1(n) { return '$' + (n / 1000).toFixed(1) + 'K'; }
  var hero = '';
  if (topAction) {
    var deploy = topAction.econ.deployUsd;
    var tbill = Math.max(0, 25000 - deploy);
    var td = diag(topAction);
    hero = '<div class="fn-head"><h2>Where to Deploy $25k Today</h2>' +
      '<span class="fn-screen">Ever-TGE screen (not annualized) · ' + A.farm.stress_farm_now + '/' + D.rows.length +
      ' pass strict 12m · 12m stress <span class="stress-amber">' + signedUsd(td.net12) + '</span></span></div>' +
      '<p class="hero"><strong>Top $25K:</strong> deploy <b>' + k1(deploy) + '</b> to <b>' + esc(topAction.name) + '</b> ' +
      '(<b class="net">' + signed(topAction.econ.netUsd) + ' 1-cycle net = ' + signedHr(netHr(topAction.econ.netUsd)) + ' net</b> after 4.5% T-bill &amp; 12h×$25/h labor; $' +
      Math.round(topAction.econ.usdPerHr) + '/h pre-labor)' +
      (tbill > 0 ? ' + <b>' + k1(tbill) + '</b> T-bills (0.25% TVL cap)' : ' — full ticket under the 0.25% TVL cap') + '.</p>';
  }
  $('farmnow').innerHTML = hero +
    '<div class="fn-cards">' + farmTop.map(function (r, i) {
      var rd = diag(r);
      return '<div class="fn-card' + (i === 0 ? ' top' : '') + '" data-slug="' + esc(r.slug) + '"><div class="l1">#' + (i + 1) + ' ' + esc(r.name) +
        (i === 0 ? ' <span class="topbadge">TOP ACTION</span>' : '') + '</div>' +
        '<div class="l2"><span class="kpi">' + signed(r.econ.netUsd) + '</span> <span class="hr">· ' + signedHr(netHr(r.econ.netUsd)) + '</span><span class="netlab"> net</span></div>' +
        '<div class="l3">Deploy ' + compact(r.econ.deployUsd) + ' · BE ≤' + rd.tbe.toFixed(1) + 'y · ' + (r.p_12m * 100).toFixed(0) + '%/' + (r.peer_odds * 100).toFixed(0) + '%</div></div>';
    }).join('') + '</div>';
  document.querySelectorAll('#farmnow .fn-card').forEach(function (c) {
    c.addEventListener('click', function () { select(c.getAttribute('data-slug')); });
  });

  // ---- state, filters, sorts ----
  var state = { q: '', scope: 'all', cat: '', chain: '', sort: 'yield', sel: null, wi: { s: 0.2, kIdx: 3, T: 1 } };
  var cats = [...new Set(D.rows.map(function (r) { return r.category; }).filter(Boolean))].sort();
  var chains = [...new Set(D.rows.flatMap(function (r) { return r.chains; }))].sort();
  cats.forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = c; $('cat').appendChild(o); });
  chains.forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = c; $('chain').appendChild(o); });

  function filtered() {
    var q = state.q.toLowerCase();
    var rows = D.rows.filter(function (r) {
      if (state.scope === 'farm' && r.econ.verdict !== 'FARM NOW') return false;
      if (state.scope === 'marginal' && r.econ.verdict !== 'MARGINAL') return false;
      if (state.scope === 'skip' && r.econ.verdict !== 'SKIP') return false;
      if (state.scope === 'watchlist' && r.tier !== 'WATCHLIST') return false;
      if (state.scope === 'offlist' && r.tier !== 'OFF-LIST') return false;
      if (state.scope === 'early' && r.tier !== 'EARLY') return false;
      if (state.cat && r.category !== state.cat) return false;
      if (state.chain && r.chains.indexOf(state.chain) < 0) return false;
      if (q && r.name.toLowerCase().indexOf(q) < 0 && r.slug.toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    rows.sort(function (a, b) {
      if (state.sort === 'yield') return b.econ.netUsd - a.econ.netUsd || b.econ.yDrop - a.econ.yDrop || b.ev_usd - a.ev_usd;
      if (state.sort === 'size') return b.tvl_usd - a.tvl_usd || b.ev_usd - a.ev_usd;
      return b.ev_usd - a.ev_usd || b.tvl_usd - a.tvl_usd;
    });
    return rows;
  }
  function renderRows() {
    var rows = filtered();
    $('rows').innerHTML = rows.map(function (r, i) {
      return '<tr data-slug="' + esc(r.slug) + '" class="' + (state.sel === r.slug ? 'sel' : '') + '">' +
        '<td class="rr">#' + (i + 1) + ' / EV #' + r.rank + '</td>' +
        '<td title="' + esc(r.name) + ' · ' + esc(r.category) + ' · ' + esc(r.tier) + ' · ' + esc(r.slug) + '"><span class="pname">' + esc(r.name) + '</span> <span class="catline">' + esc(r.category) + '</span></td>' +
        '<td class="num">' + compact(r.tvl_usd) + ' <span class="' + (r.change_7d !== null && r.change_7d < 0 ? 'neg' : 'pos') + '">' + pct(r.change_7d) + '</span></td>' +
        '<td class="num" title="12m ' + (r.p_12m * 100).toFixed(1) + '% · ever ' + (r.peer_odds * 100).toFixed(1) + '%">' + (r.p_12m * 100).toFixed(0) + '%/' + (r.peer_odds * 100).toFixed(0) + '%</td>' +
        '<td class="num"><b>' + compact(r.ev_usd) + '</b></td>' +
        '<td class="num rr">[' + r.rank_lo + '–' + r.rank_hi + ']</td>' +
        '<td class="num netcell ' + (r.econ.netUsd > 0 ? 'pos' : 'neg') + '">' + signed(r.econ.netUsd) + '</td>' +
        '<td>' + verdictPill(r.display_verdict) + '</td></tr>';
    }).join('') || '<tr><td colspan="8">No protocols match these filters.</td></tr>';
    document.querySelectorAll('#rows tr[data-slug]').forEach(function (tr) {
      tr.addEventListener('click', function () { select(tr.getAttribute('data-slug')); });
    });
  }

  // ---- dossier ----
  function renderDossier(row) {
    var e = row.econ;
    var liveCatN = D.live.filter(function (l) { return l.category === row.category && l.mcap_usd !== null && l.mcap_usd > 0; }).length;
    var peerLines = row.live_peers.map(function (l) {
      return '<p><b>' + esc(l.name) + '</b> (' + esc(l.category) + (l.cross_cat ? ', cross-cat.' : '') + ') — mcap ' + compact(l.mcap_usd) + ' · TVL ' + compact(l.tvl_usd) + ' · actual/est ' + l.ratio.toFixed(2) + '×</p>';
    }).join('');
    var chainTxt = row.chains.slice(0, 3).join(', ') + (row.chains.length > 3 ? ' +' + (row.chains.length - 3) + ' more' : '');
    var act = actionRank.get(row.slug);
    var dg = diag(row);
    var ratios = row.live_peers.map(function (l) { return l.ratio; });
    var peerNames = row.live_peers.map(function (l) { return esc(l.name); }).join(', ');
    $('dossier').innerHTML =
      '<div class="dhead"><h2>' + esc(row.name) + '</h2><span class="actrank">' +
      (act ? '#' + act + ' Action · EV #' + row.rank : 'EV #' + row.rank) + '</span>' + verdictPill(row.display_verdict) + '</div>' +
      '<p class="meta">' + esc(row.slug) + ' · ' + esc(row.category) + ' · TVL ' + compact(row.tvl_usd) + ' (7d ' + pct(row.change_7d) + ')' +
      ' · age ' + ageFmt(row.age_days) + ' · chains: ' + esc(chainTxt) +
      (row.change_7d !== null && row.change_7d < -5 ? ' · <span class="neg">outflow 7d ' + row.change_7d.toFixed(1) + '%</span>' : '') + '</p>' +
      '<h3>1-cycle economics ($25K · not annualized)</h3><div class="kpi-grid">' +
      '<span class="cell"><span class="lab">Ever-TGE cohort</span><span class="v" title="calibrated ' + (row.peer_odds * 100).toFixed(1) + '%">' + (row.peer_odds * 100).toFixed(0) + '%</span></span>' +
      '<span class="cell"><span class="lab">12m heuristic</span><span class="v" title="uncalibrated ' + (row.p_12m * 100).toFixed(1) + '%">' + (row.p_12m * 100).toFixed(0) + '%</span></span>' +
      '<span class="cell"><span class="lab">If-launched/EV</span><span class="v" title="' + usd(row.if_launched_usd) + ' / ' + usd(row.ev_usd) + '">' + compact(row.if_launched_usd) + '/' + compact(row.ev_usd) + '</span></span>' +
      '<span class="cell"><span class="lab">Deployable (0.25%)</span><span class="v">' + usd(e.deployUsd) + '</span></span>' +
      '<span class="cell"><span class="lab">1-cycle net (1yr)</span><span class="v">' + signed(e.netUsd) + ' (' + signedHr(netHr(e.netUsd)) + ')</span></span>' +
      '<span class="cell"><span class="lab">Pre-labor/BE</span><span class="v">$' + Math.round(e.usdPerHr) + '/h · ' + (dg.tbe === null ? '—' : '≤' + dg.tbe.toFixed(1) + 'y') + '</span></span></div>' +
      '<p class="stress"><span>Stress: 2yr ' + signedUsd(dg.net2) + ' · 12m ' + signedUsd(dg.net12) +
      ' · 10% drop ' + signedUsd(dg.nets10) + '</span><span class="pass">' + A.farm.stress_farm_now + '/' + D.rows.length + ' pass 12m</span></p>' +
      '<h3>Peer calibration &amp; uncertainty (' + esc(row.category) + ' N=' + liveCatN + ')</h3>' +
      '<p class="peer-sum"><b>Nearest ' + row.live_peers.length + ' peers (' + peerNames + '):</b> actual/est ' +
      Math.min.apply(null, ratios).toFixed(2) + '×–' + Math.max.apply(null, ratios).toFixed(2) + '× · Category IQR ' +
      V.loo_band.p25.toFixed(2) + '×–' + V.loo_band.p75.toFixed(2) + '×</p>' +
      '<p class="peer-caveat">Screen score, not a point forecast: ever-odds lack a launch clock (older protocols carry delay risk); rank CI [' +
      row.rank_lo + '–' + row.rank_hi + '] is wide by design.</p>' +
      '<details><summary>Show peer details (' + row.live_peers.length + '), formula &amp; TVL waterfall ($' +
      (row.model.base_usd / 1e6).toFixed(2) + 'M → $' + (row.if_launched_usd / 1e6).toFixed(2) + 'M)</summary>' +
      '<p class="formnote">Net = Gross (20% drop, ever p) − 4.5% T-bill (1yr) − 12h×$25 labor ($300); gross ' + pct2(e.yDrop) +
      '; breaks even at p ≥ ' + (dg.pbe === null ? '—' : Math.round(dg.pbe * 100) + '%') + ' (1yr)' +
      (dg.tbe === null ? ' — no breakeven wait at current odds.' : ' or wait ≤ ' + dg.tbe.toFixed(2) + 'y.') +
      ' Peers land ' + V.loo_band.p25.toFixed(2) + '×–' + V.loo_band.p75.toFixed(2) + '× of TVL estimate (IQR) — wide on purpose: the model ranks, it does not price.' +
      ' Cross-sectional peer odds reflect cohort ever-launch rate (no TGE-date survival hazard; older tokenless protocols carry survivor-delay risk).</p>' +
      '<div class="peers">' + peerLines + '</div>' +
      '<div class="wf">' +
      '<span>TVL power-law base</span><span class="v">' + usd(row.model.base_usd) + '</span>' +
      '<span>Category ' + esc(row.category) + '</span><span class="v">' + mult(Math.exp(row.model.delta)) + '</span>' +
      '<span>7-day momentum</span><span class="v">' + mult(row.model.m7d) + '</span>' +
      '<span>Maturity</span><span class="v">' + mult(row.model.mage) + '</span>' +
      '<span class="tot">If-launched value</span><span class="v tot">' + usd(row.if_launched_usd) + '</span></div></details>' +
      '<div class="whatif"><div class="wi-head"><h3>What-If — recompute live (p fixed)</h3><button id="wi-reset">Reset</button></div>' +
      '<div class="sliders">' +
      '<label>Airdrop share s <span class="val" id="wi-slab"></span><input type="range" id="wi-s" min="5" max="35" step="1" value="20"></label>' +
      '<label>TVL shock k <span class="val" id="wi-klab"></span><input type="range" id="wi-k" min="0" max="7" step="1" value="3"></label>' +
      '<label>Hold horizon <span class="val" id="wi-tlab"></span><input type="range" id="wi-t" min="0.5" max="3" step="0.25" value="1"></label></div>' +
      '<div class="wi-out" id="wi-out"></div></div>';
    state.wi = { s: 0.2, kIdx: 3, T: 1 };
    function updateWi() {
      var k = K_STOPS[state.wi.kIdx];
      var m = econ(row, state.wi.s, k, state.wi.T);
      $('wi-slab').textContent = Math.round(state.wi.s * 100) + '%';
      $('wi-klab').textContent = k.toFixed(2) + '×';
      $('wi-tlab').textContent = state.wi.T.toFixed(2) + 'y';
      var wiNetHr = Math.round(m.net / BASE_HOURS);
      var wiPreLaborHr = Math.round((m.net + BASE_HOURS * WAGE) / BASE_HOURS);
      $('wi-out').innerHTML = '<span>' + state.wi.T.toFixed(1) + 'y Net <b>' + signed(m.net) + '</b> (' + signedHr(wiNetHr) + ' net · $' +
        wiPreLaborHr + '/h pre-labor) · Deploy ' + compact(m.dep) + ' · Gross ' + (m.g * 100).toFixed(1) + '%</span>' + verdictPill(m.badge);
    }
    $('wi-s').addEventListener('input', function () { state.wi.s = parseInt($('wi-s').value, 10) / 100; updateWi(); });
    $('wi-k').addEventListener('input', function () { state.wi.kIdx = parseInt($('wi-k').value, 10); updateWi(); });
    $('wi-t').addEventListener('input', function () { state.wi.T = parseFloat($('wi-t').value); updateWi(); });
    $('wi-reset').addEventListener('click', function () {
      state.wi = { s: 0.2, kIdx: 3, T: 1 }; $('wi-s').value = 20; $('wi-k').value = 3; $('wi-t').value = 1; updateWi();
    });
    updateWi();
  }
  function select(slug, opts) {
    var row = D.rows.find(function (r) { return r.slug === slug; });
    if (!row) return;
    state.sel = slug;
    if (filtered().indexOf(row) < 0) setScope('all');
    document.querySelectorAll('#farmnow .fn-card').forEach(function (c) {
      c.classList.toggle('sel', c.getAttribute('data-slug') === slug);
    });
    renderRows();
    renderDossier(row);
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

  // ---- sort / scope pills ----
  function setSort(v) {
    state.sort = v;
    document.querySelectorAll('#sort-pills .pill').forEach(function (x) { x.classList.toggle('active', x.getAttribute('data-sort') === v); });
    renderRows();
  }
  function setScope(s) {
    state.scope = s;
    document.querySelectorAll('#scope-pills .pill').forEach(function (x) { x.classList.toggle('active', x.getAttribute('data-scope') === s); });
    $('scope-sel').value = (s === 'watchlist' || s === 'offlist') ? s : 'all';
    renderRows();
  }
  document.querySelectorAll('#sort-pills .pill').forEach(function (b) {
    b.addEventListener('click', function () { setSort(b.getAttribute('data-sort')); });
  });
  document.querySelectorAll('#scope-pills .pill').forEach(function (b) {
    b.addEventListener('click', function () { setScope(b.getAttribute('data-scope')); });
  });
  $('scope-sel').addEventListener('change', function () { setScope($('scope-sel').value); });
  $('q').addEventListener('input', function () { state.q = $('q').value; renderRows(); });
  $('cat').addEventListener('change', function () { state.cat = $('cat').value; renderRows(); });
  $('chain').addEventListener('change', function () { state.chain = $('chain').value; renderRows(); });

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
  var topWl = D.rows.filter(function (r) { return r.tier === 'WATCHLIST'; })[0];
  var offTop = D.rows.filter(function (r) { return r.tier === 'OFF-LIST'; }).slice(0, 2);
  $('banner').innerHTML =
    '<h2>Watchlist-Complete + Off-List, board ranked By EV</h2><p>All 40 watchlist names are ranked here, plus ' +
    A.accounting.off_list + ' pre-token protocols above the $50M floor the watchlist missed — led by <b>' + esc(offTop[0].name) + ' (EV #' + offTop[0].rank + ')</b> and <b>' + esc(offTop[1].name) + ' (EV #' + offTop[1].rank + ')</b>. ' +
    '<b>' + esc(topWl.name) + '</b>, the top watchlist name, sits at EV #' + topWl.rank + '.</p>';
  var ac = A.accounting;
  $('accounting').innerHTML =
    '<span><b>758</b> protocols ≥ $5M TVL</span>' +
    '<span>= <b>416</b> with a token record (<b>144</b> priced + <b>258</b> symbol-only + <b>14</b> Gecko+symbol)</span>' +
    '<span>+ <b>342</b> pre-token</span>' +
    '<span>→ <b>40</b> watchlist + <b>18</b> off-list + <b>142</b> early</span>' +
    '<span class="dim">excluded: above floor ' + ac.above_cexver + ' CEX/versioned + ' + ac.dropped_off + ' filtered · below floor ' + ac.early_dropped + ' filtered, ' + ac.early_unselected + ' unselected</span>';
  var valRows = V.stepwise.map(function (s) {
    return '<tr><td>' + esc(s.label) + '</td><td class="num">' + (s.loo_med_ape * 100).toFixed(2) + '%</td></tr>';
  }).join('');
  $('validation').innerHTML =
    '<div class="box"><h3>Value — leave-one-out, 128 peers</h3><table><thead><tr><th>Model</th><th>Median error</th></tr></thead><tbody>' + valRows +
    '</tbody></table><p class="note" style="font-size:12px">MedAPE ' + (V.loo_med_ape * 100).toFixed(2) + '% · Spearman ρ (LOO) ' + V.spearman_loo.toFixed(2) + ' · N=' + V.n_fit + '. The model ranks; it does not price.</p></div>' +
    '<div class="box"><h3>Odds — Model B, grouped CV</h3><table><tbody>' +
    '<tr><td>Grouped 5×10 CV, N=' + O.n_odds + '</td><td class="num">AUC ' + cv.auc.toFixed(3) + ' · BSS +' + (cv.bss * 100).toFixed(1) + '%</td></tr>' +
    '<tr><td>Full-758 slice</td><td class="num">AUC ' + O.slice758.auc.toFixed(3) + ' · BSS +' + (O.slice758.bss * 100).toFixed(1) + '%</td></tr>' +
    '<tr><td>Placebo 200× label permutation</td><td class="num">AUC ' + O.placebo.auc_mean.toFixed(3) + ' · BSS ' + (O.placebo.bss_mean * 100).toFixed(1) + '%</td></tr>' +
    '</tbody></table><p class="note" style="font-size:12px">Families kept intact in every fold; EB category rate refit inside folds.</p></div>' +
    '<div class="box"><h3>Leakage audit — barred features</h3><table><tbody>' +
    '<tr><td>CoinGecko id / symbol</td><td>Barred — presence is the answer</td></tr>' +
    '<tr><td>Sibling / family-token flag</td><td>Tested, REJECTED — inverts launch economics</td></tr>' +
    '<tr><td>7-day growth (odds)</td><td>Rejected — coefficient negative (sign gate)</td></tr>' +
    '<tr><td>Chain count (odds)</td><td>Rejected — no CV lift</td></tr>' +
    '</tbody></table></div>' +
    '<div class="zone"><b>Two precision zones.</b> Top-20 rows are high-stability (median 90% rank width ' + A.bootstrap.top20_median_width +
    '); the full board is a wide tail (median ' + A.bootstrap.all_median_width + '; ' + A.bootstrap.wide_count +
    ' of 200 rows wider than 35). Read the tail as direction, not precise rank.</div>';
  $('audit-rows').innerHTML =
    '<tr><td><b>This model</b> — sublinear power law + shrunk category + bounded 7d/age</td><td class="num">' + (V.loo_med_ape * 100).toFixed(2) + '%</td><td class="num">' + V.factor_error.toFixed(2) + '×</td></tr>' +
    '<tr><td>Starter formula — linear 0.25× TVL</td><td class="num">' + (V.starter_loo_med_ape * 100).toFixed(2) + '%</td><td class="num">' + V.starter_factor_error.toFixed(2) + '×</td></tr>' +
    '<tr><td>Category-median multiples</td><td class="num">' + (V.cat_median_loo_med_ape * 100).toFixed(2) + '%</td><td class="num">—</td></tr>';
  $('fit-list').innerHTML =
    '<dt>Fitted equation</dt><dd>ln(mcap) = ' + V.alpha.toFixed(4) + ' + ' + V.beta.toFixed(4) + ' · ln(TVL)</dd>' +
    '<dt>Comparable peers</dt><dd>' + V.n_fit + ' live-token protocols with market cap &gt; 0 (Val: N=' + V.n_fit + ' priced · Odds: N=' + O.n_odds + ' eligible DeFi)</dd>' +
    '<dt>Shrinkage k</dt><dd>' + V.k.toFixed(2) + ' (floored at 10; category deltas clamped to ±0.45)</dd>' +
    '<dt>Snapshot anchors</dt><dd>median 7-day growth ' + V.median_7d.toFixed(2) + '% · median live age ' + V.median_age_days + ' days</dd>' +
    '<dt>Live-peer dispersion</dt><dd>P25 ' + V.loo_band.p25.toFixed(2) + '× · P75 ' + V.loo_band.p75.toFixed(2) + '× of the estimate</dd>' +
    '<dt>Odds weights [b0, lnTVL, age, age², cat]</dt><dd>[' + O.weights.map(function (w) { return w.toFixed(3); }).join(', ') + '] · λ=' + O.lambda + ' · EB m=' + O.m + '</dd>';
  $('excluded-note').textContent = 'Excluded from the value fit (' + V.n_excluded + '): ' + V.excluded_slugs.join(', ') + '. Each records a token with market cap at or below zero, so no log fit can use it.';
  $('cv5-rows').innerHTML = V.cv5.folds.map(function (f) {
    return '<tr><td>Fold ' + (f.fold + 1) + '</td><td class="num">' + (f.locked * 100).toFixed(1) + '%</td><td class="num">' + (f.starter * 100).toFixed(1) + '%</td></tr>';
  }).join('') + '<tr><td><b>Folds won</b></td><td class="num"><b>' + V.cv5.wins + ' of 5</b></td><td class="num">—</td></tr>';
  $('odds-note').textContent = 'L2 logistic (λ=' + O.lambda + ') on the ' + O.n_odds + ' DeFi-eligible protocols (' + O.n_tokened + ' with a token record / ' + O.n_pretoken + ' pre-token): ln TVL, ln(1+age), its square, and an Empirical-Bayes category rate (m=' + O.m + ') refit inside every fold. Families are kept intact (grouped folds). Hyperparameters were nested-CV selected; the table reports locked-λ/m grouped 5×10 CV. 7-day growth was rejected by sign gate (negative coefficient) and chain count by lift gate; the snapshot has no 30-day field.';
  $('odds-rows').innerHTML =
    '<tr><td>Model B — grouped 5×10 CV, N=' + O.n_odds + '</td><td class="num">' + cv.auc.toFixed(3) + '</td><td class="num">' + cv.brier.toFixed(4) + '</td><td class="num">+' + (cv.bss * 100).toFixed(1) + '%</td><td class="num">' + cv.ece5.toFixed(3) + '</td></tr>' +
    '<tr><td>Model B — full-758 slice (apples-to-apples)</td><td class="num">' + O.slice758.auc.toFixed(3) + '</td><td class="num">' + O.slice758.brier.toFixed(4) + '</td><td class="num">+' + (O.slice758.bss * 100).toFixed(1) + '%</td><td class="num">' + O.slice758.ece5.toFixed(3) + '</td></tr>' +
    '<tr><td>Placebo — 200× label permutation, full pipeline</td><td class="num">' + O.placebo.auc_mean.toFixed(3) + '</td><td class="num">—</td><td class="num">' + (O.placebo.bss_mean * 100).toFixed(1) + '%</td><td class="num">—</td></tr>';
  $('quin-rows').innerHTML = O.quintiles.map(function (q) {
    return '<tr><td>Q' + q.quintile + '</td><td class="num">' + q.mean_pred.toFixed(3) + '</td><td class="num">' + q.empirical_rate.toFixed(3) + '</td><td class="num">' + q.n + '</td></tr>';
  }).join('');
  $('bootstrap-note').textContent = 'Joint refit of value + odds, B=' + A.bootstrap.b + ' draws (seed ' + A.bootstrap.seed + '). Median 90% rank width: top 20 rows ' + A.bootstrap.top20_median_width + ', all 200 rows ' + A.bootstrap.all_median_width + ', max ' + A.bootstrap.max_width + '.';
  $('farm-audit-note').textContent =
    'Farm engine horizon: gross g = p·V·s/TVL uses calibrated peer odds p under a 1-year campaign-cycle benchmark (T=1yr, 0% organic LP APY assumed); p_12m is a clamped timing diagnostic only. ' +
    'Stress test with p_12m as the engine odds: ' + A.farm.stress_farm_now + ' FARM NOW / ' + A.farm.stress_marginal + ' MARGINAL / ' + A.farm.stress_skip + ' SKIP (max gross ' + (A.farm.stress_max_g * 100).toFixed(2) + '% vs the 5.70% minimum break-even at a full $25k ticket). ' +
    O.clamped_p12 + ' board row(s) had raw p_12m outside [0,1] (quadratic-age non-monotonicity at very young ages) and were clamped. ' +
    'Yield kink: sublinear valuation (exponent ' + V.beta.toFixed(2) + ') plus the uniform 0.25% TVL cap puts the mathematical yield optimum near $25k/0.25% = $10M TVL — disclosed, not special-cased.';
  $('verdict-rows').innerHTML =
    '<tr><td>' + verdictPill('FARM NOW') + '</td><td class="num">' + A.farm.farm_now + '</td><td>Net &gt; $0 after the 4.5% T-bill and 12h labour ($300) over the 1yr carry (implied wage above $25/hr).</td></tr>' +
    '<tr><td>' + verdictPill('MARGINAL') + '</td><td class="num">' + A.farm.marginal + '</td><td>Gross beats the T-bill (g &gt; 4.5%) but net ≤ $0 — labour eats the excess.</td></tr>' +
    '<tr><td>' + verdictPill('SKIP') + '</td><td class="num">' + (A.farm.skip - A.farm.skip_tvl) + '</td><td>Gross ≤ 4.5% — fails the T-bill hurdle on capital alone. Watch, don’t farm.</td></tr>' +
    '<tr><td>' + verdictPill('SKIP · TVL') + '</td><td class="num">' + A.farm.skip_tvl + '</td><td>Display variant of SKIP at TVL ≥ $1B: TVL dilution alone blocks the farm. Counts as SKIP (' + A.farm.skip + ' total).</td></tr>';
  $('leak-list').innerHTML =
    '<dt>CoinGecko id / symbol</dt><dd>Barred. Presence is the answer, not a predictor.</dd>' +
    '<dt>Market cap</dt><dd>Barred. It is the value target itself.</dd>' +
    '<dt>Missing listing date</dt><dd>Barred as a feature — a metadata artifact. Null ages are imputed to the fold median.</dd>' +
    '<dt>Off-list flag</dt><dd>Barred as a feature. It exploits the watchlist construction; shown only as a badge.</dd>' +
    '<dt>Sibling / family-token flag</dt><dd>' + esc(A.exclusions.sibling_rejected.split('|').slice(2).join('|').trim()) + '</dd>' +
    '<dt>7-day growth / chain count (odds)</dt><dd>Tested and rejected: 7d coefficient is negative (reverse causality), chains add no CV lift. 0 leak hits in the shipped feature set.</dd>';
  $('wf-note').textContent = 'Walk-forward value test — diagnostic only (n = ' + V.walk_forward.n + ' newest live peers): this model ' + (V.walk_forward.locked * 100).toFixed(1) + '% vs starter ' + (V.walk_forward.starter * 100).toFixed(1) + '%. At n = ' + V.walk_forward.n + ' the gap is noise, so it is reported, not gated.';

  // ---- deep links + first render (dossier defaults to Action #1) ----
  var h = new URLSearchParams(location.hash.slice(1));
  if (h.get('tab')) showTab(h.get('tab'));
  if (h.get('scope') && ['all', 'farm', 'marginal', 'skip', 'watchlist', 'offlist', 'early'].indexOf(h.get('scope')) >= 0) setScope(h.get('scope'));
  if (h.get('sort') && ['ev', 'yield', 'size'].indexOf(h.get('sort')) >= 0) setSort(h.get('sort'));
  if (h.get('cat')) { state.cat = h.get('cat'); $('cat').value = state.cat; }
  if (h.get('chain')) { state.chain = h.get('chain'); $('chain').value = state.chain; }
  renderRows();
  select(h.get('row') || farmTop[0].slug, { scroll: false });
})();
