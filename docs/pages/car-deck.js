/* Shared helpers for the Sierra / Seltos comparison decks */
const $ = id => document.getElementById(id);
const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
const lakh = n => '₹' + (n / 1e5).toFixed(2) + ' L';
const Y = 'Yes', N = 'No';

function barChart(el, metrics) {
  el.innerHTML = metrics.map(m => {
    const max = m.max || Math.max(...m.rows.map(r => r[2])) * 1.08;
    return `<div class="metric"><h3>${m.title}</h3>${m.sub ? `<p class="note">${m.sub}</p>` : ''}<div class="bars">${m.rows.map(([v, l, val]) =>
      `<div class="bar-row" style="--vc:var(--${v})"><span>${l}</span><div class="track"><div class="fill" data-w="${val / max * 100}"></div></div><b>${val}${m.unit || ''}</b></div>`).join('')}</div></div>`;
  }).join('');
}
function animateCharts() {
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.querySelectorAll('.fill').forEach(f => f.style.width = f.dataset.w + '%'); io.unobserve(e.target); }
  }), { threshold: .3 });
  document.querySelectorAll('.chart').forEach(c => io.observe(c));
}

/* Price stack + breakup table. cars: [{key, name, ex, rto, ins, tcs, acc}] */
function priceBlock(stackEl, tableEl, cars, emi) {
  cars.forEach(c => c.onroad = c.ex + c.rto + c.ins + c.tcs);
  const max = Math.max(...cars.map(c => c.onroad));
  stackEl.innerHTML = cars.map(c => `<div><span class="v" style="--vc:var(--${c.key})">${c.name}</span> <b style="float:right">${lakh(c.onroad)}</b>
    <div class="stack" style="width:${(c.onroad / max * 100).toFixed(2)}%;--vc:var(--${c.key})">
      <span class="seg-ex" style="width:${c.ex / c.onroad * 100}%">Ex-showroom ${lakh(c.ex)}</span>
      <span class="seg-rto" style="width:${c.rto / c.onroad * 100}%">${lakh(c.rto)}</span>
      <span class="seg-ins" style="width:${c.ins / c.onroad * 100}%"></span>
      <span class="seg-oth" style="width:${c.tcs / c.onroad * 100}%"></span>
    </div></div>`).join('');
  const base = cars[0].onroad;
  const rows = [
    ['Ex-showroom', cars.map(c => inr(c.ex))],
    ['Road tax and registration (RTO, road cess, welfare fund cess, road safety cess)', cars.map(c => inr(c.rto))],
    ['Effective road-tax rate', cars.map(c => (c.rto / c.ex * 100).toFixed(2) + '%')],
    ['Insurance, 1st year', cars.map(c => inr(c.ins))],
    ['TCS at 1%', cars.map(c => inr(c.tcs))],
    ['On-road, Bangalore', cars.map(c => inr(c.onroad)), true],
    [`Extra over ${cars[0].name}`, cars.map(c => c.onroad === base ? '—' : inr(c.onroad - base))],
  ];
  const hasAcc = cars.some(c => c.acc);
  if (hasAcc) rows.push(['Optional dealer extras (not included)', cars.map(c => c.acc ? inr(c.acc) : '—')]);
  if (emi) { const r = .098 / 12, n = 48, k = r * (1 + r) ** n / ((1 + r) ** n - 1);
    rows.push([hasAcc ? 'EMI (90% loan incl. extras, 9.8%, 4 years)' : 'EMI (90% loan, 9.8%, 4 years)', cars.map(c => inr(.9 * (c.onroad + (c.acc || 0)) * k))]); }
  tableEl.innerHTML = rows.map(([l, a, bold]) => `<tr${bold ? ' style="font-weight:800"' : ''}><th>${l}</th>${a.map(x => `<td class="num">${x}</td>`).join('')}</tr>`).join('');
  return cars;
}

/* Running-cost calculator. cars: [{key, name, onroad, city, hwy, fuel:'p'|'d'}] */
function runningCost(cars, opts) {
  const blend = (c, h, s) => 1 / (s / c + (1 - s) / h);
  const best = arr => arr.indexOf(Math.min(...arr));
  function calc() {
    const km = +$('km').value, share = +$('city').value / 100, yrs = +$('yrs').value, pp = +$('pp').value, dp = +$('dp').value;
    $('kmOut').textContent = km.toLocaleString('en-IN') + ' km';
    $('cityOut').textContent = Math.round(share * 100) + '% city';
    $('yrsOut').textContent = yrs + (yrs > 1 ? ' years' : ' year');
    const eff = cars.map(c => blend(c.cityNow ?? c.city, c.hwy, share));
    const perKm = cars.map((c, i) => (c.fuel === 'd' ? dp : pp) / eff[i]);
    const yearly = perKm.map(p => p * km), total = yearly.map(y => y * yrs), tco = total.map((t, i) => t + cars[i].onroad);
    const rows = [
      ['Blended mileage', eff.map(e => e.toFixed(1) + ' km/l'), best(eff.map(e => -e))],
      ['Fuel cost per km', perKm.map(p => '₹' + p.toFixed(2)), best(perKm)],
      ['Fuel per month', yearly.map(y => inr(y / 12)), best(yearly)],
      ['Fuel per year', yearly.map(inr), best(yearly)],
      [`Fuel over ${yrs} yr`, total.map(inr), best(total)],
      ['On-road price', cars.map(c => inr(c.onroad)), best(cars.map(c => c.onroad))],
      [`On-road plus fuel over ${yrs} yr`, tco.map(inr), best(tco)],
    ];
    $('calcTable').innerHTML = rows.map(([l, a, w]) => `<tr><th>${l}</th>${a.map((x, i) => `<td class="num${i === w ? ' win' : ''}">${x}</td>`).join('')}</tr>`).join('');
    if (opts && opts.onCalc) opts.onCalc({ perKm, total, tco, km, yrs });
  }
  document.querySelectorAll('.seg-toggle button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('.seg-toggle button').forEach(x => x.setAttribute('aria-pressed', x === b));
    opts.onToggle(b.dataset.src); calc();
  }));
  ['km', 'city', 'yrs', 'pp', 'dp'].forEach(id => $(id).addEventListener('input', calc));
  calc();
}

