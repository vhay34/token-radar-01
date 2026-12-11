// Token Radar v4.2 dashboard: tier-separation cover, no network.
// Bands: one-line header (no pills), ONE emerald hero (4 cycle-farm cards,
// no KPI cards above it), matte borderless proof strip (grouped + WF
// metrics, ablation + anti-leak, 758 accounting + checksum), sort/filter,
// 6-column board + inspector with visible formula.
// Board.json ranks By EV; default view By $25K Yield (row 1 = hero card 1).
// peer_odds = cross-sectional peer-tokened share at current age.
// One farm engine everywhere: deploy min($25k, 0.25% of TVL), g = p*s*V/TVL,
// 1-cycle net at ever-TGE odds minus 1yr 4.5% T-bill + 12h labor (not
// annualized). Tiers: FAST-12M / CYCLE+ / WATCH / SKIP.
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
  function badgeLabel(v) { return v === 'CYCLE+' ? 'CYCLE-FARM' : (v === 'SKIP' || v === 'SKIP · TVL') ? 'SKIP-DILUTED' : v; }
  function verdictPill(v) {
    var l = badgeLabel(v);
    return '<span class="vd ' + l.replace(/\s+/g, '-').replace(/[()+]/g, '') + '">' + l + '</span>';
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
    var tier = net12 > 0 ? 'FAST-12M' : net > 0 ? 'CYCLE+' : g > 0.045 ? 'WATCH' : 'SKIP';
    var badge = tier === 'CYCLE+' ? 'CYCLE-FARM' : tier === 'SKIP' ? 'SKIP-DILUTED' : tier;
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

  // ---- header line + matte proof strip ----
  var cv = O.cv[0];
  var sizeStep = V.stepwise[1];
  $('snap').textContent = '2026-11-14 · 758 ≥$5M TVL · sealed snapshot';
  $('auditline').textContent = 'grouped + walk-forward · placebo AUC ' + O.placebo.auc_mean.toFixed(3) +
    ' · parity diff=0 · 0 leak hits';
  $('count-radar').textContent = '(' + D.rows.length + ')';
  $('count-live').textContent = '(' + D.live.length + ')';
  $('scope-cycleplus').textContent = 'Cycle-farm ' + A.farm.cycleplus;
  $('scope-skip').textContent = 'Skip-diluted ' + A.farm.skip;
  function proofCol(lab, l1, l2) {
    return '<div class="col"><div class="lab">' + lab + '</div><div class="line">' + l1 +
      '</div><div class="line dim">' + l2 + '</div></div>';
  }
  var wfYoung = V.wf_expanding.blocks[V.wf_expanding.blocks.length - 1];
  $('proof').innerHTML =
    proofCol('VALUATION OOS',
      '×' + sizeStep.med_miss.toFixed(2) + ' LOGO miss vs flat ×' + V.flat_med_miss.toFixed(2) +
      ' · ρ ' + sizeStep.rho.toFixed(2) + ' · N=' + V.n_fit,
      'bands ' + Math.round(V.coverage50 * 100) + '/' + Math.round(V.coverage80 * 100) +
      ' in 50/80 · WF ×' + V.wf_expanding.med_miss.toFixed(2) + ' (n=' + V.wf_expanding.n +
      ', youngest ×' + wfYoung.med_miss.toFixed(2) + ')') +
    proofCol('ODDS OOS (PEER-TOKENED)',
      'AUC ' + cv.auc.toFixed(3) + ' · Brier ' + cv.brier.toFixed(3) + ' · BSS +' +
      (cv.bss * 100).toFixed(1) + '% · ECE ' + cv.ece5.toFixed(3),
      'placebo ' + O.placebo.auc_mean.toFixed(3) + ' · WF AUC ' + O.wf.auc.toFixed(3) +
      ' Brier ' + O.wf.brier.toFixed(3) + ' (N=' + O.n_odds + ')') +
    proofCol('ABLATION + ANTI-LEAK',
      'size-only + 6 odds terms kept; V1–V5 / O1–O4 rejected',
      'naive−grouped ΔAUC ' + (O.naive.auc - cv.auc >= 0 ? '+' : '') + (O.naive.auc - cv.auc).toFixed(4) +
      ' · sibling inflation ≈ 0 · audit tab') +
    proofCol('ACCOUNTING 758',
      AC.total + ' = ' + AC.board + ' board + ' + AC.priced_fit + ' fit + ' + AC.priced_excluded +
      ' + ' + AC.unpriced_record + ' + ' + AC.pretoken_excluded + ' excl',
      'sha256 ' + AC.checksum.slice(0, 8) + '… · curator ' + AC.segments.curator_board + '/' +
      AC.board + ' tagged · strict 12m ' + A.farm.fast12 + '/' + D.rows.length);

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

  // ---- ONE emerald hero: headline + 4 cycle-farm cards ----
  var evLeader = D.rows[0];
  var yieldTop = D.rows.filter(function (r) { return r.econ.netUsd > 0; })
    .sort(function (a, b) { return b.econ.netUsd - a.econ.netUsd || b.econ.yDrop - a.econ.yDrop || b.ev_usd - a.ev_usd; })
    .slice(0, 4);
  var yieldRank = new Map(D.rows.slice()
    .sort(function (a, b) { return b.econ.netUsd - a.econ.netUsd || b.econ.yDrop - a.econ.yDrop || b.ev_usd - a.ev_usd; })
    .map(function (r, i) { return [r.slug, i + 1]; }));
  var topAction = yieldTop[0];
  function k1(n) { return '$' + (n / 1000).toFixed(1) + 'K'; }
  if (topAction) {
    var dep0 = topAction.econ.deployUsd;
    var tbill = Math.max(0, 25000 - dep0);
    var td = diag(topAction);
    $('hero').innerHTML =
      '<div class="hero-head"><span class="hero-title">' + A.farm.cycleplus +
      ' cycle-farm plays — deploy <b>' + k1(dep0) + '</b> to <b>' + esc(topAction.name) + '</b> (' +
      signed(topAction.econ.netUsd) + ' cycle · BE ≤' + (td.tbe ? td.tbe.toFixed(1) : '—') + 'y)' +
      (tbill > 0 ? ' + <b>' + k1(tbill) + '</b> T-bills' : '') + '</span>' +
      '<span class="hero-sub">strict 12m ' + A.farm.fast12 + '/' + D.rows.length + ' pass · 12m stress ' +
      signedUsd(td.net12) + ' · not annualized · EV leader <span class="evlink" data-slug="' +
      esc(evLeader.slug) + '">' + esc(evLeader.name) + ' ' + compact(evLeader.ev_usd) + ' CI [' +
      evLeader.rank_lo + '–' + evLeader.rank_hi + '] ' + badgeLabel(evLeader.display_verdict) +
      '</span></span></div>' +
      '<div class="hero-cards">' +
      yieldTop.map(function (r, i) {
        var rd = diag(r);
        return '<div class="fn-card' + (i === 0 ? ' top' : '') + '" data-slug="' + esc(r.slug) + '"><div class="l1">#' + (i + 1) + ' YIELD ' + esc(r.name) +
          (i === 0 ? ' <span class="tag">TOP ACTION</span>' : '') + '</div>' +
          '<div class="l2"><span class="kpi">' + signed(r.econ.netUsd) + '</span> <span class="hr">· ' +
          signedHr(netHr(r.econ.netUsd)) + '</span><span class="netlab"> net</span></div>' +
          '<div class="l3">Deploy ' + compact(r.econ.deployUsd) + ' · BE ≤' + (rd.tbe ? rd.tbe.toFixed(1) : '—') +
          'y · 12m ' + (r.p_12m * 100).toFixed(0) + '% · peer-tokened ' + (r.peer_odds * 100).toFixed(0) + '%</div></div>';
      }).join('') + '</div>';
    document.querySelector('#hero .evlink').addEventListener('click', function () { select(evLeader.slug); });
    document.querySelectorAll('#hero .fn-card').forEach(function (c) {
      c.addEventListener('click', function () { select(c.getAttribute('data-slug')); });
    });
  }

  // ---- state, filters, sorts ----
  var state = { q: '', scope: 'all', cat: '', chain: '', sort: 'yield', sel: null, wi: { s: 0.2, kIdx: 3, T: 1 } };
  var cats = [...new Set(D.rows.map(function (r) { return r.category; }).filter(Boolean))].sort();
  var chains = [...new Set(D.rows.flatMap(function (r) { return r.chains; }))].sort();
  cats.forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = c; $('cat').appendChild(o); });
  chains.forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = c; $('chain').appendChild(o); });

  function filtered() {
    var q = state.q.toLowerCase();
    var rows = D.rows.filter(function (r) {
      if (state.scope === 'cycleplus' && r.econ.verdict !== 'CYCLE+') return false;
      if (state.scope === 'watch' && r.econ.verdict !== 'WATCH') return false;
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
        '<td class="rr">yield #' + yieldRank.get(r.slug) + '<br>EV #' + r.rank + ' [' + r.rank_lo + '–' + r.rank_hi + ']</td>' +
        '<td title="' + esc(r.name) + ' · ' + esc(r.category) + ' · ' + esc(r.tier) + ' · ' + esc(r.slug) +
        '"><span class="pname">' + esc(r.name) + '</span><br><span class="catline">' + esc(r.category) + '</span></td>' +
        '<td class="num">' + compact(r.tvl_usd) + '<br><span class="' + (r.change_7d !== null && r.change_7d < 0 ? 'down' : 'pos') + '">' + pct(r.change_7d) + '</span></td>' +
        '<td class="num" title="12m heuristic ' + (r.p_12m * 100).toFixed(1) + '% · peer-tokened share ' + (r.peer_odds * 100).toFixed(1) + '% (cross-sectional)">' +
        (r.p_12m * 100).toFixed(0) + '%/' + (r.peer_odds * 100).toFixed(0) + '%</td>' +
        '<td class="num"><b>' + compact(r.ev_usd) + '</b> <span class="rr">' + compact(r.ev_usd * V.loo_band.p25) +
        '–' + compact(r.ev_usd * V.loo_band.p75) + '</span>' + rangeBar(r) + '</td>' +
        '<td class="num"><span class="netcell ' + (r.econ.netUsd > 0 ? 'pos' : 'neg') + '">' + signed(r.econ.netUsd) +
        '</span> ' + verdictPill(r.display_verdict) + '</td></tr>';
    }).join('') || '<tr><td colspan="6">No protocols match these filters.</td></tr>';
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
      '<p class="hero-net">' + signed(e.netUsd) + ' <span>1-cycle net · ' + signedHr(netHr(e.netUsd)) +
      ' net · deploy ' + compact(e.deployUsd) + '</span></p>' +
      '<h3>1-cycle economics ($25K · not annualized)</h3><div class="kpi-grid">' +
      '<span class="cell"><span class="lab">Peer-tokened share</span><span class="v" title="cross-sectional ' + (row.peer_odds * 100).toFixed(1) + '% at current age — not a future ever-TGE probability">' + (row.peer_odds * 100).toFixed(0) + '%</span></span>' +
      '<span class="cell"><span class="lab">12m heuristic</span><span class="v" title="uncalibrated ' + (row.p_12m * 100).toFixed(1) + '%">' + (row.p_12m * 100).toFixed(0) + '%</span></span>' +
      '<span class="cell"><span class="lab">If-launched/EV</span><span class="v" title="' + usd(row.if_launched_usd) + ' / ' + usd(row.ev_usd) + '">' + compact(row.if_launched_usd) + '/' + compact(row.ev_usd) + '</span></span>' +
      '<span class="cell"><span class="lab">Deployable (0.25%)</span><span class="v">' + usd(e.deployUsd) + '</span></span>' +
      '<span class="cell"><span class="lab">1-cycle net (1yr)</span><span class="v">' + signed(e.netUsd) + ' (' + signedHr(netHr(e.netUsd)) + ')</span></span>' +
      '<span class="cell"><span class="lab">Pre-labor/BE</span><span class="v">$' + Math.round(e.usdPerHr) + '/h · ' + (dg.tbe === null ? '—' : '≤' + dg.tbe.toFixed(1) + 'y') + '</span></span></div>' +
      '<p class="stress"><span>Stress: 2yr ' + signedUsd(dg.net2) + ' · 12m ' + signedUsd(dg.net12) +
      ' · 10% drop ' + signedUsd(dg.nets10) + '</span><span class="pass">' + A.farm.fast12 + '/' + D.rows.length + ' pass 12m</span></p>' +
      '<h3>Peer calibration &amp; uncertainty (' + esc(row.category) + ' N=' + liveCatN + ')</h3>' +
      '<p class="peer-sum"><b>Nearest ' + row.live_peers.length + ' peers (' + peerNames + '):</b> actual/est ' +
      Math.min.apply(null, ratios).toFixed(2) + '×–' + Math.max.apply(null, ratios).toFixed(2) + '× · LOGO band P25–P75 ' +
      V.loo_band.p25.toFixed(2) + '×–' + V.loo_band.p75.toFixed(2) + '×</p>' +
      '<p class="peer-caveat">Screen score, not a point forecast: peer-tokened share has no launch clock (older protocols carry delay risk); rank CI [' +
      row.rank_lo + '–' + row.rank_hi + '] is wide by design.</p>' +
      '<ul class="conf"><li>EV P25–P75 <b>' + compact(row.ev_usd * V.loo_band.p25) + '–' +
      compact(row.ev_usd * V.loo_band.p75) + '</b> around ' + compact(row.ev_usd) + '</li>' +
      '<li>P10–P90 ' + compact(row.ev_usd * V.loo_band.p10) + '–' + compact(row.ev_usd * V.loo_band.p90) +
      ' · bands measured ' + Math.round(V.coverage50 * 100) + '%/' + Math.round(V.coverage80 * 100) + '% OOS</li></ul>' +
      (row.verdict_reason ? '<p class="peer-caveat">' + esc(row.verdict_reason) + '</p>' : '') +
      '<p class="condline">Survivor-conditioned sensitivity (O1 cure, not in EV/tier): still-pre-token ever ' +
      Math.round(row.cond_ever * 100) + '% at fitted G, ' +
      Math.round((row.cure_pi * 0.1 / Math.max(1 - row.cure_pi * 0.9, 1e-9)) * 100) +
      '% if G=0.90 — cross-sectional share above is not a future probability.</p>' +
      '<p class="formnote">Formula: Net = deploy × (gross − 4.5% T-bill) − $300 labour, gross ' + pct2(e.yDrop) +
      ' = peer-tokened share × 20% drop × if-launched / TVL; breaks even at share ≥ ' +
      (dg.pbe === null ? '—' : Math.round(dg.pbe * 100) + '%') + ' (1yr)' +
      (dg.tbe === null ? ', no breakeven wait at current odds.' : ' or wait ≤ ' + dg.tbe.toFixed(2) + 'y.') +
      ' Value size-only: ln mcap = ' + V.alpha.toFixed(2) + ' + ' + V.beta.toFixed(2) + '·ln TVL.</p>' +
      '<details><summary>Show peer details (' + row.live_peers.length + ') &amp; value basis (' +
      compact(row.if_launched_usd) + ' size-only)</summary>' +
      '<div class="peers">' + peerLines + '</div></details>' +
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
      $('wi-out').innerHTML = '<span>' + state.wi.T.toFixed(1) + 'y Net <b>' + signed(m.net) + '</b> (' + signedHr(wiNetHr) +
        ' net · $' + wiPreLaborHr + '/h pre-labor) · Gross ' + (m.g * 100).toFixed(1) +
        '%</span>' + verdictPill(m.badge);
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
    '<h2>Watchlist-Complete + Off-List; board.json By EV, default view By $25K Yield</h2><p>All 40 watchlist names are ranked here, plus ' +
    AC.off_list + ' pre-token protocols above the $50M floor the watchlist missed — led by <b>' + esc(offTop[0].name) +
    ' (EV #' + offTop[0].rank + ')</b> and <b>' + esc(offTop[1].name) + ' (EV #' + offTop[1].rank + ')</b>. ' +
    '<b>' + esc(topWl.name) + '</b>, the top watchlist name, sits at EV #' + topWl.rank + '.</p>';
  $('accounting').innerHTML =
    '<span><b>758</b> protocols ≥ $5M TVL</span>' +
    '<span>= <b>' + AC.board + '</b> board (40 watchlist + ' + AC.off_list + ' off-list + ' + AC.early_sel + ' early)</span>' +
    '<span>+ <b>' + AC.priced_fit + '</b> priced fit peers + <b>' + AC.priced_excluded + '</b> priced excluded</span>' +
    '<span>+ <b>' + AC.unpriced_record + '</b> unpriced token record (' + AC.symbol_only + ' symbol-only + ' + AC.gecko_symbol + ' gecko+symbol)</span>' +
    '<span>+ <b>' + AC.pretoken_excluded + '</b> pre-token excluded (' + AC.excluded_category + ' category + ' + AC.excluded_versioned + ' versioned)</span>' +
    '<span class="dim">eligible unselected: ' + AC.early_unselected + ' — every eligible pre-token protocol is on the board</span>' +
    '<span>checksum sha256 <b>' + AC.checksum.slice(0, 16) + '…</b></span>' +
    '<span class="dim">segments tagged, not dropped: curator/allocator ' + AC.segments.curator_board + '/' + AC.board +
    ' board (' + AC.segments.curator_elig + '/' + O.n_odds + ' odds-eligible), stablecoin-core ' +
    AC.segments.stable_core_board + ' board, Chain ' + AC.segments.chain_board + ' board</span>' +
    '<span class="dim">watchlist never filtered — named exceptions: ' + AC.segments.watchlist_exceptions.map(esc).join(', ') + '</span>';
  var valRows = V.stepwise.map(function (s) {
    return '<tr><td>' + esc(s.label) + (s.note ? ' <span class="dim">(' + esc(s.note) + ')</span>' : '') +
      '</td><td class="num">×' + s.med_miss.toFixed(2) + '</td><td class="num">' +
      s.log_rmse.toFixed(3) + '</td><td class="num">' +
      (s.wf_med_miss === null || s.wf_med_miss === undefined ? '—' : '×' + s.wf_med_miss.toFixed(2)) +
      '</td><td>' + (s.kept ? '<b>KEPT</b>' : 'rejected') + '</td></tr>';
  }).join('');
  var oddsRows = O.stepwise.map(function (s) {
    return '<tr><td>' + esc(s.label) + (s.note ? ' <span class="dim">(' + esc(s.note) + ')</span>' : '') +
      '</td><td class="num">' + s.auc.toFixed(3) + '</td><td class="num">' +
      s.brier.toFixed(4) + '</td><td class="num">' +
      (s.wf_brier === null || s.wf_brier === undefined ? '—' : s.wf_brier.toFixed(4)) +
      '</td><td>' + (s.kept ? '<b>KEPT</b>' : 'rejected') + '</td></tr>';
  }).join('');
  $('validation').innerHTML =
    '<div class="box"><h3>Value — LOGO stepwise + WF, ' + V.n_fit + ' peers</h3><table><thead><tr><th>Term</th><th>LOGO miss</th><th>log-RMSE</th><th>WF miss</th><th>Gate</th></tr></thead><tbody>' +
    valRows + '</tbody></table><p class="note" style="font-size:12px">Admission: LOGO miss −0.05×, log-RMSE no worse, WF miss ≤ production WF +0.10×. ρ ' +
    sizeStep.rho.toFixed(2) + ' · MedAPE ' + (V.loo_med_ape * 100).toFixed(1) +
    '% · naive ungrouped 5-fold ×' + V.naive_cv5.med_miss.toFixed(2) + ' (smaller train folds). LOGO groups ' +
    V.logo_groups + '/' + V.n_fit + ' singleton — LOGO = LOO here, no sibling inflation to hide. The model ranks; it does not price.</p></div>' +
    '<div class="box"><h3>Odds — grouped-CV stepwise + WF, N=' + O.n_odds + '</h3><table><thead><tr><th>Term</th><th>AUC</th><th>Brier</th><th>WF Brier</th><th>Gate</th></tr></thead><tbody>' +
    oddsRows + '</tbody></table><p class="note" style="font-size:12px">Admission: AUC +0.003, Brier −0.002, ECE ≤0.030, WF Brier ≤ production +0.002, no definition leak. Placebo 200× AUC ' +
    O.placebo.auc_mean.toFixed(3) + ' · naive ungrouped AUC ' + O.naive.auc.toFixed(3) +
    ' (Δ ' + (O.naive.auc - cv.auc).toFixed(4) + ' vs grouped) · WF AUC ' + O.wf.auc.toFixed(3) +
    '/Brier ' + O.wf.brier.toFixed(3) + ' · MedAE ' + O.medae.toFixed(3) + '.</p></div>' +
    '<div class="box"><h3>Leakage audit — barred features</h3><table><tbody>' +
    '<tr><td>CoinGecko id / symbol / mcap</td><td>Barred — presence is the answer</td></tr>' +
    '<tr><td>Sibling-token / watchlist flag</td><td>Barred — reads label/list construction</td></tr>' +
    '<tr><td>Log family size (names only)</td><td>KEPT — structural; disclosure: multi-root eligible rows are all tokened by universe construction, board has none</td></tr>' +
    '<tr><td>Versioned-name fork proxy</td><td>Barred — pre-token versioned excluded, tokened kept: deterministic in eligible universe</td></tr>' +
    '<tr><td>Missing listing date</td><td>Barred — post-hoc metadata artifact (see stepwise); median-imputed</td></tr>' +
    '<tr><td>FDV / fees / change_1m / TGE / parent / fork fields</td><td>Absent from snapshot (10 fields/protocol) — proxies only, never fabricated</td></tr>' +
    '<tr><td>Staking/pool2/governance ids</td><td>Not in snapshot; never used</td></tr>' +
    '</tbody></table></div>' +
    '<div class="zone"><b>Two precision zones.</b> Top-20 rows are high-stability (median 90% rank width ' +
    A.bootstrap.top20_median_width + '); the full board is a wide tail (median ' + A.bootstrap.all_median_width +
    '; ' + A.bootstrap.wide_count + ' of 200 rows wider than 35). Read the tail as direction, not precise rank.</div>';
  $('audit-body').innerHTML =
    '<h2>Conformal range bands</h2><p class="note">Nested LOGO coverage of the size-only value model: ' +
    Math.round(V.coverage50 * 100) + '% of peers inside the stated 50% band (P25–P75 ' + V.loo_band.p25.toFixed(2) +
    '×–' + V.loo_band.p75.toFixed(2) + '×), ' + Math.round(V.coverage80 * 100) + '% inside the 80% band (P10–P90 ' +
    V.loo_band.p10.toFixed(2) + '×–' + V.loo_band.p90.toFixed(2) + '×). Production intervals multiply the point EV by these residual quantiles; the board range bar draws P25–P75 on a log scale.</p>' +
    '<h2>Odds calibration — quintiles (out-of-fold)</h2><table class="audit-table"><thead><tr><th>Quintile</th><th>Mean predicted</th><th>Empirical rate</th><th>n</th></tr></thead><tbody>' +
    O.quintiles.map(function (q) {
      return '<tr><td>Q' + q.quintile + '</td><td class="num">' + q.mean_pred.toFixed(3) + '</td><td class="num">' +
        q.empirical_rate.toFixed(3) + '</td><td class="num">' + q.n + '</td></tr>';
    }).join('') + '</tbody></table>' +
    '<h2>Farm tiers (v4.2 labels; enum unchanged)</h2><table class="audit-table"><thead><tr><th>Tier</th><th>Rows</th><th>Meaning</th></tr></thead><tbody>' +
    '<tr><td>' + verdictPill('FAST-12M') + '</td><td class="num">' + A.farm.fast12 + '</td><td>12m-odds stress net &gt; $0. Max 12m gross is ' + (A.farm.stress_max_g * 100).toFixed(2) + '% vs the 5.70% minimum break-even at a full $25k ticket — honestly empty.</td></tr>' +
    '<tr><td>' + verdictPill('CYCLE+') + '</td><td class="num">' + A.farm.cycleplus + '</td><td>1-cycle net &gt; $0 at cross-sectional peer-tokened odds after T-bill + labour. Horizon-disclosed with breakeven clocks, 12m stress and survivor-conditioned sensitivity.</td></tr>' +
    '<tr><td>' + verdictPill('WATCH') + '</td><td class="num">' + A.farm.watch + '</td><td>Gross beats the 4.5% T-bill but net does not clear 12h labour at a capped ticket.</td></tr>' +
    '<tr><td>' + verdictPill('SKIP') + '</td><td class="num">' + A.farm.skip + '</td><td>Gross ≤ 4.5% — fails the T-bill hurdle on capital alone (' + A.farm.skip_tvl + ' of them at TVL ≥ $1B, dilution alone blocks the farm).</td></tr>' +
    '</tbody></table>' +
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
  if (h.get('scope') && ['all', 'cycleplus', 'watch', 'skip', 'watchlist', 'offlist', 'early'].indexOf(h.get('scope')) >= 0) setScope(h.get('scope'));
  if (h.get('sort') && ['ev', 'yield', 'size'].indexOf(h.get('sort')) >= 0) setSort(h.get('sort'));
  if (h.get('cat')) { state.cat = h.get('cat'); $('cat').value = state.cat; }
  if (h.get('chain')) { state.chain = h.get('chain'); $('chain').value = state.chain; }
  renderRows();
  select(h.get('row') || topAction.slug, { scroll: false });
})();
