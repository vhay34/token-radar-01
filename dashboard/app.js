// Token Radar v4.4 dashboard: v4.3 focal cover, honest-precision deltas.
// Bands: top bar + tabs, 4 KPI cards, accounting/stepwise ribbon,
// single hero action panel + runners-up, sort/filter, board + dossier.
// Board.json ranks By EV (if-launched x peer odds); default view By EV.
// One farm engine everywhere: deploy min($25k, 0.25% of TVL), g = p*s*V/TVL,
// Conditional multi-year cycle net at ever-TGE odds, less 4.5% 1yr
// carry + $300 labour charged once (not a 1Y return). Tiers: FARM (12M) / CONDITIONAL / MARGINAL / SKIP.
(function () {
  'use strict';
  var D = window.TOKEN_RADAR;
  if (!D) { document.body.textContent = 'No radar data.'; return; }
  var A = D.audit, V = A.value, O = A.odds, AC = A.accounting;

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
  function badgeLabel(v) { return v === 'SKIP · TVL' ? 'TVL DILUTED' : v; }
  function verdictPill(v) {
    var l = badgeLabel(v);
    return '<span class="vd ' + l.replace(/\s+/g, '-').replace(/[()]/g, '') + '">' + l + '</span>';
  }
  var BASE_HOURS = 12, WAGE = 25;
  function netHr(net) { return Math.round(net / BASE_HOURS); }
  function signed(n) { return (n < 0 ? '-$' : '+$') + Math.abs(Math.round(n)).toLocaleString('en-US'); }
  function signedHr(n) { return (n < 0 ? '-$' : '+$') + Math.abs(n) + '/h'; }

  // ---- closed-form economics (mirrors lib/model.ts farmEcon + What-If) ----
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
    var g12 = p > 0 ? g * (row.p_12m / p) : 0;
    var net12 = dep * (g12 - 0.045) - 300;
    var net2 = dep * g - dep * (Math.pow(1.045, 2) - 1) - 600;
    var tier = net12 > 0 ? 'FARM (12M)' : (net > 0 && net2 > 0) ? 'CONDITIONAL' : g > 0.045 ? 'MARGINAL' : 'SKIP';
    var badge = tier === 'SKIP' && tvl >= 1e9 ? 'TVL DILUTED' : tier;
    return { tvl: tvl, v: v, ev: p * v, dep: dep, g: g, hr: hr, net: net, tier: tier, badge: badge };
  }
  window.TOKEN_RADAR_ECON = econ;

  // ---- timing diagnostics (on-the-fly; pure carry accounting) ----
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

  // ---- top bar, evidence cards, ribbon ----
  var cv = O.cv[0];
  var sizeStep = V.stepwise[1];
  $('snap').textContent = '2026-11-14 · 758 ≥$5M TVL · sealed';
  $('badges').innerHTML =
    '<span class="badge">parity diff=0</span>' +
    '<span class="badge">placebo AUC ' + O.placebo.auc_mean.toFixed(3) + ' ✓</span>' +
    '<span class="badge">0 leak hits</span>';
  $('count-radar').textContent = '(' + D.rows.length + ')';
  $('count-live').textContent = '(' + D.live.length + ')';
  $('scope-marginal').textContent = 'Marginal ' + A.farm.marginal;
  $('scope-skip').textContent = 'Skip ' + A.farm.skip;

  function evCard(lab, val, sub) {
    return '<div class="ev-card"><div class="lab">' + lab + '</div><div class="val">' + val +
      '</div><div class="sub">' + sub + '</div></div>';
  }
  var segTotal = AC.board + AC.priced + AC.unpriced_record + AC.pretoken_excluded;
  function seg(n, color) { return '<span style="width:' + (n / segTotal * 100).toFixed(1) + '%;background:' + color + '"></span>'; }
  $('evidence').innerHTML =
    evCard('OOS VALUATION MISS', '×' + sizeStep.med_miss.toFixed(2),
      'LOGO median vs flat ×' + V.flat_med_miss.toFixed(2) + ' · ρ ' + sizeStep.rho.toFixed(2) +
      ' · WF ×' + V.wf_expanding.med_miss.toFixed(2) + ' (n=' + V.wf_expanding.n + ')') +
    evCard('CONFORMAL BANDS 50/80', Math.round(V.coverage50 * 100) + '%/' + Math.round(V.coverage80 * 100) + '%',
      'coverage achieved vs 50/80 target (N=' + V.n_fit + ')') +
    evCard('TOKEN ODDS AUC · ECE', cv.auc.toFixed(3) + '<span class="unit"> · </span>' + cv.ece5.toFixed(3),
      'Brier ' + cv.brier.toFixed(3) + ' vs base ' + O.null_brier.toFixed(3) +
      ' · WF ' + O.wf.auc.toFixed(3) + '/' + O.wf.brier.toFixed(3) + ' (n=' + O.wf.n + ')') +
    '<div class="ev-card"><div class="lab">758 LEDGER · STRICT 12M</div><div class="val">' + AC.total +
      '<span class="unit"> protocols · </span>' + A.farm.farm12 + '/' + D.rows.length + '<span class="unit"> 12m</span></div><div class="sub">' +
      AC.board + ' board · ' + A.farm.marginal + ' marginal · ' + A.farm.skip + ' skip</div><div class="segbar">' +
      seg(AC.board, '#3fb950') + seg(AC.priced, '#58a6ff') + seg(AC.unpriced_record, '#d29922') +
      seg(AC.pretoken_excluded, '#8b949e') + '</div></div>';

  var never = AC.never_ranked_top.slice(0, 3).map(function (n) {
    return esc(n.name) + ' ' + compact(n.tvl_usd);
  }).join(' · ');
  $('ribbon').innerHTML =
    '<div class="side left"><b>Accounting:</b> 758 = <b>' + AC.board + ' ranked</b> (' +
    (AC.watchlist + AC.early_sel) + ' + ' + AC.off_list + ' off-list) · <b>' + AC.priced_fit + ' priced</b> fit +' +
    AC.priced_excluded + ' mcap≤0 · <b>' + AC.unpriced_record + ' unpriced</b> record · <b>' +
    AC.pretoken_excluded + ' excluded</b> (' + AC.excluded_category + ' category, ' + AC.excluded_versioned + ' versioned)<br>' +
    'Never ranked: ' + never + ' · sha256 ' + AC.checksum.slice(0, 8) + '…</div>' +
    '<div class="side right"><b>Stepwise OOS:</b> value flat ×' + V.flat_med_miss.toFixed(2) +
    ' → <span class="ok">+size ×' + sizeStep.med_miss.toFixed(2) + ' ✓</span> → category/growth/age/chains <span class="no">✗</span> (placebo ✗)<br>' +
    'odds AUC ' + O.stepwise[0].auc.toFixed(3) + ' → <span class="ok">+family ' + O.stepwise[1].auc.toFixed(3) +
    ' ✓</span> → <span class="ok">+7d ' + cv.auc.toFixed(3) + ' ✓</span> · bands P25–P75 ' +
    V.loo_band.p25.toFixed(2) + '×–' + V.loo_band.p75.toFixed(2) + '×<br>' +
    'Group-CV: parent/fork intact · 0 sibling leaks · missAge barred · placebo ' +
    O.placebo.auc_mean.toFixed(3) + ' → <a href="#tab=audit" id="ribbon-audit">Model Audit</a></div>';
  $('ribbon-audit').addEventListener('click', function (e) { e.preventDefault(); showTab('audit'); });

  // ---- tabs ----
  var tabs = document.querySelectorAll('nav .tab');
  function showTab(name) {
    tabs.forEach(function (t) {
      var on = t.getAttribute('data-tab') === name;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    ['radar', 'ledger', 'live', 'audit'].forEach(function (n) { $('view-' + n).classList.toggle('hidden', n !== name); });
  }
  tabs.forEach(function (t) { t.addEventListener('click', function () { showTab(t.getAttribute('data-tab')); }); });

  // ---- single hero action panel (65%) + runners-up (35%) ----
  var evLeader = D.rows[0];
  var yieldTop = D.rows.filter(function (r) { return r.econ.netUsd > 0; })
    .sort(function (a, b) { return b.econ.netUsd - a.econ.netUsd || b.econ.yDrop - a.econ.yDrop || b.ev_usd - a.ev_usd; })
    .slice(0, 4);
  var yieldRank = new Map(D.rows.slice()
    .sort(function (a, b) { return b.econ.netUsd - a.econ.netUsd || b.econ.yDrop - a.econ.yDrop || b.ev_usd - a.ev_usd; })
    .map(function (r, i) { return [r.slug, i + 1]; }));
  var topAction = yieldTop[0];
  function k1(n) { return '$' + (n / 1000).toFixed(1) + 'K'; }
  // Uniform horizon label, no special-casing: cycle-positive but
  // 12m-negative rows are MARGINAL · CYCLE everywhere they appear.
  function cycleLabel(r) {
    return diag(r).net12 < 0 && r.econ.netUsd > 0 ? 'MARGINAL · CYCLE' : badgeLabel(r.display_verdict);
  }
  var heroHead = '';
  // Rounded to the nearest $10: a point net on a wide EV band is false precision.
  function approx(n) { return (n < 0 ? '~-$' : '~+$') + Math.abs(Math.round(n / 10) * 10).toLocaleString('en-US'); }
  if (topAction) {
    heroHead = '<div class="hero-head"><h2>$25K Action vs EV Leader</h2><span class="split-line">' +
      'multi-year cycle, not 12m: ' + (topAction.p_12m * 100).toFixed(0) + '% 12m / ' +
      (topAction.peer_odds * 100).toFixed(0) + '% ever · ' + A.farm.farm12 + '/' + D.rows.length +
      ' pass strict 12m · ' + A.farm.marginal + ' marginal</span></div>';
  }
  // Compact farm plan on the cover hero, derived from the row's own
  // farm_steps (count + summed gas + cheapest chain); full steps stay
  // in the inspector. No hard-coded protocol facts.
  function farmPlanLine(r) {
    var gas = 0, chain = '';
    r.farm_steps.forEach(function (s) {
      var m = s.match(/Cost: \$([0-9.]+)/); if (m) gas += parseFloat(m[1]);
      var c = s.match(/cheapest chain \(([^)]+)\)/); if (c) chain = c[1];
    });
    return '<b>Farm plan</b> (' + r.farm_steps.length + ' steps, gas ~$' + gas.toFixed(2) +
      '): 2 tranches' + (chain ? ' on ' + esc(chain) : '') +
      ' \u2192 native ' + esc(r.category) + ' action \u2192 hold to TGE/BE (12h/$300)' +
      ' \u2192 exit \u221235% 7d / TVL&lt;$2M / no TGE by BE \u2264' +
      (diag(r).tbe ? diag(r).tbe.toFixed(1) : '\u2014') + 'y';
  }
  var heroPanel = '';
  if (topAction) {
    var r0 = topAction, d0 = diag(r0);
    var dep0 = r0.econ.deployUsd, tb0 = Math.max(0, 25000 - dep0);
    heroPanel = '<div class="fn-card hero-main" data-slug="' + esc(r0.slug) + '">' +
      '<div class="l1">Deploy <b>' + k1(dep0) + '</b> to <b>' + esc(r0.name) + '</b>' +
      (tb0 > 0 ? ' + <b>' + k1(tb0) + '</b> T-bills' : '') +
      ' <span class="tag">' + cycleLabel(r0) + '</span></div>' +
      '<div class="l2"><span class="kpi">' + approx(r0.econ.netUsd) + '</span> <span class="hr">· ' +
      signedHr(netHr(r0.econ.netUsd)) + '</span><span class="netlab"> conditional multi-year cycle net (not 1Y) · odds ' +
      (r0.p_12m * 100).toFixed(0) + '% 12m / ' + (r0.peer_odds * 100).toFixed(0) + '% ever · BE ≤' +
      (d0.tbe ? d0.tbe.toFixed(1) : '—') + 'y · 12m stress ' + approx(d0.net12) + '</span></div>' +
      '<div class="l3">EV band P25–P75 ' + compact(r0.ev_usd * V.loo_band.p25) + '–' +
      compact(r0.ev_usd * V.loo_band.p75) + ' around EV ' + compact(r0.ev_usd) +
      ' · EV leader: ' + esc(evLeader.name) + ' ' + compact(evLeader.ev_usd) +
      ' EV, TVL ' + compact(evLeader.tvl_usd) + ' (' + badgeLabel(evLeader.display_verdict) + ' at $25K)</div>' +
      '<div class="l4">' + farmPlanLine(r0) + '</div></div>';
  }
  var runners = '<div class="runners">' + yieldTop.slice(1, 4).map(function (r, i) {
      var rd = diag(r);
      return '<div class="run-row" data-slug="' + esc(r.slug) + '"><span class="run-name">#' + (i + 2) + ' ' +
        esc(r.name) + '</span><span class="run-net">' + signed(r.econ.netUsd) + '</span>' +
        '<span class="run-sub">' + (r.p_12m * 100).toFixed(0) + '%/' + (r.peer_odds * 100).toFixed(0) +
        '% · BE ≤' + (rd.tbe ? rd.tbe.toFixed(1) : '—') + 'y · ' + cycleLabel(r) + '</span></div>';
    }).join('') + '</div>';
  $('hero').innerHTML = heroHead + '<div class="hero-cards">' + heroPanel + runners + '</div>';
  document.querySelectorAll('#hero [data-slug]').forEach(function (c) {
    c.addEventListener('click', function () { select(c.getAttribute('data-slug')); });
  });

  // ---- state, filters, sorts ----
  var state = { q: '', scope: 'all', cat: '', chain: '', sort: 'ev', sel: null, wi: { s: 0.2, kIdx: 3, T: 1 } };
  var cats = [...new Set(D.rows.map(function (r) { return r.category; }).filter(Boolean))].sort();
  var chains = [...new Set(D.rows.flatMap(function (r) { return r.chains; }))].sort();
  cats.forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = c; $('cat').appendChild(o); });
  chains.forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = c; $('chain').appendChild(o); });

  function filtered() {
    var q = state.q.toLowerCase();
    var rows = D.rows.filter(function (r) {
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
  function rangeBar(r) {
    var lo = r.ev_usd * V.loo_band.p25, hi = r.ev_usd * V.loo_band.p75;
    var scale = function (x) { return clamp((Math.log10(Math.max(x, 1)) - 4) / 4.3 * 100, 0, 100); };
    return '<div class="range" title="P25–P75 ' + compact(lo) + '–' + compact(hi) + '"><span style="left:' +
      scale(lo).toFixed(1) + '%;width:' + Math.max(2, scale(hi) - scale(lo)).toFixed(1) +
      '%"></span><i style="left:' + scale(r.ev_usd).toFixed(1) + '%"></i></div>';
  }
  function renderRows() {
    var rows = filtered();
    $('rows').innerHTML = rows.map(function (r) {
      return '<tr data-slug="' + esc(r.slug) + '" class="' + (state.sel === r.slug ? 'sel' : '') + '">' +
        '<td class="rr">#' + r.rank + ' [' + r.rank_lo + '–' + r.rank_hi + ']</td>' +
        '<td title="' + esc(r.name) + ' · ' + esc(r.category) + ' · ' + esc(r.tier) + ' · ' + esc(r.slug) +
        '"><span class="pname">' + esc(r.name) + '</span><br><span class="catline">' + esc(r.category) + '</span></td>' +
        '<td class="num">' + compact(r.tvl_usd) + '<br><span class="' + (r.change_7d !== null && r.change_7d < 0 ? 'down' : 'pos') + '">' + pct(r.change_7d) + '</span></td>' +
        '<td class="num" title="12m ' + (r.p_12m * 100).toFixed(1) + '% · ever ' + (r.peer_odds * 100).toFixed(1) + '%">' +
        (r.p_12m * 100).toFixed(0) + '%/' + (r.peer_odds * 100).toFixed(0) + '%</td>' +
        '<td class="num"><b>' + compact(r.ev_usd) + '</b> <span class="rr">' + compact(r.ev_usd * V.loo_band.p25) +
        '–' + compact(r.ev_usd * V.loo_band.p75) + '</span>' + rangeBar(r) + '</td>' +
        '<td class="num netcell ' + (r.econ.netUsd > 0 ? 'pos' : 'neg') + '">' + signed(r.econ.netUsd) + '</td>' +
        '<td class="num rr">#' + yieldRank.get(r.slug) + '</td>' +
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
      return '<p><b>' + esc(l.name) + '</b> (' + esc(l.category) + (l.cross_cat ? ', cross-cat.' : '') + ') — mcap ' +
        compact(l.mcap_usd) + ' · TVL ' + compact(l.tvl_usd) + ' · actual/est ' + l.ratio.toFixed(2) + '×</p>';
    }).join('');
    var chainTxt = row.chains.slice(0, 3).join(', ') + (row.chains.length > 3 ? ' +' + (row.chains.length - 3) + ' more' : '');
    var dg = diag(row);
    var ratios = row.live_peers.map(function (l) { return l.ratio; });
    var peerNames = row.live_peers.map(function (l) { return esc(l.name); }).join(', ');
    $('dossier').innerHTML =
      '<div class="dhead"><h2>' + esc(row.name) + '</h2><span class="actrank">EV #' + row.rank +
      ' · Yield #' + yieldRank.get(row.slug) + '</span>' + verdictPill(row.display_verdict) + '</div>' +
      '<p class="meta">' + esc(row.slug) + ' · ' + esc(row.category) + ' · TVL ' + compact(row.tvl_usd) +
      ' (7d ' + pct(row.change_7d) + ') · age ' + ageFmt(row.age_days) + ' · chains: ' + esc(chainTxt) + '</p>' +
      '<h3>Conditional multi-year cycle ($25K)</h3><div class="kpi-grid">' +
      '<span class="cell"><span class="lab">Ever-TGE cohort</span><span class="v" title="calibrated ' + (row.peer_odds * 100).toFixed(1) + '%">' + (row.peer_odds * 100).toFixed(0) + '%</span></span>' +
      '<span class="cell"><span class="lab">12m heuristic</span><span class="v" title="uncalibrated ' + (row.p_12m * 100).toFixed(1) + '%">' + (row.p_12m * 100).toFixed(0) + '%</span></span>' +
      '<span class="cell"><span class="lab">If-launched/EV</span><span class="v" title="' + usd(row.if_launched_usd) + ' / ' + usd(row.ev_usd) + '">' + compact(row.if_launched_usd) + '/' + compact(row.ev_usd) + '</span></span>' +
      '<span class="cell"><span class="lab">Deployable (0.25%)</span><span class="v">' + usd(e.deployUsd) + '</span></span>' +
      '<span class="cell"><span class="lab">Cycle net (not 1Y)</span><span class="v">' + signed(e.netUsd) + ' (' + signedHr(netHr(e.netUsd)) + ')</span></span>' +
      '<span class="cell"><span class="lab">Pre-labor/BE</span><span class="v">$' + Math.round(e.usdPerHr) + '/h · ' + (dg.tbe === null ? '—' : '≤' + dg.tbe.toFixed(1) + 'y') + '</span></span></div>' +
      '<p class="stress"><span>Stress: 2yr ' + signedUsd(dg.net2) + ' · 12m ' + signedUsd(dg.net12) +
      ' · 10% drop ' + signedUsd(dg.nets10) + '</span><span class="pass">' + A.farm.farm12 + '/' + D.rows.length + ' pass 12m</span></p>' +
      '<h3>Peer calibration &amp; uncertainty (' + esc(row.category) + ' N=' + liveCatN + ')</h3>' +
      '<p class="peer-sum"><b>Nearest ' + row.live_peers.length + ' peers (' + peerNames + '):</b> actual/est ' +
      Math.min.apply(null, ratios).toFixed(2) + '×–' + Math.max.apply(null, ratios).toFixed(2) + '× · LOGO band P25–P75 ' +
      V.loo_band.p25.toFixed(2) + '×–' + V.loo_band.p75.toFixed(2) + '×</p>' +
      '<p class="peer-caveat">Screen score, not a point forecast: ever-odds lack a launch clock (older protocols carry delay risk); rank CI [' +
      row.rank_lo + '–' + row.rank_hi + '] is wide by design.</p>' +
      '<h3>EV conformal range</h3><p class="peer-sum">P25–P75 <b>' + compact(row.ev_usd * V.loo_band.p25) + '–' +
      compact(row.ev_usd * V.loo_band.p75) + '</b> · P10–P90 ' + compact(row.ev_usd * V.loo_band.p10) + '–' +
      compact(row.ev_usd * V.loo_band.p90) + ' around EV ' + compact(row.ev_usd) + '</p>' + rangeBar(row) +
      (row.verdict_reason ? '<p class="peer-caveat">' + esc(row.verdict_reason) + '</p>' : '') +
      '<details><summary>Show peer details (' + row.live_peers.length + '), formula &amp; value basis (' +
      compact(row.if_launched_usd) + ' size-only)</summary>' +
      '<p class="formnote">Cycle net = gross (20% drop, ever p) − 4.5% 1yr carry − $300 labour, charged once; not a 1Y return; gross ' + pct2(e.yDrop) +
      '; breaks even at p ≥ ' + (dg.pbe === null ? '—' : Math.round(dg.pbe * 100) + '%') + ' on that carry' +
      (dg.tbe === null ? ' — no breakeven wait at current odds.' : ' or wait ≤ ' + dg.tbe.toFixed(2) + 'y.') +
      ' Value is size-only (ln mcap = ' + V.alpha.toFixed(2) + ' + ' + V.beta.toFixed(2) + '·ln TVL): category/growth/age/chains terms failed the LOGO gate. ' +
      'Peers land ' + V.loo_band.p25.toFixed(2) + '×–' + V.loo_band.p75.toFixed(2) + '× of estimate (P25–P75) — wide on purpose: the model ranks, it does not price.</p>' +
      '<div class="peers">' + peerLines + '</div></details>' +
      '<details id="farm-details"><summary>Farm plan — ' + row.farm_steps.length +
      ' steps with cost &amp; time (every board row carries its own)</summary>' +
      '<ol class="farmsteps">' + row.farm_steps.map(function (s) {
        return '<li>' + esc(s) + '</li>';
      }).join('') + '</ol></details>' +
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
      $('wi-out').innerHTML = '<span title="Deploy ' + compact(m.dep) + ' · Gross ' + (m.g * 100).toFixed(1) +
        '% · $' + wiPreLaborHr + '/h pre-labor">Cycle net (hold ' + state.wi.T.toFixed(1) + 'y) <b>' + signed(m.net) + '</b> · ' + signedHr(wiNetHr) +
        ' net · $' + wiPreLaborHr + '/h pre</span>' + verdictPill(m.badge);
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
    document.querySelectorAll('#hero .fn-card').forEach(function (c) {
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

  // ---- 758 ledger ----
  $('ledger-note').textContent = 'All ' + AC.total + ' snapshot protocols (≥$5M TVL, sealed 2026-11-14) with exactly one bucket each: ' +
    AC.board + ' board + ' + AC.priced_fit + ' priced fit peers + ' + AC.priced_excluded + ' priced excluded (mcap ≤ 0) + ' +
    AC.unpriced_record + ' unpriced token record + ' + AC.pretoken_excluded + ' pre-token excluded = ' + AC.total + '. Sorted by TVL.';
  $('ledger-rows').innerHTML = D.ledger.map(function (l) {
    return '<tr><td>' + esc(l[0]) + '</td><td>' + esc(l[1]) + '</td><td class="num">' + compact(l[2]) +
      '</td><td>' + esc(l[3]) + '</td><td>' + esc(l[4]) + '</td></tr>';
  }).join('');

  // ---- live comps ----
  $('live-rows').innerHTML = D.live.map(function (l) {
    var miss = (l.mcap_usd !== null && l.mcap_usd > 0) ? ((l.if_launched_usd - l.mcap_usd) / l.mcap_usd * 100) : null;
    var ratio = (l.mcap_usd !== null && l.mcap_usd > 0) ? (l.mcap_usd / l.if_launched_usd) : null;
    return '<tr><td>' + esc(l.name) + '<br><span style="color:var(--muted);font-size:12px">' + esc(l.slug) + '</span></td>' +
      '<td>' + esc(l.category) + '</td><td class="num">' + compact(l.tvl_usd) + '</td>' +
      '<td class="num">' + (l.mcap_usd === null ? '—' : compact(l.mcap_usd)) + '</td>' +
      '<td class="num">' + pct(l.change_7d) + '</td>' +
      '<td class="num">' + usd(l.if_launched_usd) + '</td>' +
      '<td class="num">' + (ratio === null ? '—' : ratio.toFixed(2) + '×') + '</td>' +
      '<td class="num">' + (miss === null ? '—' : (miss > 0 ? '+' : '') + miss.toFixed(0) + '%') + '</td>' +
      '<td>' + ((l.mcap_usd !== null && l.mcap_usd > 0) ? 'Yes' : '<span class="excl">Excluded — mcap ≤ 0</span>') + '</td></tr>';
  }).join('');

  // ---- model audit ----
  var topWl = D.rows.filter(function (r) { return r.tier === 'WATCHLIST'; })[0];
  var offTop = D.rows.filter(function (r) { return r.tier === 'OFF-LIST'; }).slice(0, 2);
  $('banner').innerHTML =
    '<h2>Watchlist-Complete + Off-List, board ranked By EV</h2><p>All 40 watchlist names are ranked here, plus ' +
    AC.off_list + ' pre-token protocols above the $50M floor the watchlist missed — led by <b>' + esc(offTop[0].name) +
    ' (EV #' + offTop[0].rank + ')</b> and <b>' + esc(offTop[1].name) + ' (EV #' + offTop[1].rank + ')</b>. ' +
    '<b>' + esc(topWl.name) + '</b>, the top watchlist name, sits at EV #' + topWl.rank + '.</p>';
  $('accounting').innerHTML =
    '<span><b>758</b> protocols ≥ $5M TVL</span>' +
    '<span>= <b>' + AC.board + '</b> board (40 watchlist + ' + AC.off_list + ' off-list + ' + AC.early_sel + ' early)</span>' +
    '<span>+ <b>' + AC.priced_fit + '</b> priced fit peers + <b>' + AC.priced_excluded + '</b> priced excluded</span>' +
    '<span>+ <b>' + AC.unpriced_record + '</b> unpriced token record (' + AC.symbol_only + ' symbol-only + ' + AC.gecko_symbol + ' gecko+symbol)</span>' +
    '<span>+ <b>' + AC.pretoken_excluded + '</b> pre-token excluded (' + AC.excluded_category + ' category + ' + AC.excluded_versioned + ' versioned)</span>' +
    '<span class="dim">eligible unselected: ' + AC.early_unselected + ' — every eligible pre-token protocol is on the board</span>';
  var valRows = V.stepwise.map(function (s) {
    return '<tr><td>' + esc(s.label) + '</td><td class="num">×' + s.med_miss.toFixed(2) + '</td><td class="num">' +
      s.log_rmse.toFixed(3) + '</td><td>' + (s.kept ? '<b>KEPT</b>' : 'rejected') + '</td></tr>';
  }).join('');
  var oddsRows = O.stepwise.map(function (s) {
    return '<tr><td>' + esc(s.label) + '</td><td class="num">' + s.auc.toFixed(3) + '</td><td class="num">' +
      s.brier.toFixed(4) + '</td><td>' + (s.kept ? '<b>KEPT</b>' : '—') + '</td></tr>';
  }).join('');
  $('validation').innerHTML =
    '<div class="box"><h3>Value — LOGO stepwise, ' + V.n_fit + ' peers</h3><table><thead><tr><th>Term</th><th>Median miss</th><th>log-RMSE</th><th>Gate</th></tr></thead><tbody>' +
    valRows + '</tbody></table><p class="note" style="font-size:12px">Kept only if both metrics fall. ρ ' +
    sizeStep.rho.toFixed(2) + ' · within ×3 ' + Math.round(sizeStep.within3 * 100) + '% · MedAPE ' +
    (V.loo_med_ape * 100).toFixed(1) + '% (audit only). The model ranks; it does not price.</p></div>' +
    '<div class="box"><h3>Odds — grouped-CV stepwise, N=' + O.n_odds + '</h3><table><thead><tr><th>Term</th><th>AUC</th><th>Brier</th><th>Gate</th></tr></thead><tbody>' +
    oddsRows + '</tbody></table><p class="note" style="font-size:12px">Kept only if AUC rises and Brier falls. Placebo 200× AUC ' +
    O.placebo.auc_mean.toFixed(3) + ' · full-758 slice AUC ' + O.slice758.auc.toFixed(3) + '.</p></div>' +
    '<div class="box"><h3>Leakage audit — barred features</h3><table><tbody>' +
    '<tr><td>CoinGecko id / symbol / mcap</td><td>Barred — presence is the answer</td></tr>' +
    '<tr><td>Sibling-token / watchlist flag</td><td>Barred — reads label/list construction</td></tr>' +
    '<tr><td>Log family size (names only)</td><td>KEPT — structural, no token status</td></tr>' +
    '<tr><td>Missing listing date</td><td>Barred — metadata artifact; median-imputed</td></tr>' +
    '<tr><td>Staking/pool2/governance ids</td><td>Not in snapshot; never used</td></tr>' +
    '</tbody></table></div>' +
    '<div class="zone"><b>Two precision zones.</b> Top-20 rows are high-stability (median 90% rank width ' +
    A.bootstrap.top20_median_width + '); the full board is a wide tail (median ' + A.bootstrap.all_median_width +
    '; ' + A.bootstrap.wide_count + ' of 200 rows wider than 35). Read the tail as direction, not precise rank.</div>';
  $('audit-body').innerHTML =
    '<h2>Conformal bands — target vs achieved</h2><p class="note">Nested LOGO coverage achieved vs target, size-only value model: ' +
    Math.round(V.coverage50 * 100) + '% of peers inside the target 50% band (P25–P75 ' + V.loo_band.p25.toFixed(2) +
    '×–' + V.loo_band.p75.toFixed(2) + '×), ' + Math.round(V.coverage80 * 100) + '% inside the target 80% band (P10–P90 ' +
    V.loo_band.p10.toFixed(2) + '×–' + V.loo_band.p90.toFixed(2) + '×). Production intervals multiply the point EV by these residual quantiles; the board range bar draws P25–P75 on a log scale.</p>' +
    '<h2>Odds calibration — quintiles (out-of-fold)</h2><table class="audit-table"><thead><tr><th>Quintile</th><th>Mean predicted</th><th>Empirical rate</th><th>n</th></tr></thead><tbody>' +
    O.quintiles.map(function (q) {
      return '<tr><td>Q' + q.quintile + '</td><td class="num">' + q.mean_pred.toFixed(3) + '</td><td class="num">' +
        q.empirical_rate.toFixed(3) + '</td><td class="num">' + q.n + '</td></tr>';
    }).join('') + '</tbody></table>' +
    '<h2>Farm verdicts (Option 1 tiers)</h2><table class="audit-table"><thead><tr><th>Verdict</th><th>Rows</th><th>Meaning</th></tr></thead><tbody>' +
    '<tr><td>' + verdictPill('FARM (12M)') + '</td><td class="num">' + A.farm.farm12 + '</td><td>12m-odds stress net &gt; $0. Max 12m gross on the board is ' + (A.farm.stress_max_g * 100).toFixed(2) + '% vs the 5.70% minimum break-even at a full $25k ticket — honestly empty.</td></tr>' +
    '<tr><td>' + verdictPill('CONDITIONAL') + '</td><td class="num">' + A.farm.conditional + '</td><td>Ever-odds net &gt; $0 and survives a 2-year carry (compounded T-bill + $600 labor).</td></tr>' +
    '<tr><td>' + verdictPill('MARGINAL') + '</td><td class="num">' + A.farm.marginal + '</td><td>Gross beats the 4.5% T-bill; ' + A.farm.net_positive + ' of the board are net-positive at ever odds but fail the strict 12m/2yr checks. Yield-ranked, horizon-disclosed.</td></tr>' +
    '<tr><td>' + verdictPill('SKIP') + '</td><td class="num">' + (A.farm.skip - A.farm.skip_tvl) + '</td><td>Gross ≤ 4.5% — fails the T-bill hurdle on capital alone. Watch, don’t farm.</td></tr>' +
    '<tr><td>' + verdictPill('SKIP · TVL') + '</td><td class="num">' + A.farm.skip_tvl + '</td><td>Display variant of SKIP at TVL ≥ $1B: dilution alone blocks the farm. Counts as SKIP (' + A.farm.skip + ' total).</td></tr>' +
    '</tbody></table>' +
    '<h2>Temporal walk-forward (expanding, dated rows)</h2><p class="note">Train on earlier listings, test on later blocks (50–100% quantiles). ' +
    'Value: median miss ×' + V.wf_expanding.med_miss.toFixed(2) + ', log-RMSE ' + V.wf_expanding.log_rmse.toFixed(3) +
    ' (n=' + V.wf_expanding.n + ') vs LOGO ×' + sizeStep.med_miss.toFixed(2) + '. Odds: AUC ' + O.wf.auc.toFixed(3) +
    ', Brier ' + O.wf.brier.toFixed(3) + ', ECE ' + O.wf.ece5.toFixed(3) + ' (n=' + O.wf.n + ') vs grouped-CV AUC ' +
    cv.auc.toFixed(3) + ' / Brier ' + cv.brier.toFixed(3) + '. Temporal drift and age censoring make WF the harsher read; ' +
    'both are reported, neither is hidden.</p>' +
    '<h2>Challengers — strict admission gate</h2><table class="audit-table"><thead><tr><th>Challenger</th><th>Grouped/LOGO</th><th>WF</th><th>Gate</th></tr></thead><tbody>' +
    V.challengers.map(function (c) {
      return '<tr><td>Value: ' + esc(c.label) + '</td><td class="num">×' + c.med_miss.toFixed(2) + ' / ' +
        c.log_rmse.toFixed(3) + '</td><td class="num">×' + c.wf_miss.toFixed(2) + '</td><td>' +
        (c.kept ? '<b>KEPT</b>' : 'rejected') + '</td></tr>';
    }).join('') +
    O.challengers.map(function (c) {
      return '<tr><td>Odds: ' + esc(c.label) + '</td><td class="num">' + c.auc.toFixed(3) + ' / ' +
        c.brier.toFixed(4) + '</td><td class="num">' + c.wf_brier.toFixed(4) + '</td><td>' +
        (c.kept ? '<b>KEPT</b>' : 'rejected') + '</td></tr>';
    }).join('') +
    '<tr><td>Odds: OOF stack logistic + GBDT</td><td colspan="2">tested offline, no grouped gain</td><td>rejected</td></tr>' +
    '</tbody></table><p class="note">Value gate: LOGO miss −0.05, log-RMSE no worse, WF miss within +0.10 of production. ' +
    'Odds gate: AUC +0.003, Brier −0.002, ECE ≤ 0.030, WF Brier within +0.002. Ledger checksum sha256 ' +
    AC.checksum.slice(0, 16) + '… over bucket:sorted-slugs.</p>' +
    '<h2>Fit details</h2><dl class="fit">' +
    '<dt>Value equation</dt><dd>ln(mcap) = ' + V.alpha.toFixed(4) + ' + ' + V.beta.toFixed(4) + ' · ln(TVL), size-only, N=' + V.n_fit + ' priced peers, LOGO groups ' + V.logo_groups + '</dd>' +
    '<dt>Odds features</dt><dd>' + O.features.join(', ') + ' · λ=' + O.lambda + ' · EB m=' + O.m + ' · weights [' +
    O.weights.map(function (w) { return w.toFixed(3); }).join(', ') + ']</dd>' +
    '<dt>Odds sample</dt><dd>N=' + O.n_odds + ' DeFi-eligible (' + O.n_tokened + ' token record / ' + O.n_pretoken + ' pre-token), grouped 5×10 CV, families intact</dd>' +
    '<dt>Bootstrap</dt><dd>Joint value+odds refit B=' + A.bootstrap.b + ' (seed ' + A.bootstrap.seed + '); median 90% rank width top-20 ' +
    A.bootstrap.top20_median_width + ', all-200 ' + A.bootstrap.all_median_width + ', max ' + A.bootstrap.max_width + '</dd>' +
    '<dt>Excluded from value fit</dt><dd>' + V.n_excluded + ' priced peers with mcap ≤ 0 (listed in 758 Ledger)</dd>' +
    '<dt>Yield kink</dt><dd>Sublinear valuation (exponent ' + V.beta.toFixed(2) + ') plus the 0.25% TVL cap puts the yield optimum near $10M TVL — disclosed, not special-cased. ' +
    O.clamped_p12 + ' board row(s) had raw p_12m outside [0,1] and were clamped.</dd></dl>';

  // ---- deep links + first render (dossier defaults to top yield action) ----
  var h = new URLSearchParams(location.hash.slice(1));
  if (h.get('tab')) showTab(h.get('tab'));
  if (h.get('scope') && ['all', 'marginal', 'skip', 'watchlist', 'offlist', 'early'].indexOf(h.get('scope')) >= 0) setScope(h.get('scope'));
  if (h.get('sort') && ['ev', 'yield', 'size'].indexOf(h.get('sort')) >= 0) setSort(h.get('sort'));
  if (h.get('cat')) { state.cat = h.get('cat'); $('cat').value = state.cat; }
  if (h.get('chain')) { state.chain = h.get('chain'); $('chain').value = state.chain; }
  renderRows();
  select(h.get('row') || topAction.slug, { scroll: false });
  if (h.get('farm')) {
    var fd = $('farm-details');
    if (fd) { fd.open = true; fd.scrollIntoView({ block: 'start' }); }
  }
})();