/* Feature matrix. groups: [[groupName, [[feature, ...values]]]] */
function featureMatrix(groups, cols, slideId) {
  const cell = x => x === Y ? '<span class="yes">✓ Yes</span>' : x === N ? '<span class="no">✗ No</span>' : x;
  function render() {
    const diff = $('diffOnly').checked, q = $('featSearch').value.trim().toLowerCase();
    let html = '', shown = 0, total = 0;
    groups.forEach(([g, rows]) => {
      const rs = rows.filter(r => {
        total++; if (r.length === 2) { while (r.length < cols + 1) r.push(r[1]); }
        const vals = r.slice(1, cols + 1); r.d = vals.some(v => v !== vals[0]);
        return (!diff || r.d) && (!q || (g + ' ' + r.join(' ')).toLowerCase().includes(q));
      });
      if (!rs.length) return;
      shown += rs.length;
      html += `<tr class="group"><th colspan="${cols + 1}">${g}</th></tr>` + rs.map(r => `<tr class="${r.d ? 'diff' : ''}"><th>${r[0]}</th>${r.slice(1, cols + 1).map(x => `<td>${cell(x)}</td>`).join('')}</tr>`).join('');
    });
    $('matrix').innerHTML = html || `<tr><td colspan="${cols + 1}">No feature matches. Clear the search box to see all features.</td></tr>`;
    $('featCount').textContent = `Showing ${shown} of ${total} features`;
  }
  $('diffOnly').addEventListener('change', render);
  $('featSearch').addEventListener('input', render);
  render();
  document.addEventListener('keydown', e => {
    const t = e.target.tagName; if (t === 'INPUT' || t === 'SELECT' || t === 'TEXTAREA') return;
    if (e.key === 'd' || e.key === 'D') { $('diffOnly').checked = !$('diffOnly').checked; render(); $(slideId).scrollIntoView(); }
  });
}

function ladder(el, items) {
  el.innerHTML = items.map(([v, n, p, d]) => `<div class="rung" style="--vc:var(--${v})"><strong>${n}</strong><span class="cost">${p}</span><span>${d}</span></div>`).join('');
}

function deckNav() {
  const slides = [...document.querySelectorAll('.slide')];
  const jump = $('jump');
  slides.forEach((s, i) => { const o = document.createElement('option'); o.value = i; o.textContent = (i + 1) + '. ' + s.getAttribute('aria-label'); jump.appendChild(o); });
  let cur = 0;
  const go = i => { cur = Math.max(0, Math.min(slides.length - 1, i)); slides[cur].scrollIntoView(); };
  $('prev').onclick = () => go(cur - 1); $('next').onclick = () => go(cur + 1);
  jump.onchange = () => go(+jump.value);
  const so = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) {
      cur = slides.indexOf(e.target); jump.value = cur;
      $('count').textContent = (cur + 1) + ' / ' + slides.length; $('progress').style.width = ((cur + 1) / slides.length * 100) + '%';
    }
  }), { threshold: .5 });
  slides.forEach(s => so.observe(s));
  document.addEventListener('keydown', e => {
    const t = e.target.tagName; if (t === 'INPUT' || t === 'SELECT' || t === 'TEXTAREA') return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); }
  });
}

/* Variant chip: cars are {key, name} where key maps to a CSS colour variable */
const chip = c => `<span class="v" style="--vc:var(--${c.key})">${c.name}</span>`;

/* Fill every <thead data-heads> with a first cell and one chip per car */
function heads(cars) {
  document.querySelectorAll('thead[data-heads]').forEach(t => {
    const num = t.dataset.heads === 'num';
    t.innerHTML = `<tr><th>${t.dataset.first || ''}</th>${cars.map(c => `<th class="${num ? 'num' : ''}">${chip(c)}</th>`).join('')}</tr>`;
  });
}

/* At-a-glance cards. cars: [{key,name,onroad,added,spec:[[label,value]]}] */
function glance(el, cars) {
  el.innerHTML = cars.map(c => `<div style="--vc:var(--${c.key})"><div class="tag"></div>
    ${chip(c)}${c.added ? '<span class="added">added for comparison</span>' : ''}
    <div class="price">${lakh(c.onroad)}</div><small>on-road Bangalore</small>
    <dl>${c.spec.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></div>`).join('');
}

/* Verdict cards. items: [{car, title, body, note}] */
function verdicts(el, items) {
  el.innerHTML = items.map(i => `<div style="--vc:var(--${i.car.key})"><h3>${chip(i.car)}</h3><p><strong>${i.title}</strong> ${i.body}</p>${i.note ? `<p class="note">${i.note}</p>` : ''}</div>`).join('');
}

/* Upgrade steps. steps: [{from, to, cost, adds:[...], loses:[...]}] */
function steps(el, items) {
  el.innerHTML = items.map(s => `<div class="step" style="--vc:var(--${s.to.key})">
    <div class="step-head">${s.from ? chip(s.from) + '<span class="arrow" aria-hidden="true">›</span>' : ''}${chip(s.to)}<span class="cost">${s.cost}</span></div>
    <ul class="clean">${s.adds.map(a => `<li>${a}</li>`).join('')}${(s.loses || []).map(a => `<li class="lose">${a}</li>`).join('')}</ul></div>`).join('');
}