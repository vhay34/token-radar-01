// Token Radar dashboard: renders window.TOKEN_RADAR with no network and no fetch.
// Tabs: Pre-Token Radar (evidence cover + split-pane board + dossier), Live
// Comps, Model Audit. Board ranks By EV (if-launched x peer odds) by default;
// By Yield resorts by net farm yield, By Size by TVL. One farm engine
// everywhere: deploy min($25k, 0.25% of TVL), g = p*s*V/TVL, Net after the
// 4.5% T-bill + $300/yr labour. What-If is closed-form partial equilibrium
// (p fixed, V scaled by k^beta) and defaults reproduce the row exactly.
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
  function verdictPill(v) { return '<span class="vd ' + v.replace(' ', '-').replace('·', '').replace(/\s+/g, '-') + '">' + v + '</span>'; }

  // ---- closed-form economics (mirrors lib/model.ts farmEcon + What-If) ----
  var K_STOPS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4];
  function econ(row, s, k) {
    var p = clamp(row.peer_odds, 0, 1);
    var tvl = k * row.tvl_usd;
    var v = row.if_launched_usd * Math.pow(k, D.model.beta);
    var dep = Math.min(25000, 0.0025 * tvl);
    var g = p * v * s / tvl;
    var hr = dep * (g - 0.045) / 12;
    var net = dep * (g - 0.045) - 300;
    var tier = net > 0 ? 'FARM NOW' : g > 0.045 ? 'MARGINAL' : 'SKIP';
    var badge = tier === 'SKIP' && tvl >= 1e9 ? 'SKIP · TVL' : tier;
    return { tvl: tvl, v: v, ev: p * v, dep: dep, g: g, hr: hr, net: net, tier: tier, badge: badge };
  }
  window.TOKEN_RADAR_ECON = econ;

  // ---- header + KPI strip ----
  $('prov').innerHTML = 'Sealed 14 Nov 2026 · Zero special-casing' + (D.board_sha8 ? ' · SHA8 ' + esc(D.board_sha8) : '');
  $('count-radar').textContent = '(' + D.rows.length + ')';
  $('count-live').textContent = '(' + D.live.length + ')';
  var cv = O.cv[0];
  $('kpis').innerHTML =
    '<div class="kpi"><h3>Universe</h3><b>758 ≥$5M</b><span>200 Board · 144 Live · 414 Excl.</span></div>' +
    '<div class="kpi"><h3>Valuation</h3><b>MedAPE ' + (V.loo_med_ape * 100).toFixed(1) + '%</b><span>LOO · ρ ' + V.spearman_loo.toFixed(2) + ' · N=' + V.n_fit + '</span></div>' +
    '<div class="kpi"><h3>Launch Odds</h3><b>AUC ' + cv.auc.toFixed(3) + '</b><span>BSS +' + (cv.bss * 100).toFixed(1) + '% · ECE ' + cv.ece5.toFixed(3) + ' · N=' + O.n_odds + '</span></div>' +
    '<div class="kpi"><h3>Integrity</h3><b>0 Leak Hits</b><span>Grouped CV · Placebo PASS</span></div>' +
    '<div class="kpi"><h3>Farm Hurdle</h3><b>4.5% + $300/yr</b><span>s=20% · 0.25% TVL cap · 1-yr cycle</span></div>' +
    '<div class="kpi click" id="kpi-decisions" title="Show FARM NOW rows By Yield"><h3>Decisions</h3><b class="decisions"><span class="g">' + A.farm.farm_now + ' FARM</span> / ' + A.farm.marginal + ' MARG / ' + A.farm.skip + ' SKIP</b><span>sum 200 · click FARM NOW</span></div>';
  $('scope-farm').textContent = 'Farm Now ' + A.farm.farm_now;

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

  // ---- Top 3 farm actions (Net desc; never a negative-Net card) ----
  var farmTop = D.rows.filter(function (r) { return r.econ.verdict === 'FARM NOW'; })
    .sort(function (a, b) { return b.econ.netUsd - a.econ.netUsd || b.econ.yDrop - a.econ.yDrop || b.ev_usd - a.ev_usd; }).slice(0, 3);
  var actionRank = new Map(farmTop.map(function (r, i) { return [r.slug, i + 1]; }));
  var topAction = farmTop[0];
  function k1(n) { return '$' + (n / 1000).toFixed(1) + 'K'; }
  var hero = '';
  if (topAction) {
    var deploy = topAction.econ.deployUsd;
    var idle = Math.max(0, 25000 - deploy);
    hero = '<p class="hero"><strong>Single top action today:</strong> deploy <b>' + k1(deploy) + '</b> of your $25K to <b>' + esc(topAction.name) + '</b> ' +
      '(<b class="net">+' + signedUsd(topAction.econ.netUsd) + '/yr · $' + Math.round(topAction.econ.usdPerHr) + '/hr</b> net after 4.5% T-bill &amp; $300/yr labour' +
      (idle > 0 ? '; 0.25% TVL cap — idle ' + k1(idle) + ' stays in T-bills' : '') + '). <span class="inspect">Select any card to inspect.</span></p>';
  }
  $('farmnow').innerHTML = hero +
    '<div class="fn-cards">' + farmTop.map(function (r, i) {
      return '<div class="fn-card ' + (i === 0 ? 'top' : 'secondary') + '" data-slug="' + esc(r.slug) + '"><div class="l1">' +
        (i === 0 ? '<span class="topbadge">TOP ACTION</span> ' : '') +
        '<span class="act">ACTION #' + (i + 1) + ' · EV #' + r.rank + '</span> ' + esc(r.name) + '</div>' +
        '<div class="l2">' + signedUsd(r.econ.netUsd) + '/yr · $' + Math.round(r.econ.usdPerHr) + '/hr</div>' +
        '<div class="l3">Deploy ' + compact(r.econ.deployUsd) + ' · Gross ' + (r.econ.yDrop * 100).toFixed(1) + '% · Odds ' + (r.peer_odds * 100).toFixed(0) + '% · TVL ' + compact(r.tvl_usd) +
        (r.change_7d !== null && r.change_7d < -5 ? ' · <span class="out">7d ' + r.change_7d.toFixed(1) + '%</span>' : '') + '</div></div>';
    }).join('') + '</div>';
  document.querySelectorAll('#farmnow .fn-card').forEach(function (c) {
    c.addEventListener('click', function () { select(c.getAttribute('data-slug')); });
  });

  // ---- state, filters, sorts ----
  var state = { q: '', scope: 'all', cat: '', chain: '', sort: 'ev', sel: null, wi: { s: 0.2, kIdx: 3 } };
  var cats = [...new Set(D.rows.map(function (r) { return r.category; }).filter(Boolean))].sort();
  var chains = [...new Set(D.rows.flatMap(function (r) { return r.chains; }))].sort();
  cats.forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = c; $('cat').appendChild(o); });
  chains.forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = c; $('chain').appendChild(o); });

  function filtered() {
    var q = state.q.toLowerCase();
    var rows = D.rows.filter(function (r) {
      if (state.scope === 'farm' && r.econ.verdict !== 'FARM NOW') return false;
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
  var maxEv = Math.max.apply(null, D.rows.map(function (r) { return r.ev_usd; }));
  function tierPill(t) {
    if (t === 'WATCHLIST') return '<span class="wl">WATCHLIST</span>';
    if (t === 'OFF-LIST') return '<span class="ol">OFF-LIST</span>';
    return '<span class="earl">EARLY</span>';
  }
  function renderRows() {
    var rows = filtered();
    $('rows').innerHTML = rows.map(function (r) {
      var barEv = Math.max(2, Math.round(56 * r.ev_usd / maxEv));
      return '<tr data-slug="' + esc(r.slug) + '" class="' + (state.sel === r.slug ? 'sel' : '') + '">' +
        '<td class="num">#' + r.rank + (r.watchlist_rank ? '<br><span class="rr">#W' + r.watchlist_rank + '</span>' : '') + '</td>' +
         '<td><span class="pname">' + esc(r.name) + '</span><br><span class="catline">' + esc(r.category) + '</span>' + tierPill(r.tier) + '</td>' +
        '<td class="num">' + compact(r.tvl_usd) + '<br><span class="' + (r.change_7d !== null && r.change_7d < 0 ? 'neg' : 'pos') + '">' + pct(r.change_7d) + '</span></td>' +
        '<td class="num" title="' + usd(r.if_launched_usd) + '">' + compact(r.if_launched_usd) + '</td>' +
        '<td class="num">' + (r.peer_odds * 100).toFixed(1) + '%<span class="oddsbar"><i style="width:' + Math.round(r.peer_odds * 64) + 'px"></i></span><span class="m12">12m ' + (r.p_12m * 100).toFixed(1) + '%</span></td>' +
        '<td class="num"><b>' + compact(r.ev_usd) + '</b><span class="evbar" style="width:' + barEv + 'px"></span></td>' +
        '<td class="num">[' + r.rank_lo + '–' + r.rank_hi + ']<br><span class="rr">' + r.rank_tier + '</span></td>' +
        '<td>' + verdictPill(r.display_verdict) + '<br><span class="farmline">' + signedUsd(r.econ.usdPerHr) + '/hr · ' + pct2(r.econ.yDrop) + ' gr.</span></td></tr>';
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
    $('dossier').innerHTML =
      (act ? '<div class="actbanner">ACTION #' + act + ' · EV #' + row.rank + '</div>' : '') +
      '<h2>#' + row.rank + ' ' + esc(row.name) + verdictPill(row.display_verdict) + '</h2>' +
      '<p class="meta">' + esc(row.slug) + ' · ' + esc(row.category) + ' · TVL ' + compact(row.tvl_usd) + ' (7d ' + pct(row.change_7d) + ')' +
      ' · age ' + ageFmt(row.age_days) + ' · chains: ' + esc(chainTxt) +
      (row.change_7d !== null && row.change_7d < -5 ? ' · <span class="neg">outflow 7d ' + row.change_7d.toFixed(1) + '%</span>' : '') + '</p>' +
      '<h3>Probabilities &amp; economics</h3><div class="kv">' +
      '<span class="lab">Peer launch odds (p)</span><span class="v">' + (row.peer_odds * 100).toFixed(1) + '%</span>' +
      '<span class="lab">12m timing est.</span><span class="v">' + (row.p_12m * 100).toFixed(1) + '%</span>' +
      '<span class="lab">Expected value</span><span class="v">' + usd(row.ev_usd) + '</span>' +
      '<span class="lab">Deployable</span><span class="v">' + usd(e.deployUsd) + (e.deployUsd < 25000 ? ' (cap)' : '') + '</span>' +
      '<span class="lab">Net 1-cycle yield</span><span class="v">' + signedUsd(e.netUsd) + '/yr · ' + signedUsd(e.usdPerHr) + '/hr</span>' +
      '<span class="lab">Gross</span><span class="v">' + pct2(e.yDrop) + ' gr.</span></div>' +
      '<p class="peers" style="margin:2px 0 0">Gross ' + pct2(e.yDrop) + ' − 4.5% T-bill − $300 labour · $/hr vs $25 reservation wage</p>' +
      '<h3>Nearest live peers — in category: ' + liveCatN + '</h3><div class="peers">' + peerLines +
      '<p>actual/est &gt; 1× = priced above the TVL model; peers land ' + V.loo_band.p25.toFixed(2) + '×–' + V.loo_band.p75.toFixed(2) + '× of estimate (IQR).</p></div>' +
      '<h3>If-launched value — factor waterfall</h3><div class="wf">' +
      '<span>TVL power-law base</span><span class="v">' + usd(row.model.base_usd) + '</span>' +
      '<span>Category ' + esc(row.category) + '</span><span class="v">' + mult(Math.exp(row.model.delta)) + '</span>' +
      '<span>7-day momentum</span><span class="v">' + mult(row.model.m7d) + '</span>' +
      '<span>Maturity</span><span class="v">' + mult(row.model.mage) + '</span>' +
      '<span class="tot">If-launched value</span><span class="v tot">' + usd(row.if_launched_usd) + '</span></div>' +
      '<div class="whatif"><h3>What-If — drop share &amp; TVL shock (p fixed)</h3>' +
      '<div class="sliders">' +
      '<label>Airdrop share s <span class="val" id="wi-slab"></span><input type="range" id="wi-s" min="5" max="35" step="1" value="20"></label>' +
      '<label>TVL shock k <span class="val" id="wi-klab"></span><input type="range" id="wi-k" min="0" max="7" step="1" value="3"></label>' +
      '<button id="wi-reset">Reset</button></div>' +
      '<div class="wi-out" id="wi-out"></div></div>';
    state.wi = { s: 0.2, kIdx: 3 };
    function updateWi() {
      var k = K_STOPS[state.wi.kIdx];
      var m = econ(row, state.wi.s, k);
      $('wi-slab').textContent = Math.round(state.wi.s * 100) + '%';
      $('wi-klab').textContent = k.toFixed(2) + '×';
      $('wi-out').innerHTML = 'EV ' + compact(m.ev) + ' · Deploy ' + compact(m.dep) + ' · Net <b>' + signedUsd(m.net) + '/yr</b> · ' +
        signedUsd(m.hr) + '/hr · Gross ' + pct2(m.g) + ' gr. ' + verdictPill(m.badge);
    }
    $('wi-s').addEventListener('input', function () { state.wi.s = parseInt($('wi-s').value, 10) / 100; updateWi(); });
    $('wi-k').addEventListener('input', function () { state.wi.kIdx = parseInt($('wi-k').value, 10); updateWi(); });
    $('wi-reset').addEventListener('click', function () {
      state.wi = { s: 0.2, kIdx: 3 }; $('wi-s').value = 20; $('wi-k').value = 3; updateWi();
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
    renderRows();
  }
  document.querySelectorAll('#sort-pills .pill').forEach(function (b) {
    b.addEventListener('click', function () { setSort(b.getAttribute('data-sort')); });
  });
  document.querySelectorAll('#scope-pills .pill').forEach(function (b) {
    b.addEventListener('click', function () { setScope(b.getAttribute('data-scope')); });
  });
  $('kpi-decisions').addEventListener('click', function () { setScope('farm'); setSort('yield'); });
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
    '<h2>Watchlist-Complete + Off-List, ranked By EV</h2><p>All 40 watchlist names are ranked here, plus ' +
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
    '</tbody></table><p class="note" style="font-size:12px">Spearman ρ (LOO) ' + V.spearman_loo.toFixed(2) + '. The model ranks; it does not price.</p></div>' +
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
    '<tr><td>' + verdictPill('FARM NOW') + '</td><td class="num">' + A.farm.farm_now + '</td><td>Net &gt; $0 after the 4.5% T-bill and $300/yr labour (implied wage above $25/hr).</td></tr>' +
    '<tr><td>' + verdictPill('MARGINAL') + '</td><td class="num">' + A.farm.marginal + '</td><td>Gross beats the T-bill (g &gt; 4.5%) but net ≤ $0 — labour eats the excess.</td></tr>' +
    '<tr><td>' + verdictPill('SKIP') + '</td><td class="num">' + (A.farm.skip - A.farm.skip_tvl) + '</td><td>Gross ≤ 4.5% — fails the T-bill hurdle on capital alone. Watch, don’t farm.</td></tr>' +
    '<tr><td>' + verdictPill('SKIP · TVL') + '</td><td class="num">' + A.farm.skip_tvl + '</td><td>Display variant of SKIP at TVL ≥ $1B: dilution alone blocks the farm. Counts as SKIP (' + A.farm.skip + ' total).</td></tr>';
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
  if (h.get('scope') && ['all', 'farm', 'watchlist', 'offlist', 'early'].indexOf(h.get('scope')) >= 0) setScope(h.get('scope'));
  if (h.get('sort') && ['ev', 'yield', 'size'].indexOf(h.get('sort')) >= 0) setSort(h.get('sort'));
  if (h.get('cat')) { state.cat = h.get('cat'); $('cat').value = state.cat; }
  if (h.get('chain')) { state.chain = h.get('chain'); $('chain').value = state.chain; }
  renderRows();
  select(h.get('row') || farmTop[0].slug, { scroll: false });
})();
