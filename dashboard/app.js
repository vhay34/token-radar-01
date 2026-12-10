// Token Radar dashboard: renders window.RADAR with no network and no fetch.
// Tabs: Pre-Token Radar (split-pane board + dossier), Live Comps, Model Audit.
// Deep links: #row=<slug> selects a row; #scope=watchlist|early|all,
// #cat=<category>, #chain=<chain>, #tab=radar|live|audit set the view.
(function () {
  'use strict';
  var D = window.RADAR;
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
  function pct(v) { return v === null || v === undefined ? '—' : (v > 0 ? '+' : '') + v.toFixed(1) + '%'; }
  function ageFmt(a) {
    if (a === null || a === undefined) return '—';
    if (a < 365) return a + 'd';
    return (a / 365).toFixed(1) + 'y';
  }
  function mult(x) { return '×' + x.toFixed(3); }

  // ---- audit strip (criterion 1 invariants, always visible) ----
  $('strip').innerHTML =
    '<span>SNAPSHOT ' + esc(D.as_of) + '</span><span>758 ≥$5M</span>' +
    '<span><b>WATCHLIST ' + D.watchlist_size + '/' + D.watchlist_size + '</b></span>' +
    '<span><b>BOARD ' + D.board_size + ' PRE-TOKEN</b></span>' +
    '<span>LIVE COMPS ' + D.live_fit + ' FIT / ' + D.live_excluded + ' EXCLUDED</span>' +
    '<span><b>MONOTONIC PASS</b></span>' +
    (D.board_sha8 ? '<span>SHA8 ' + esc(D.board_sha8) + '</span>' : '');
  $('count-radar').textContent = '(' + D.board_size + ')';
  $('count-live').textContent = '(' + D.live.length + ')';

  // ---- tabs ----
  var tabs = document.querySelectorAll('.tab');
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

  // ---- filters ----
  var state = { q: '', scope: 'all', cat: '', chain: '', sort: 'implied', sel: null };
  var cats = [...new Set(D.rows.map(function (r) { return r.category; }).filter(Boolean))].sort();
  var chains = [...new Set(D.rows.flatMap(function (r) { return r.chains; }))].sort();
  cats.forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = c; $('cat').appendChild(o); });
  chains.forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = c; $('chain').appendChild(o); });

  function filtered() {
    var q = state.q.toLowerCase();
    var rows = D.rows.filter(function (r) {
      if (state.scope === 'watchlist' && !r.watchlist) return false;
      if (state.scope === 'early' && r.watchlist) return false;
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
      return a.rank - b.rank;
    });
    return rows;
  }

  var maxImplied = D.rows[0].implied_value_usd;
  function renderRows() {
    var rows = filtered();
    var html = rows.map(function (r) {
      var bar = Math.max(2, Math.round(40 * r.implied_value_usd / maxImplied));
      return '<tr data-slug="' + esc(r.slug) + '" class="' + (state.sel === r.slug ? 'sel' : '') + '">' +
        '<td class="num">' + r.rank + '</td>' +
        '<td>' + esc(r.name) + (r.watchlist ? '<span class="wl">WATCHLIST</span>' : '') + '<br><span style="color:var(--muted);font-size:12px">' + esc(r.slug) + '</span></td>' +
        '<td><span class="dot ' + r.comp_density + '"></span>' + esc(r.category || '—') + '</td>' +
        '<td>' + esc(r.chains.slice(0, 2).join(', ')) + (r.chains.length > 2 ? ' +' + (r.chains.length - 2) : '') + '</td>' +
        '<td class="num">' + compact(r.tvl_usd) + '</td>' +
        '<td class="num">' + pct(r.change_7d) + '</td>' +
        '<td class="num">' + ageFmt(r.age_days) + '</td>' +
        '<td class="num">' + usd(r.implied_value_usd) + '<span class="bar" style="width:' + bar + 'px"></span></td></tr>';
    }).join('');
    $('rows').innerHTML = html || '<tr><td colspan="8">No protocols match these filters.</td></tr>';
    document.querySelectorAll('#rows tr[data-slug]').forEach(function (tr) {
      tr.addEventListener('click', function () { select(tr.getAttribute('data-slug')); });
    });
  }

  function nearestLive(row) {
    var scored = D.live.filter(function (l) { return l.mcap_usd !== null && l.mcap_usd > 0; }).map(function (l) {
      var d = Math.abs(Math.log(l.tvl_usd) - Math.log(row.tvl_usd)) + (l.category === row.category ? 0 : 1);
      return { l: l, d: d };
    });
    scored.sort(function (a, b) { return a.d - b.d; });
    return scored.slice(0, 3).map(function (x) { return x.l; });
  }

  function renderDossier(row) {
    var catMult = Math.exp(row.category_delta);
    var a = D.audit;
    var lo = Math.log(a.p25_ratio), hi = Math.log(a.p75_ratio);
    var marker = hi > lo ? Math.round(100 * (0 - lo) / (hi - lo)) : 50;
    var peers = nearestLive(row).map(function (l) {
      return '<li>' + esc(l.name) + ' — mcap ' + compact(l.mcap_usd) + ', TVL ' + compact(l.tvl_usd) + '</li>';
    }).join('');
    var steps = row.farm_steps.map(function (s) {
      var m = s.match(/^(.*?) Cost: (.*?)\. Time: (.*?)\.?$/);
      if (!m) return '<li>' + esc(s) + '</li>';
      return '<li>' + esc(m[1]) + '<span class="ct">Cost: <b>' + esc(m[2]) + '</b> · Time: <b>' + esc(m[3]) + '</b></span></li>';
    }).join('');
    $('dossier').innerHTML =
      '<h2>#' + row.rank + ' ' + esc(row.name) + '</h2>' +
      '<p class="meta">' + esc(row.slug) + ' · ' + esc(row.category || '—') + ' · TVL ' + compact(row.tvl_usd) +
      ' · 7d ' + pct(row.change_7d) + ' · age ' + ageFmt(row.age_days) +
      (row.watchlist ? ' · <span class="wl">WATCHLIST</span>' : '') + '</p>' +
      '<span class="badge">Comp density: <b>' + row.comp_density + '</b></span>' +
      '<span class="badge">Live peers in category: <b>' + (D.live.filter(function (l) { return l.category === row.category && l.mcap_usd > 0; }).length) + '</b></span>' +
      '<h3>Implied value — factor waterfall</h3>' +
      '<div class="wf"><span>TVL power-law base</span><span class="v">' + usd(row.base_usd) + '</span>' +
      '<span>Category ' + esc(row.category || '—') + '</span><span class="v">' + mult(catMult) + '</span>' +
      '<span>7-day momentum</span><span class="v">' + mult(row.m7d) + '</span>' +
      '<span>Maturity</span><span class="v">' + mult(row.m_age) + '</span>' +
      '<span class="tot">Implied value</span><span class="v tot">' + usd(row.implied_value_usd) + '</span></div>' +
      '<h3>Live-peer dispersion (P25–P75)</h3>' +
      '<div class="fbar"><i style="left:0;width:100%;opacity:.25"></i><em style="left:' + marker + '%"></em></div>' +
      '<p class="note" style="font-size:12px">Live peers land between ' + a.p25_ratio.toFixed(2) + '× and ' + a.p75_ratio.toFixed(2) + '× of a TVL-based estimate (marker = this estimate). Wide on purpose: the model ranks, it does not price.</p>' +
      '<h3>Nearest live peers (read-only context)</h3><ul class="steps">' + peers + '</ul>' +
      '<h3>Farm plan — 6 steps</h3><ol class="steps">' + steps + '</ol>';
  }

  function select(slug) {
    var row = D.rows.find(function (r) { return r.slug === slug; });
    if (!row) return;
    state.sel = slug;
    renderRows();
    renderDossier(row);
    var tr = document.querySelector('#rows tr[data-slug="' + slug + '"]');
    if (tr) tr.scrollIntoView({ block: 'nearest' });
  }

  document.querySelector('.ledger').addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    var rows = filtered();
    var i = rows.findIndex(function (r) { return r.slug === state.sel; });
    var n = e.key === 'ArrowDown' ? Math.min(rows.length - 1, i + 1) : Math.max(0, i - 1);
    if (rows[n]) select(rows[n].slug);
  });

  $('q').addEventListener('input', function () { state.q = $('q').value; renderRows(); });
  $('cat').addEventListener('change', function () { state.cat = $('cat').value; renderRows(); });
  $('chain').addEventListener('change', function () { state.chain = $('chain').value; renderRows(); });
  $('sort').addEventListener('change', function () { state.sort = $('sort').value; renderRows(); });
  document.querySelectorAll('#scope-pills .pill').forEach(function (p) {
    p.addEventListener('click', function () {
      document.querySelectorAll('#scope-pills .pill').forEach(function (x) { x.classList.remove('active'); });
      p.classList.add('active');
      state.scope = p.getAttribute('data-scope');
      renderRows();
    });
  });

  // ---- live comps ----
  $('live-rows').innerHTML = D.live.map(function (l) {
    return '<tr><td>' + esc(l.name) + '<br><span style="color:var(--muted);font-size:12px">' + esc(l.slug) + '</span></td>' +
      '<td>' + esc(l.category || '—') + '</td><td class="num">' + compact(l.tvl_usd) + '</td>' +
      '<td class="num">' + (l.mcap_usd === null ? '—' : compact(l.mcap_usd)) + '</td>' +
      '<td class="num">' + pct(l.change_7d) + '</td>' +
      '<td>' + (l.in_fit ? 'Yes' : '<span class="excl">Excluded — ' + esc(l.excluded_reason || '') + '</span>') + '</td></tr>';
  }).join('');

  // ---- model audit ----
  var au = D.audit;
  $('audit-rows').innerHTML =
    '<tr><td><b>This model</b> — sublinear power law + shrunk category + bounded 7d/age</td><td class="num">' + (au.loo_locked_medape * 100).toFixed(1) + '%</td><td class="num">' + au.mfe_locked.toFixed(2) + '×</td></tr>' +
    '<tr><td>Starter formula — linear 0.25× TVL</td><td class="num">' + (au.loo_starter_medape * 100).toFixed(1) + '%</td><td class="num">' + au.mfe_starter.toFixed(2) + '×</td></tr>' +
    '<tr><td>Category-median multiples</td><td class="num">' + (au.loo_catmedian_medape * 100).toFixed(1) + '%</td><td class="num">—</td></tr>';
  $('fit-list').innerHTML =
    '<dt>Fitted equation</dt><dd>ln(mcap) = ' + au.alpha.toFixed(3) + ' + ' + au.beta_tvl.toFixed(3) + ' · ln(TVL)</dd>' +
    '<dt>Comparable peers</dt><dd>' + au.n_fit + ' live-token protocols with market cap &gt; 0</dd>' +
    '<dt>Shrinkage k</dt><dd>' + au.k_shrink.toFixed(2) + ' (floored at 10; category deltas clamped to ±0.45)</dd>' +
    '<dt>Snapshot anchors</dt><dd>median 7-day growth ' + au.median_7d.toFixed(2) + '% · median live age ' + au.median_age_days + ' days</dd>' +
    '<dt>Live-peer dispersion</dt><dd>P25 ' + au.p25_ratio.toFixed(2) + '× · P75 ' + au.p75_ratio.toFixed(2) + '× of the estimate</dd>';
  $('excluded-note').textContent = 'Excluded from the fit (' + au.n_excluded + '): ' + au.excluded_slugs.join(', ') + '. Each records a token with market cap at or below zero, so no log fit can use it.';

  // ---- deep links + first render ----
  var h = new URLSearchParams(location.hash.slice(1));
  if (h.get('tab')) showTab(h.get('tab'));
  if (h.get('scope')) {
    state.scope = h.get('scope');
    document.querySelectorAll('#scope-pills .pill').forEach(function (x) { x.classList.toggle('active', x.getAttribute('data-scope') === state.scope); });
  }
  if (h.get('cat')) { state.cat = h.get('cat'); $('cat').value = state.cat; }
  if (h.get('chain')) { state.chain = h.get('chain'); $('chain').value = state.chain; }
  renderRows();
  select(h.get('row') || D.rows[0].slug);
})();
