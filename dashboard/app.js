// Token Radar radar-3 dashboard. Reads window.RADAR (written beside dashboard/ by main.ts)
// and renders the ranked board, a filterable table, a per-protocol detail panel with the
// model's own inputs, its priced comparables and its farm plan, plus the calibration the
// model was fitted on. No network: every byte it shows is in data.js.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var state = { q: '', category: 'all', chain: 'all', tab: 'pre-token', sort: 'implied', dir: -1, selected: null, quick: 'all' };

  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return '$' + Math.round(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  function fmtMult(n) { return 'x' + n.toFixed(2); }
  // The model in one function: the page recomputes a row from the snapshot figures and checks
  // the number board.json carries, so the page's code and the board's data are visibly the same
  // arithmetic. implied = tvl x fitted_multiple x growth x maturity x breadth x discount.
  function impliedOf(row) {
    var g = Math.min(DATA.model.growth_cap, Math.max(DATA.model.growth_floor, row.change_7d === null ? 0 : row.change_7d));
    var growthMult = 1 + (g / 100) * DATA.model.growth_weight;
    var age = row.age_days === null ? DATA.model.unknown_age_days : row.age_days;
    var maturity = DATA.model.maturity_floor + (Math.min(Math.max(age, 0), DATA.model.maturity_days) / DATA.model.maturity_days) * DATA.model.maturity_range;
    return Math.max(1, Math.round(row.tvl_usd * row.fitted_multiple * growthMult * maturity * row.breadth_multiplier * row.category_discount));
  }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k === 'html') node.innerHTML = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  function readHash() {
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    var params = new URLSearchParams(hash);
    if (params.get('q')) state.q = params.get('q');
    if (params.get('p')) state.selected = params.get('p');
    if (params.get('category')) state.category = params.get('category');
    if (params.get('chain')) state.chain = params.get('chain');
    if (params.get('tab')) state.tab = params.get('tab');
    if (params.get('sort')) state.sort = params.get('sort');
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.chain !== 'all') params.set('chain', state.chain);
    if (state.tab !== 'pre-token') params.set('tab', state.tab);
    if (state.selected) params.set('p', state.selected);
    var next = params.toString();
    if (next) window.history.replaceState(null, '', '#' + next);
    else window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }

  function baseRows() {
    var list = DATA.rows;
    if (state.tab === 'watchlist') list = list.filter(function (r) { return r.watchlist; });
    return list;
  }
  function rows() {
    var q = state.q.trim().toLowerCase();
    return baseRows().filter(function (r) {
      if (state.category !== 'all' && r.category !== state.category) return false;
      if (state.chain !== 'all' && (r.chains || []).indexOf(state.chain) < 0) return false;
      if (state.quick === 'high' && r.readiness_band !== 'High') return false;
      if (state.quick === 'growing' && !(r.change_7d !== null && r.change_7d > 10)) return false;
      if (state.quick === 'top10' && r.rank > 10) return false;
      if (!q) return true;
      var hay = [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }
  function sortedRows(list) {
    return list.slice().sort(function (a, b) {
      var av, bv;
      if (state.sort === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (state.sort === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (state.sort === 'growth') { av = a.change_7d === null ? -Infinity : a.change_7d; bv = b.change_7d === null ? -Infinity : b.change_7d; }
      else if (state.sort === 'age') { av = a.age_days === null ? Infinity : a.age_days; bv = b.age_days === null ? Infinity : b.age_days; }
      else if (state.sort === 'readiness') { av = a.readiness; bv = b.readiness; }
      else { av = a.implied_value_usd; bv = b.implied_value_usd; }
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
  }

  function readinessBadge(r) {
    var cls = r.readiness_band === 'High' ? 'high' : r.readiness_band === 'Medium' ? 'medium' : 'watch';
    return el('span', { class: 'badge ' + cls, text: r.readiness_band + ' ' + r.readiness });
  }

  function header() {
    var h = DATA.calibration.holdout;
    return el('header', { class: 'top' },
      el('div', { class: 'brand' }, el('span', { class: 'mark' }), el('span', { class: 'brand-name', text: 'Token Radar' })),
      el('div', { class: 'top-meta' },
        el('span', null, 'Snapshot ', el('b', { text: DATA.as_of })),
        el('span', null, 'DefiLlama protocol index'),
        el('span', null, 'Model ', el('b', { text: DATA.model_version })),
        el('span', null, 'Priced peers fitted ', el('b', { text: String(h.peers) }))
      )
    );
  }

  function lede() {
    var h = DATA.calibration.holdout;
    return el('section', { class: 'lede' },
      el('div', null,
        el('h1', { text: DATA.watchlist_size + ' watchlist protocols, ranked by implied value' }),
        el('p', null,
          'The watchlist is the floor: every protocol with at least ', el('b', { text: fmtUsd(DATA.floor_usd) }),
          ' of TVL and no token on record. The early radar adds ', el('b', { text: String(DATA.early_size) }),
          ' pre-token protocols below that floor, picked by implied value, not TVL alone. Implied value is fitted from ',
          el('b', { text: String(h.peers) + ' priced peers' }), ' in the same snapshot — it is a model, not a promise, and every row carries its range.'
        )
      ),
      el('div', { class: 'kpis' },
        el('div', { class: 'kpi' }, el('span', { text: 'Watchlist covered' }), el('b', { text: DATA.watchlist_size + ' / ' + DATA.watchlist_size })),
        el('div', { class: 'kpi' }, el('span', { text: 'Pre-token rows scored' }), el('b', { text: String(DATA.board_size) })),
        el('div', { class: 'kpi' }, el('span', { text: 'Global median multiple' }), el('b', { text: fmtMult(DATA.calibration.global_median) })),
        el('div', { class: 'kpi' }, el('span', { text: 'Priced peers fitted' }), el('b', { text: String(h.peers) + ' protocols' })),
      )
    );
  }

  function controls() {
    var categories = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var chainCounts = {};
    DATA.rows.forEach(function (r) { (r.chains || []).forEach(function (c) { chainCounts[c] = (chainCounts[c] || 0) + 1; }); });
    var chains = Object.keys(chainCounts).sort(function (a, b) { return chainCounts[b] - chainCounts[a]; }).slice(0, 12);
    var search = el('input', { type: 'search', id: 'q', placeholder: 'Search name, category or chain', value: state.q, 'aria-label': 'Search the board' });
    search.addEventListener('input', function () { state.q = search.value; writeHash(); render(); });
    var catSel = el('select', { id: 'category', 'aria-label': 'Filter by category' },
      el('option', { value: 'all', text: 'All categories' }),
      categories.map(function (c) { return el('option', { value: c, text: c + ' (' + DATA.rows.filter(function (r) { return (r.category || 'Other') === c; }).length + ')', selected: c === state.category ? 'selected' : null }); })
    );
    catSel.addEventListener('change', function () { state.category = catSel.value; writeHash(); render(); });
    var chainSel = el('select', { id: 'chain', 'aria-label': 'Filter by chain' },
      el('option', { value: 'all', text: 'All chains' }),
      chains.map(function (c) { return el('option', { value: c, text: c + ' (' + chainCounts[c] + ')', selected: c === state.chain ? 'selected' : null }); })
    );
    chainSel.addEventListener('change', function () { state.chain = chainSel.value; writeHash(); render(); });
    function tabBtn(tab, label) {
      return el('button', { type: 'button', 'aria-pressed': state.tab === tab ? 'true' : 'false', text: label, onclick: function () { state.tab = tab; state.quick = 'all'; render(); } });
    }
    return el('div', { class: 'controls' },
      el('div', { class: 'field' }, el('label', { for: 'q', text: 'Search' }), search),
      el('div', { class: 'field' }, el('label', { for: 'category', text: 'Category' }), catSel),
      el('div', { class: 'field' }, el('label', { for: 'chain', text: 'Chain' }), chainSel),
      el('div', { class: 'field' }, el('span', { class: 'lab', text: 'Token status' }),
        el('div', { class: 'tabs' }, tabBtn('pre-token', 'Pre-token'), tabBtn('watchlist', 'Watchlist'), tabBtn('live', 'Live token'))),
      el('span', { class: 'count', text: state.tab === 'live' ? DATA.live.length + ' live-token protocols' : rows().length + ' of ' + baseRows().length + ' rows shown' })
    );
  }

  function chipRow() {
    if (state.tab === 'live') return null;
    function chip(key, label) {
      return el('button', { type: 'button', class: 'chip', 'aria-pressed': state.quick === key ? 'true' : 'false', text: label, onclick: function () { state.quick = state.quick === key ? 'all' : key; render(); } });
    }
    return el('div', { class: 'chiprow' },
      chip('top10', 'Top 10 by implied value'),
      chip('high', 'High readiness only'),
      chip('growing', 'Growing over 10% in 7d')
    );
  }

  function sortHeader(key, label) {
    return el('th', { scope: 'col' },
      el('button', { type: 'button', onclick: function () { if (state.sort === key) state.dir = -state.dir; else { state.sort = key; state.dir = -1; } render(); } },
        label,
        state.sort === key ? el('span', { 'aria-hidden': 'true', text: state.dir < 0 ? ' v' : ' ^' }) : null
      )
    );
  }

  function boardTable() {
    var list = sortedRows(rows());
    if (list.length === 0) {
      return el('div', { class: 'panel' }, el('div', { class: 'empty' },
        el('h2', { text: 'No protocol matches that filter' }),
        el('p', { text: 'Clear the search or pick another category to see the board again.' }),
        el('button', { class: 'button primary', type: 'button', text: 'Clear filters', onclick: function () { state.q = ''; state.category = 'all'; state.chain = 'all'; state.quick = 'all'; writeHash(); render(); } })
      ));
    }
    var max = Math.max.apply(null, list.map(function (r) { return r.implied_value_usd; })) || 1;
    var tbody = el('tbody');
    list.forEach(function (r) {
      var growth = r.change_7d === null ? 'n/a' : fmtPct(r.change_7d);
      var growthClass = r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg';
      var tr = el('tr', {
        class: r.watchlist ? 'watch' : '',
        'data-selected': state.selected === r.slug ? 'true' : 'false',
        tabindex: '0',
        onclick: function () { openDetail(r.slug); },
        onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(r.slug); } }
      },
        el('td', { class: 'num', text: String(r.rank) }),
        el('td', null, el('div', { class: 'name' },
          el('b', { text: r.name }),
          el('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'an unnamed chain') + (r.watchlist ? '  ·  watchlist' : '') })
        )),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + growthClass, text: growth }),
        el('td', { class: 'num', text: fmtAge(r.age_days) }),
        el('td', null, el('div', { class: 'implied' },
          el('div', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.max(3, Math.round((r.implied_value_usd / max) * 100)) + '%' })),
          el('div', null,
            el('span', { class: 'num', text: fmtUsd(r.implied_value_usd) }),
            el('div', { class: 'range', text: fmtUsd(r.implied_low_usd) + ' – ' + fmtUsd(r.implied_high_usd) })
          )
        )),
        el('td', null, readinessBadge(r)),
        el('td', null, el('span', { class: 'sub', text: 'no token' }))
      );
      tbody.appendChild(tr);
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: 'Pre-token protocols, strongest implied value first. The green edge marks the watchlist. Select a row for its model, comparables and farm plan.' }),
          el('thead', null, el('tr', null,
            sortHeader('implied', 'Rank'),
            sortHeader('name', 'Protocol'),
            sortHeader('tvl', 'TVL'),
            sortHeader('growth', '7d'),
            sortHeader('age', 'Age'),
            sortHeader('implied', 'Implied value'),
            sortHeader('readiness', 'Readiness'),
            el('th', { scope: 'col', text: 'Token' })
          )),
          tbody
        )
      )
    );
  }

  function liveTable() {
    var tbody = el('tbody');
    DATA.live.forEach(function (r) {
      tbody.appendChild(el('tr', null,
        el('td', null, el('span', { class: 'badge live', text: 'live' })),
        el('td', null, el('div', { class: 'name' }, el('b', { text: r.name }), el('span', { class: 'sub', text: (r.category || 'Other') + ' on ' + (r.chains && r.chains.length ? r.chains.slice(0, 2).join(', ') : 'an unnamed chain') }))),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + (r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg'), text: fmtPct(r.change_7d) }),
        el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
        el('td', { class: 'num', text: r.multiple === null ? 'n/a' : fmtMult(r.multiple) }),
        el('td', null, el('span', { class: 'sub', text: 'already trades' }))
      ));
    });
    return el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { class: 'sub', text: 'Token live: these protocols already trade, so their market cap is a fact and their multiple is the comparables set the model is fitted on. They are set aside from the pre-token ranking.' }),
          el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Status' }), el('th', { scope: 'col', text: 'Protocol' }), el('th', { scope: 'col', text: 'TVL' }), el('th', { scope: 'col', text: '7d' }), el('th', { scope: 'col', text: 'Market cap' }), el('th', { scope: 'col', text: 'Mcap / TVL' }), el('th', { scope: 'col', text: 'Token' }))),
          tbody
        )
      )
    );
  }

  function modelPanel() {
    var m = DATA.model;
    var h = DATA.calibration.holdout;
    var cats = DATA.calibration.categories.filter(function (c) { return c.peers >= 3; }).slice(0, 8);
    var tbody = el('tbody');
    cats.forEach(function (c) {
      tbody.appendChild(el('tr', null,
        el('td', { text: c.category }),
        el('td', { class: 'num', text: String(c.peers) }),
        el('td', { class: 'num', text: fmtMult(c.median) }),
        el('td', { class: 'num', text: fmtMult(c.fitted) })
      ));
    });
    return el('section', { class: 'panel model' },
      el('h2', { text: 'How implied value is computed' }),
      el('p', { class: 'sub', text: 'One function scores every protocol. Its multiple is fitted from the priced peers in this same snapshot — never a flat rate, never a hand-picked name.' }),
      el('div', { class: 'formula' },
        el('b', { text: 'implied' }), ' = round( tvl_usd x ', el('b', { text: 'fitted multiple' }),
        ' x (1 + clamp(change_7d, ', String(m.growth_floor), ', ', String(m.growth_cap), ') / 100 x ', String(m.growth_weight),
        ') x (', String(m.maturity_floor), ' + min(age_days, ', String(m.maturity_days), ') / ', String(m.maturity_days), ' x ', String(m.maturity_range),
        ') x breadth x category discount )'
      ),
      el('div', { class: 'formula' },
        el('b', { text: 'fitted multiple' }), ' = shrink(category median mcap/TVL, anchor-group median, global median; prior ', String(m.shrink_prior),
        ') x exp(', String(DATA.calibration.slope), ' x (ln tvl_usd − ln ', fmtUsd(DATA.calibration.size_ref_tvl_usd),
        ')), clamped ', String(m.multiple_floor), '–', String(m.multiple_cap),
        '. A category with fewer than ', String(m.min_category_peers),
        ' priced peers pools from its group\u2019s anchor category (Risk Curators from Yield, Prediction Market from Dexs) instead of the flat global median.'
      ),
      el('div', { class: 'calib' },
        el('div', { class: 'kpi' }, el('span', { text: 'Priced peers fitted on' }), el('b', { text: String(h.peers) + ' protocols' })),
        el('div', { class: 'kpi' }, el('span', { text: 'Hold-out median error' }), el('b', { text: 'x' + Math.exp(h.median_abs_log_error).toFixed(2) + ' (log ' + h.median_abs_log_error + ')' })),
        el('div', { class: 'kpi' }, el('span', { text: 'Hold-out within 2x / 3x' }), el('b', { text: h.within_2x_pct + '% / ' + h.within_3x_pct + '%' })),
        el('div', { class: 'kpi' }, el('span', { text: 'Global median multiple' }), el('b', { text: fmtMult(DATA.calibration.global_median) }))
      ),
      el('div', { class: 'table-wrap' },
        el('table', { class: 'mini' },
          el('caption', { class: 'sub', text: 'Fitted multiples by category at the reference TVL of ' + fmtUsd(DATA.calibration.size_ref_tvl_usd) + ' (categories with 3+ priced peers). The fitted multiple shrinks the category median toward the global median with a prior of 3 peers, then clamps to 0.03–0.80; a category with fewer than 3 priced peers pools from its group\u2019s anchor category instead, and every row\u2019s own fitted multiple tilts with its size — see the row detail.' }),
          el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Category' }), el('th', { scope: 'col', text: 'Peers' }), el('th', { scope: 'col', text: 'Median mcap/TVL' }), el('th', { scope: 'col', text: 'Fitted multiple' }))),
          tbody
        )
      ),
      el('p', { class: 'note' },
        el('b', { text: 'Read it honestly. ' }),
        'Multiples are wildly dispersed — the 5-fold hold-out puts only ', String(h.within_2x_pct), '% of priced peers within 2x of their own market cap, which is why every row shows a range of implied/5 to implied x 5: the hold-out median error is about a factor of ', Math.exp(h.median_abs_log_error).toFixed(1), ', so the range is set wider than the error. ',
        '“No token” means the snapshot records no token, never that the protocol has none. Readiness (size 50%, 7-day growth 25%, age 25%) ranks which launch is worth farming first; it does not predict whether or when a token issues. ',
        'Bridge and liquid-staking categories carry a 0.5 discount because they are products of tokens that already trade.'
      )
    );
  }

  var scrim = el('button', { class: 'scrim', type: 'button', 'aria-label': 'Close details', hidden: 'hidden', onclick: function () { closeDetail(); } });
  var dialog = el('aside', { class: 'detail', id: 'detail', 'aria-labelledby': 'detail-title', hidden: 'hidden' });
  document.body.appendChild(scrim);
  document.body.appendChild(dialog);

  function closeDetail() {
    state.selected = null;
    dialog.setAttribute('hidden', '');
    scrim.setAttribute('hidden', '');
    writeHash();
    render();
  }

  function openDetail(slug) {
    var row = DATA.rows.filter(function (r) { return r.slug === slug; })[0];
    if (!row) return;
    state.selected = slug;
    writeHash();
    dialog.textContent = '';
    var recomputed = impliedOf(row);
    dialog.appendChild(el('div', { class: 'detail-head' },
      el('div', null,
        el('span', { class: 'brand-name', text: 'Rank ' + row.rank + ' of ' + DATA.board_size + (row.watchlist ? '  ·  watchlist' : '  ·  early radar') }),
        el('h2', { id: 'detail-title', text: row.name }),
        el('p', { class: 'sub', text: (row.category || 'Other') + ' on ' + (row.chains && row.chains.length ? row.chains.join(', ') : 'an unnamed chain') + '  ·  listed ' + (row.listed_at || 'unknown') })
      ),
      el('button', { class: 'close', type: 'button', 'aria-label': 'Close details', text: 'Close', onclick: function () { closeDetail(); } })
    ));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Implied value' }),
      el('div', { class: 'equation' },
        el('div', null, el('span', { text: 'TVL' }), el('b', { class: 'num', text: fmtUsd(row.tvl_usd) })),
        el('div', null, el('span', { text: 'Seven-day growth' }), el('b', { class: 'num', text: fmtPct(row.change_7d) })),
        el('div', null, el('span', { text: 'Age with no token' }), el('b', { class: 'num', text: fmtAge(row.age_days) })),
        el('div', null, el('span', { text: row.category_peers >= 3 ? 'Fitted multiple (' + row.category_peers + ' priced peers)' : row.peers_pooled ? 'Fitted multiple (pooled from ' + row.peers_pool + ' — ' + row.category_peers + ' priced peer' + (row.category_peers === 1 ? '' : 's') + ' in category)' : 'Fitted multiple (global median — ' + row.category_peers + ' priced peer' + (row.category_peers === 1 ? '' : 's') + ' in category)' }), el('b', { class: 'num', text: fmtMult(row.fitted_multiple) })),
        el('div', null, el('span', { text: 'Growth multiplier' }), el('b', { class: 'num', text: String(row.growth_multiplier) })),
        el('div', null, el('span', { text: 'Maturity multiplier' }), el('b', { class: 'num', text: String(row.maturity_multiplier) })),
        el('div', null, el('span', { text: 'Breadth x discount' }), el('b', { class: 'num', text: row.breadth_multiplier + ' x ' + row.category_discount })),
        el('div', null, el('span', { text: 'Implied value' }), el('b', { class: 'num big', text: fmtUsd(row.implied_value_usd) })),
        el('div', null, el('span', { text: 'Implied range (hold-out spread)' }), el('b', { class: 'num', text: fmtUsd(row.implied_low_usd) + ' – ' + fmtUsd(row.implied_high_usd) })),
        el('div', null, el('span', { text: 'Launch readiness' }), readinessBadge(row))
      ),
      el('p', { class: 'sub', text: 'Model ' + DATA.model_version + ': the page recomputes this row as ' + fmtUsd(recomputed) + (recomputed === row.implied_value_usd ? ', the same number board.json carries.' : ', which differs from the board: the data would be stale.') + ' An estimate, not a price.' })
    ));
    var peerBody = el('tbody');
    row.peers.forEach(function (p) {
      peerBody.appendChild(el('tr', null, el('td', { text: p.name }), el('td', { class: 'num', text: fmtMult(p.multiple) })));
    });
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: row.peers_global ? 'Priced comparables — nearest the global median' : row.peers_pooled ? 'Priced comparables — pooled from ' + row.peers_pool : 'Priced comparables — same category' }),
      el('div', { class: 'table-wrap' },
        el('table', { class: 'mini peers' },
          el('thead', null, el('tr', null, el('th', { scope: 'col', text: 'Protocol' }), el('th', { scope: 'col', text: 'Mcap / TVL' }))),
          peerBody
        )
      ),
      el('p', { class: 'sub', text: row.peers_global
        ? 'Too few priced peers in this category to fit on, so the fitted multiple is the global median of ' + fmtMult(DATA.calibration.global_median) + '; these are the priced peers whose multiples sit closest to that median.'
        : row.peers_pooled
          ? 'Too few priced peers in this category to fit on, so the fitted multiple is pooled from ' + row.peers_pool + ', the best-covered sibling category, blended with this category\u2019s own peers and shrunk toward the global median. These are the priced peers in that group whose multiples sit closest to the fitted multiple.'
          : 'The fitted multiple is the category median of these peers, shrunk toward the global median of ' + fmtMult(DATA.calibration.global_median) + '.' })
    ));
    dialog.appendChild(el('section', { class: 'detail-section' },
      el('h3', { text: 'Farm plan — 6 steps, costed' }),
      el('ol', { class: 'steps' }, row.farm_steps.map(function (s) {
        var at = s.indexOf(' Cost: ');
        var action = at >= 0 ? s.slice(0, at) : s;
        var tail = at >= 0 ? s.slice(at + 1) : '';
        return el('li', null, el('b', { text: action }), el('span', { class: 'cost', text: tail }));
      }))
    ));
    dialog.removeAttribute('hidden');
    scrim.removeAttribute('hidden');
    dialog.scrollTop = 0;
  }

  function render() {
    app.textContent = '';
    var shell = el('div', { class: 'shell' });
    shell.appendChild(header());
    shell.appendChild(lede());
    shell.appendChild(controls());
    var chips = chipRow();
    if (chips) shell.appendChild(chips);
    shell.appendChild(state.tab === 'live' ? liveTable() : boardTable());
    if (state.tab !== 'live') shell.appendChild(modelPanel());
    app.appendChild(shell);
    app.setAttribute('aria-busy', 'false');
    if (state.selected) openDetail(state.selected);
  }

  readHash();
  render();
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !dialog.hasAttribute('hidden')) closeDetail();
  });
})();
