// Drawings and controls. Every school section carries data-school="r|a|c|q|m|b|v|g" (the comparison tab "cmp");
// a drawing reads its school from there, so the same drawing serves every school on its own data.
window.ISC = window.ISC || {};
const ISC = window.ISC;
ISC.st = ISC.st || {};
for (const k of Object.keys(window.ISC_SCHOOLS)) ISC.st[k] = ISC.st[k] || { zeroGrade: '', detailGrade: '', detailStatus: '', search: '' };
// The comparison tab has its own date filter, over every school's submissions.
window.ISC_CMP = { key: 'cmp', start: 'cmp_start', end: 'cmp_end', submissions: Object.values(window.ISC_SCHOOLS).map((S) => S.submissions) };
ISC.school = (el) => { const k = (el.closest('[data-school]') || {}).dataset?.school || 'r'; return k === 'cmp' ? window.ISC_CMP : window.ISC_SCHOOLS[k]; };

ISC.fmtDate = (d, opts) => {
  if (!d) return '—';
  const t = new Date(String(d).slice(0, 10) + 'T00:00:00Z');
  return t.toLocaleDateString('en-GB', Object.assign({ day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }, opts || {}));
};
ISC.int = d3.format(',d');
ISC.failed = (el, msg) => { const p = document.createElement('p'); p.className = 'isc-empty'; p.textContent = msg; el.replaceChildren(p); };
ISC.tip = (host) => {
  const t = document.createElement('div'); t.className = 'isc-tip'; t.hidden = true; host.appendChild(t);
  return {
    show(ev, lines) {
      t.replaceChildren(...lines.map(([b, s], i) => { const d = document.createElement('div'); const x = document.createElement(i ? 'span' : 'b'); x.textContent = b; d.appendChild(x); if (s != null) d.append(' ' + s); return d; }));
      t.hidden = false;
      const r = host.getBoundingClientRect(); const x = ev.clientX - r.left, y = ev.clientY - r.top;
      const w = t.offsetWidth, h = t.offsetHeight;
      t.style.left = Math.max(0, Math.min(r.width - w, x + 12)) + 'px';
      t.style.top = Math.max(0, y - h - 10) + 'px';
    },
    hide() { t.hidden = true; },
  };
};
ISC.svg = (el, h, label) => d3.create('svg').attr('width', el.clientWidth || 600).attr('height', h).attr('role', 'img').attr('aria-label', label);
ISC.text = (s) => (s == null || s === '' ? '—' : String(s));
ISC.gnum = (g) => parseInt(String(g).replace(/\D/g, '')) || 0;

// ---- single values -------------------------------------------------------
dash.draw('num', (el) => {
  const src = el.dataset.source, field = el.dataset.field, d = dash.data(src);
  if (d.status === 'loading') return;
  el.classList.remove('dash-skeleton');
  if (d.status !== 'ok' || !Array.isArray(d.data)) { el.textContent = '—'; return; }
  let row;
  if (el.dataset.where) {
    const i = el.dataset.where.indexOf('=');
    const k = decodeURIComponent(el.dataset.where.slice(0, i)), v = decodeURIComponent(el.dataset.where.slice(i + 1));
    row = d.data.find((r) => String(r[k]) === v);
  } else row = d.data[Number(el.dataset.row || 0)];
  const v = row ? row[field] : null;
  const f = el.dataset.fmt;
  if (v == null || v === '') { el.textContent = '—'; return; }
  el.textContent = f === 'pct' ? d3.format('.1f')(v) + '%' : f === 'dec2' ? d3.format('.2f')(v) : f === 'date' ? ISC.fmtDate(v) : f === 'text' ? String(v) : ISC.int(v);
});

dash.draw('rateMeter', (el) => {
  const d = dash.data(ISC.school(el).p + 'kpis');
  const rate = d.status === 'ok' && d.data[0] ? d.data[0].rate : 0;
  const bar = document.createElement('div'); bar.style.width = Math.max(0, Math.min(100, rate)) + '%';
  el.replaceChildren(bar);
});

// ---- school tabs -----------------------------------------------------------
ISC.openTab = (id, setLink) => {
  const tabs = [...document.querySelectorAll('.isc [data-tab]')];
  if (!tabs.some((t) => t.dataset.tab === id)) return;
  tabs.forEach((t) => { const on = t.dataset.tab === id; t.classList.toggle('is-on', on); t.setAttribute('aria-selected', String(on)); });
  document.querySelectorAll('.isc [data-tabpanel]').forEach((p) => { p.hidden = p.dataset.tabpanel !== id; });
  ISC.curTab = id;
  const btn = tabs.find((t) => t.dataset.tab === id);
  if (btn && btn.scrollIntoView) btn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  if (setLink) dash.setLink(id);
};
ISC.curTab = 'royalty';
window.addEventListener('beforeprint', () => { document.querySelectorAll('.isc [data-tabpanel]').forEach((p) => { p.hidden = false; }); });
window.addEventListener('afterprint', () => ISC.openTab(ISC.curTab, false));
document.querySelectorAll('.isc [data-tab]').forEach((t) => t.addEventListener('click', () => ISC.openTab(t.dataset.tab, true)));
{
  const h = (location.hash || '').slice(1);
  const panel = h && document.getElementById(h) && document.getElementById(h).closest('[data-tabpanel]');
  if (panel) { ISC.openTab(panel.dataset.tabpanel, false); }
}

// ---- date range ----------------------------------------------------------
ISC.spans = (S) => {
  const lists = Array.isArray(S.submissions) ? S.submissions : [S.submissions];
  const out = [];
  for (const id of lists) {
    const d = dash.data(id);
    if (d.status !== 'ok') return null;
    const ds = d.data.filter((r) => r.record_status === 'Valid').map((r) => r.submit_date).sort();
    if (ds.length) out.push({ min: ds[0], max: ds[ds.length - 1] });
  }
  return out.length ? out : null;
};
ISC.bounds = (S) => { const s = ISC.spans(S); return s ? { min: s.map((x) => x.min).sort()[0], max: s.map((x) => x.max).sort().pop() } : null; };
ISC.overlap = (S) => { const s = ISC.spans(S); return s ? { min: s.map((x) => x.min).sort().pop(), max: s.map((x) => x.max).sort()[0] } : null; };
for (const which of ['start', 'end']) {
  dash.draw(which + 'Date', {
    mount(el) {
      const S = ISC.school(el);
      el.addEventListener('change', () => { if (el.value && el.validity.valid) dash.setParams({ [S[which]]: el.value }); });
      el.addEventListener('blur', () => dash.draw(which + 'Date'));
      return {};
    },
    update(el) {
      const S = ISC.school(el), b = ISC.bounds(S);
      if (!b) return;
      el.min = b.min; el.max = b.max;
      if (document.activeElement === el) return;
      el.value = dash.params()[S[which]] || (which === 'start' ? b.min : b.max);
    },
  });
}
ISC.last14 = (b) => { const t = new Date(b.max + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - 13); return t.toISOString().slice(0, 10); };
ISC.monthEnd = (ym) => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).toISOString().slice(0, 10);
document.querySelectorAll('.isc [data-preset]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const S = ISC.school(btn), v = btn.dataset.preset;
    if (v === 'all') return dash.setParams({ [S.start]: '', [S.end]: '' });
    if (v === 'overlap') {
      const o = ISC.overlap(S); if (!o) return;
      return dash.setParams({ [S.start]: o.min, [S.end]: o.max });
    }
    if (v === 'last14') {
      const b = ISC.bounds(S); if (!b) return;
      return dash.setParams({ [S.start]: ISC.last14(b), [S.end]: b.max });
    }
    dash.setParams({ [S.start]: v + '-01', [S.end]: ISC.monthEnd(v) });
  });
});
document.querySelectorAll('.isc [data-gran]').forEach((btn) => {
  btn.addEventListener('click', () => dash.setParams({ [ISC.school(btn).gran]: btn.dataset.gran }));
});
document.querySelectorAll('.isc [data-nav]').forEach((a) => {
  a.addEventListener('click', (ev) => {
    const target = document.getElementById(a.dataset.nav);
    if (!target) return;
    ev.preventDefault();
    target.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: no-preference)').matches ? 'smooth' : 'auto', block: 'start' });
    dash.setLink(a.dataset.nav);
  });
});
dash.onData(() => {
  const p = dash.params();
  for (const S of [...Object.values(window.ISC_SCHOOLS), window.ISC_CMP]) {
    const b = ISC.bounds(S), o = S.key === 'cmp' ? ISC.overlap(S) : null, s = p[S.start] || '', e = p[S.end] || '';
    let pr = '';
    if (!s && !e) pr = 'all';
    else if (o && s === o.min && e === o.max) pr = 'overlap';
    else if (b && s === ISC.last14(b) && e === b.max) pr = 'last14';
    else if (s.slice(8) === '01' && e === ISC.monthEnd(s.slice(0, 7))) pr = s.slice(0, 7);
    const g = p[S.gran] || 'week';
    document.querySelectorAll(`.isc [data-school="${S.key}"] [data-preset]`).forEach((x) => x.classList.toggle('is-on', x.dataset.preset === pr));
    if (S.key === 'cmp') continue;
    document.querySelectorAll(`.isc [data-school="${S.key}"] [data-gran]`).forEach((x) => { x.classList.toggle('is-on', x.dataset.gran === g); x.setAttribute('aria-pressed', String(x.dataset.gran === g)); });
    const ins = dash.data(S.p + 'insights');
    const none = ins.status === 'ok' && ins.data[0] ? ins.data[0].no_sub_count === 0 : false;
    document.querySelectorAll(`.isc [data-school="${S.key}"] [data-if-nosub]`).forEach((x) => { x.hidden = none; });
    document.querySelectorAll(`.isc [data-school="${S.key}"] [data-if-allsub]`).forEach((x) => { x.hidden = !none; });
  }
});

// ---- timeline ------------------------------------------------------------
dash.draw('timeline', (el) => {
  const d = dash.data(ISC.school(el).p + 'timeline');
  if (d.status === 'loading') return;
  if (d.status !== 'ok') return ISC.failed(el, 'The submission timeline could not be loaded.');
  const rows = d.data || [];
  if (!rows.length) return ISC.failed(el, 'No submissions in the selected dates.');
  const gran = rows[0].granularity;
  const lab = (k) => gran === 'month' ? ISC.fmtDate(k, { day: undefined, month: 'short', year: 'numeric' }) : ISC.fmtDate(k, { year: undefined });
  const W = el.clientWidth || 600, H = 320, m = { t: 16, r: 12, b: 34, l: 40 };
  const x = d3.scaleBand().domain(rows.map((r) => r.period)).range([m.l, W - m.r]).padding(rows.length > 30 ? 0.15 : 0.25);
  const y = d3.scaleLinear().domain([0, d3.max(rows, (r) => Math.max(r.projects, r.students)) || 1]).nice().range([H - m.b, m.t]);
  const peak = d3.max(rows, (r) => r.projects);
  const svg = ISC.svg(el, H, `Projects and unique students per ${gran}`);
  svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(W - m.l - m.r)).tickFormat(d3.format(',d')))
    .call((g) => g.select('.domain').remove());
  const every = Math.max(1, Math.ceil(rows.length / Math.max(2, Math.floor((W - m.l - m.r) / 64))));
  svg.append('g').attr('transform', `translate(0,${H - m.b})`)
    .call(d3.axisBottom(x).tickValues(rows.map((r) => r.period).filter((_, i) => i % every === 0)).tickFormat(lab).tickSizeOuter(0));
  svg.append('g').selectAll('rect').data(rows).join('rect')
    .attr('x', (r) => x(r.period)).attr('width', x.bandwidth())
    .attr('y', (r) => y(r.projects)).attr('height', (r) => y(0) - y(r.projects)).attr('rx', Math.min(3, x.bandwidth() / 3))
    .style('fill', (r) => (r.projects === peak ? 'var(--isc-yellow)' : 'var(--isc-blue)'));
  const line = d3.line().x((r) => x(r.period) + x.bandwidth() / 2).y((r) => y(r.students));
  svg.append('path').datum(rows).attr('d', line).attr('fill', 'none').style('stroke', 'var(--isc-blue-deep)').attr('stroke-width', 2);
  if (rows.length <= 40) svg.append('g').selectAll('circle').data(rows).join('circle')
    .attr('cx', (r) => x(r.period) + x.bandwidth() / 2).attr('cy', (r) => y(r.students)).attr('r', 3)
    .style('fill', 'var(--color-panel)').style('stroke', 'var(--isc-blue-deep)').attr('stroke-width', 1.5);
  if (rows.length <= 16) svg.append('g').selectAll('text').data(rows.filter((r) => r.projects > 0)).join('text')
    .attr('class', 'isc-lbl').attr('text-anchor', 'middle')
    .attr('x', (r) => x(r.period) + x.bandwidth() / 2).attr('y', (r) => y(r.projects) - 5).text((r) => ISC.int(r.projects));
  el.replaceChildren(svg.node());
  const tip = ISC.tip(el);
  const step = x.step();
  svg.append('g').selectAll('rect').data(rows).join('rect')
    .attr('x', (r) => x(r.period) - (step - x.bandwidth()) / 2).attr('width', step).attr('y', m.t).attr('height', H - m.t - m.b)
    .attr('fill', 'transparent')
    .on('pointermove', (ev, r) => tip.show(ev, [[gran === 'week' ? 'Week of ' + ISC.fmtDate(r.period) : gran === 'month' ? lab(r.period) : ISC.fmtDate(r.period)],
      [ISC.int(r.projects), 'projects'], [ISC.int(r.students), 'unique students']]))
    .on('pointerleave', () => tip.hide());
});

dash.draw('timelineRows', (el) => {
  const d = dash.data(ISC.school(el).p + 'timeline');
  if (d.status !== 'ok') { el.replaceChildren(); return; }
  el.replaceChildren(...(d.data || []).map((r) => {
    const tr = document.createElement('tr'); tr.dataset.key = r.period;
    const a = document.createElement('td'); a.textContent = r.period;
    const b = document.createElement('td'); b.className = 'isc-r'; b.textContent = r.projects;
    const c = document.createElement('td'); c.className = 'isc-r'; c.textContent = r.students;
    tr.append(a, b, c); return tr;
  }));
});

// ---- grades --------------------------------------------------------------
dash.draw('gradeChart', (el) => {
  const d = dash.data(ISC.school(el).p + 'grade_stats');
  if (d.status === 'loading') return;
  if (d.status !== 'ok') return ISC.failed(el, 'Grade figures could not be loaded.');
  const rows = d.data || [];
  const W = el.clientWidth || 500, bh = 26, gap = 10, m = { t: 4, r: 58, b: 26, l: 70 };
  const H = m.t + m.b + rows.length * (bh + gap);
  const x = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.registered) || 1]).nice().range([m.l, W - m.r]);
  const y = d3.scaleBand().domain(rows.map((r) => r.grade)).range([m.t, H - m.b]).paddingInner(gap / (bh + gap));
  const svg = ISC.svg(el, H, 'Students who submitted and students with zero submissions, by grade');
  svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(Math.max(2, Math.min(x.domain()[1], Math.floor((W - m.l - m.r) / 70)))).tickFormat(d3.format('d')).tickSize(-(H - m.t - m.b)))
    .call((g) => g.select('.domain').remove());
  svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).tickSize(0).tickPadding(8)).call((g) => g.select('.domain').remove());
  const g = svg.append('g');
  g.selectAll('rect.s').data(rows).join('rect').attr('class', 's').attr('x', x(0)).attr('y', (r) => y(r.grade)).attr('height', y.bandwidth())
    .attr('width', (r) => x(r.submitted) - x(0)).style('fill', 'var(--isc-blue)');
  g.selectAll('rect.z').data(rows).join('rect').attr('class', 'z').attr('x', (r) => x(r.submitted)).attr('y', (r) => y(r.grade)).attr('height', y.bandwidth())
    .attr('width', (r) => x(r.submitted + r.zero) - x(r.submitted)).style('fill', 'var(--isc-orange)');
  g.selectAll('text').data(rows).join('text').attr('class', 'isc-lbl').attr('x', (r) => x(r.registered) + 6).attr('y', (r) => y(r.grade) + y.bandwidth() / 2).attr('dy', '0.35em')
    .text((r) => d3.format('.1f')(r.rate) + '%');
  el.replaceChildren(svg.node());
  const tip = ISC.tip(el);
  svg.append('g').selectAll('rect').data(rows).join('rect').attr('x', m.l).attr('width', W - m.l).attr('y', (r) => y(r.grade) - gap / 2).attr('height', bh + gap).attr('fill', 'transparent')
    .on('pointermove', (ev, r) => tip.show(ev, [[r.grade], [ISC.int(r.registered), 'registered'], [ISC.int(r.submitted), 'submitted'], [ISC.int(r.zero), 'with 0 projects'], [d3.format('.1f')(r.rate) + '%', 'submission rate'], [ISC.int(r.projects), 'projects']]))
    .on('pointerleave', () => tip.hide());
});

dash.draw('gradeRows', (el) => {
  const d = dash.data(ISC.school(el).p + 'grade_stats');
  if (d.status !== 'ok') { el.replaceChildren(); return; }
  el.replaceChildren(...d.data.map((r) => {
    const tr = document.createElement('tr');
    const cells = [[r.grade], [ISC.int(r.registered), 1], [ISC.int(r.submitted), 1], [ISC.int(r.zero), 1], [d3.format('.1f')(r.rate) + '%', 1], [ISC.int(r.projects), 1]];
    for (const [t, right] of cells) { const td = document.createElement('td'); if (right) td.className = 'isc-r'; td.textContent = t; tr.appendChild(td); }
    if (r.submitted === 0) tr.className = 'is-zero';
    return tr;
  }));
});

// ---- engagement ----------------------------------------------------------
dash.draw('statusChart', (el) => {
  const d = dash.data(ISC.school(el).p + 'status_dist');
  if (d.status === 'loading') return;
  if (d.status !== 'ok') return ISC.failed(el, 'Distribution could not be loaded.');
  const rows = d.data, total = d3.sum(rows, (r) => r.students) || 1;
  const colors = ['var(--isc-orange)', 'var(--isc-yellow)', 'var(--isc-blue)'];
  const W = el.clientWidth || 500, H = 44;
  const x = d3.scaleLinear().domain([0, total]).range([0, W]);
  let acc = 0; const segs = rows.map((r, i) => { const s = { ...r, x0: acc, c: colors[i] }; acc += r.students; return s; });
  const svg = ISC.svg(el, H, 'Students with no, one and multiple submissions');
  svg.selectAll('rect').data(segs).join('rect').attr('x', (s) => x(s.x0)).attr('width', (s) => Math.max(0, x(s.students) - 2)).attr('y', 0).attr('height', H).attr('rx', 4).style('fill', (s) => s.c);
  svg.selectAll('text').data(segs.filter((s) => x(s.students) > 46)).join('text').attr('class', 'isc-lbl').attr('x', (s) => x(s.x0) + 10).attr('y', H / 2).attr('dy', '0.35em')
    .style('fill', (s) => (s.status === 'One Submission' ? 'var(--color-fg)' : '#fff')).style('font-weight', 600).text((s) => d3.format('.1f')(s.pct) + '%');
  const legend = document.createElement('div'); legend.className = 'isc-legend';
  segs.forEach((s) => {
    const sp = document.createElement('span'); const i = document.createElement('i'); i.className = 'isc-sw'; i.style.background = s.c;
    sp.append(i, `${s.status}: ${ISC.int(s.students)} students`); legend.appendChild(sp);
  });
  el.replaceChildren(svg.node(), legend);
  const tip = ISC.tip(el);
  d3.select(svg.node()).selectAll('rect').on('pointermove', (ev, s) => tip.show(ev, [[s.status], [ISC.int(s.students), 'students'], [d3.format('.1f')(s.pct) + '%', 'of registered']])).on('pointerleave', () => tip.hide());
});

dash.draw('freqChart', (el) => {
  const d = dash.data(ISC.school(el).p + 'frequency');
  if (d.status === 'loading') return;
  if (d.status !== 'ok') return ISC.failed(el, 'Frequency could not be loaded.');
  const rows = d.data;
  const W = el.clientWidth || 500, H = 240, m = { t: 22, r: 8, b: 40, l: 40 };
  const x = d3.scaleBand().domain(rows.map((r) => r.bucket)).range([m.l, W - m.r]).padding(0.3);
  const y = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.students) || 1]).nice().range([H - m.b, m.t]);
  const svg = ISC.svg(el, H, 'Number of students by number of projects submitted');
  svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickFormat(d3.format('d')).tickSize(-(W - m.l - m.r))).call((g) => g.select('.domain').remove());
  svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickSizeOuter(0).tickFormat((b) => b + (b === '1' ? ' project' : ' projects')));
  svg.selectAll('rect.b').data(rows).join('rect').attr('class', 'b').attr('x', (r) => x(r.bucket)).attr('width', x.bandwidth()).attr('y', (r) => y(r.students)).attr('height', (r) => y(0) - y(r.students)).attr('rx', 3)
    .style('fill', (r) => (r.bucket === '0' ? 'var(--isc-orange)' : 'var(--isc-blue)'));
  svg.selectAll('text.v').data(rows).join('text').attr('class', 'isc-lbl v').attr('text-anchor', 'middle').attr('x', (r) => x(r.bucket) + x.bandwidth() / 2).attr('y', (r) => y(r.students) - 6).text((r) => ISC.int(r.students));
  if (x.bandwidth() < 58) svg.selectAll('.tick text').text((b) => b);
  el.replaceChildren(svg.node());
  const tip = ISC.tip(el);
  d3.select(svg.node()).selectAll('rect.b').on('pointermove', (ev, r) => tip.show(ev, [[r.bucket + (r.bucket === '1' ? ' project' : ' projects')], [ISC.int(r.students), 'students'], [d3.format('.1f')(r.pct) + '%', 'of registered']])).on('pointerleave', () => tip.hide());
});

dash.draw('topChart', (el) => {
  const d = dash.data(ISC.school(el).p + 'student_stats');
  if (d.status === 'loading') return;
  if (d.status !== 'ok') return ISC.failed(el, 'Student figures could not be loaded.');
  const rows = d.data.filter((r) => r.projects > 0).slice(0, 10);
  if (!rows.length) return ISC.failed(el, 'No submissions in the selected dates.');
  const W = el.clientWidth || 500, bh = 24, gap = 8;
  const H = rows.length * (bh + gap) + 4;
  const svg = ISC.svg(el, H, 'Top 10 students by number of projects');
  el.replaceChildren(svg.node());
  const maxL = Math.min(W * 0.55, 260);
  const probe = svg.append('text').attr('class', 'isc-lbl');
  const fit = (s) => { probe.text(s); if (probe.node().getComputedTextLength() <= maxL) return s; let t = s; while (t.length > 4) { t = t.slice(0, -1); probe.text(t + '…'); if (probe.node().getComputedTextLength() <= maxL) return t + '…'; } return t; };
  const labels = rows.map((r) => fit(r.student_name));
  probe.remove();
  const lw = Math.min(maxL, d3.max(labels, (l) => { const t = svg.append('text').attr('class', 'isc-lbl').text(l); const w = t.node().getComputedTextLength(); t.remove(); return w; }) || 120);
  const m = { l: lw + 12, r: 34 };
  const x = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.projects)]).range([m.l, W - m.r]);
  const g = svg.selectAll('g.r').data(rows).join('g').attr('class', 'r').attr('transform', (_, i) => `translate(0,${i * (bh + gap)})`);
  g.append('text').attr('class', 'isc-lbl').attr('x', m.l - 10).attr('y', bh / 2).attr('dy', '0.35em').attr('text-anchor', 'end').attr('direction', 'ltr').attr('unicode-bidi', 'plaintext').text((_, i) => labels[i]);
  g.append('rect').attr('x', m.l).attr('y', 0).attr('height', bh).attr('rx', 3).attr('width', (r) => x(r.projects) - m.l).style('fill', 'var(--isc-blue)');
  g.append('text').attr('class', 'isc-lbl').attr('x', (r) => x(r.projects) + 6).attr('y', bh / 2).attr('dy', '0.35em').text((r) => r.projects);
  const tip = ISC.tip(el);
  g.on('pointermove', (ev, r) => tip.show(ev, [[r.student_name], [r.student_id + ' · ' + r.grade + (r.class ? ' · ' + r.class : '')], [ISC.int(r.projects), 'projects']])).on('pointerleave', () => tip.hide());
});

// ---- tables --------------------------------------------------------------
ISC.pill = (status) => {
  const s = document.createElement('span');
  s.className = 'isc-pill ' + (status === 'No Submission' ? 'isc-pill-zero' : status === 'One Submission' ? 'isc-pill-one' : 'isc-pill-multi');
  s.textContent = status; return s;
};
ISC.gradeOptions = (sel, S, field, after) => {
  const d = dash.data(S.p + 'student_stats');
  const grades = d.status === 'ok' ? [...new Set(d.data.map((r) => r.grade))].sort((a, b) => ISC.gnum(a) - ISC.gnum(b)) : [];
  sel.replaceChildren(new Option('All grades', ''), ...grades.map((g) => new Option(g, g)));
  sel.value = ISC.st[S.key][field];
  sel.onchange = () => { ISC.st[S.key][field] = sel.value; after.forEach((n) => dash.draw(n)); };
};
ISC.zeroFiltered = (S) => {
  const d = dash.data(S.p + 'student_stats');
  if (d.status !== 'ok') return [];
  const st = ISC.st[S.key];
  return d.data.filter((r) => r.projects === 0 && (!st.zeroGrade || r.grade === st.zeroGrade))
    .sort((a, b) => ISC.gnum(a.grade) - ISC.gnum(b.grade) || String(a.class || '').localeCompare(String(b.class || '')) || a.student_name.localeCompare(b.student_name));
};
ISC.detailFiltered = (S) => {
  const d = dash.data(S.p + 'student_stats');
  if (d.status !== 'ok') return [];
  const st = ISC.st[S.key], q = st.search.trim().toLowerCase();
  return d.data.filter((r) => (!st.detailGrade || r.grade === st.detailGrade) && (!st.detailStatus || r.status === st.detailStatus)
    && (!q || r.student_name.toLowerCase().includes(q) || r.student_id.toLowerCase().includes(q)));
};
const cell = (text, cls, auto) => { const td = document.createElement('td'); if (cls) td.className = cls; if (auto) td.dir = 'auto'; if (text instanceof Node) td.appendChild(text); else td.textContent = text; return td; };

dash.draw('zeroGrade', (sel) => ISC.gradeOptions(sel, ISC.school(sel), 'zeroGrade', ['zeroRows', 'zeroCount']));
dash.draw('zeroCount', (el) => { const S = ISC.school(el); el.textContent = dash.data(S.p + 'student_stats').status === 'ok' ? ISC.int(ISC.zeroFiltered(S).length) : '—'; });
dash.draw('zeroRows', (el) => {
  el.replaceChildren(...ISC.zeroFiltered(ISC.school(el)).map((r) => {
    const tr = document.createElement('tr'); tr.className = 'is-zero';
    tr.append(cell(r.student_id), cell(r.student_name, '', true), cell(r.grade), cell(ISC.text(r.class)), cell(ISC.pill(r.status)),
      cell(r.activity, r.activity === 'Never submitted' ? 'isc-zero-txt' : ''));
    return tr;
  }));
});

dash.draw('detailGrade', (sel) => ISC.gradeOptions(sel, ISC.school(sel), 'detailGrade', ['detailRows', 'detailCount']));
dash.draw('detailCount', (el) => { const S = ISC.school(el); el.textContent = dash.data(S.p + 'student_stats').status === 'ok' ? ISC.int(ISC.detailFiltered(S).length) : '—'; });
dash.draw('detailRows', (el) => {
  el.replaceChildren(...ISC.detailFiltered(ISC.school(el)).map((r) => {
    const tr = document.createElement('tr'); if (r.projects === 0) tr.className = 'is-zero';
    const none = r.projects === 0;
    tr.append(cell(r.student_id), cell(r.student_name, '', true), cell(r.grade),
      cell(none ? '0 Submitted Projects' : String(r.projects), 'isc-r' + (none ? ' isc-zero-txt' : '')),
      cell(none ? 'No submission yet' : r.first_submission, none ? 'isc-muted' : ''),
      cell(none ? 'No submission yet' : r.latest_submission, none ? 'isc-muted' : ''),
      cell(ISC.pill(r.status)));
    return tr;
  }));
});
document.querySelectorAll('.isc [data-search]').forEach((inp) => inp.addEventListener('input', () => { ISC.st[ISC.school(inp).key].search = inp.value; dash.draw('detailRows'); dash.draw('detailCount'); }));
document.querySelectorAll('.isc [data-status-filter]').forEach((sel) => sel.addEventListener('change', () => { ISC.st[ISC.school(sel).key].detailStatus = sel.value; dash.draw('detailRows'); dash.draw('detailCount'); }));

dash.draw('validationRows', (el) => {
  const d = dash.data(ISC.school(el).validation);
  if (d.status !== 'ok') { el.replaceChildren(); return; }
  const order = { Review: 0, Fixed: 1, Info: 2, OK: 3 };
  const rows = [...d.data].sort((a, b) => (order[a.severity] ?? 9) - (order[b.severity] ?? 9));
  el.replaceChildren(...rows.map((r) => {
    const tr = document.createElement('tr');
    const p = document.createElement('span'); p.className = 'isc-pill ' + ({ Review: 'isc-pill-warn', Fixed: 'isc-pill-info', OK: 'isc-pill-ok' }[r.severity] || 'isc-pill-info'); p.textContent = r.severity;
    tr.append(cell(p), cell(r.check), cell(ISC.int(r.count), 'isc-r'), cell(r.detail, '', true), cell(r.treatment));
    return tr;
  }));
});
dash.draw('reconcileRows', (el) => {
  const d = dash.data(ISC.school(el).p + 'reconcile');
  if (d.status !== 'ok') { el.replaceChildren(); return; }
  el.replaceChildren(...d.data.map((r) => {
    const tr = document.createElement('tr');
    const p = document.createElement('span'); p.className = 'isc-pill ' + (r.result === 'Pass' ? 'isc-pill-ok' : 'isc-pill-bad'); p.textContent = r.result;
    tr.append(cell(r.check), cell(ISC.int(r.expected), 'isc-r'), cell(ISC.int(r.actual), 'isc-r'), cell(p));
    return tr;
  }));
});

// ---- comparison ------------------------------------------------------------
ISC.cmpColors = { 'Royalty School': 'var(--isc-blue)', 'Alpha School': 'var(--isc-orange)', 'Cardiff School': 'var(--isc-gold)', 'EL Quds School': 'var(--isc-navy)', 'Mansoura College': 'var(--isc-teal)', 'Blue Sky School': 'var(--isc-violet)', 'Victoria School': 'var(--isc-rose)', 'The Globe School': 'var(--isc-green)', 'ADH Schools': 'var(--isc-brown)' };
dash.draw('cmpVolume', (el) => {
  const d = dash.data('cmp_schools');
  if (d.status === 'loading') return;
  if (d.status !== 'ok' || !d.data.length) return ISC.failed(el, 'Comparison could not be loaded.');
  const rows = [...d.data].sort((a, b) => b.projects - a.projects);
  const narrow = (el.clientWidth || 500) < 420;
  const W = el.clientWidth || 500, bh = 20, gap = 10, m = { t: 4, r: narrow ? 70 : 84, b: 4, l: narrow ? 92 : 120 };
  const H = m.t + m.b + rows.length * (bh * 2 + gap);
  const x = d3.scaleLinear().domain([0, d3.max(rows, (r) => Math.max(r.projects, r.registered)) || 1]).range([m.l, W - m.r]);
  const svg = ISC.svg(el, H, 'Registered students and submitted projects by school');
  const g = svg.selectAll('g.s').data(rows).join('g').attr('class', 's').attr('transform', (_, i) => `translate(0,${m.t + i * (bh * 2 + gap)})`);
  g.append('text').attr('class', 'isc-lbl').attr('x', m.l - 10).attr('y', bh).attr('dy', '0.35em').attr('text-anchor', 'end').style('font-weight', 600).text((r) => (narrow ? r.school.replace(/ School$/, '') : r.school));
  g.append('rect').attr('x', m.l).attr('y', 0).attr('height', bh - 3).attr('rx', 3).attr('width', (r) => Math.max(1, x(r.projects) - m.l)).style('fill', (r) => ISC.cmpColors[r.school]);
  g.append('rect').attr('x', m.l).attr('y', bh).attr('height', bh - 3).attr('rx', 3).attr('width', (r) => Math.max(1, x(r.registered) - m.l)).style('fill', 'var(--cds-chart-muted)');
  g.append('text').attr('class', 'isc-lbl').attr('x', (r) => x(r.projects) + 6).attr('y', (bh - 3) / 2).attr('dy', '0.35em').text((r) => ISC.int(r.projects) + (narrow ? '' : ' projects'));
  g.append('text').attr('class', 'isc-lbl isc-lbl-muted').attr('x', (r) => x(r.registered) + 6).attr('y', bh + (bh - 3) / 2).attr('dy', '0.35em').text((r) => ISC.int(r.registered) + (narrow ? '' : ' students'));
  el.replaceChildren(svg.node());
  const tip = ISC.tip(el);
  g.on('pointermove', (ev, r) => tip.show(ev, [[r.school], [ISC.int(r.projects), 'projects submitted'], [ISC.int(r.registered), 'registered students'], [d3.format('.2f')(r.avg), 'projects per student']])).on('pointerleave', () => tip.hide());
});
dash.draw('cmpRates', (el) => {
  const d = dash.data('cmp_schools');
  if (d.status === 'loading') return;
  if (d.status !== 'ok' || !d.data.length) return ISC.failed(el, 'Comparison could not be loaded.');
  const measures = [['coverage', 'Submission rate', 'Higher is better'], ['zero_rate', 'Zero-submission rate', 'Lower is better'], ['multi_rate', 'Multiple-submission rate', 'Higher is better']];
  const wrap = document.createElement('div'); wrap.className = 'isc-hpanels';
  const binds = [];
  for (const [f, label, hint] of measures) {
    const panel = document.createElement('div'); panel.className = 'isc-hpanel';
    const h = document.createElement('p'); h.className = 'isc-kl'; h.textContent = label + ' · ' + hint;
    panel.appendChild(h);
    const rows = [...d.data].sort((a, b) => (f === 'zero_rate' ? a[f] - b[f] : b[f] - a[f]));
    const W = 300, bh = 18, gap = 6, m = { l: 118, r: 46 };
    const H = rows.length * (bh + gap);
    const x = d3.scaleLinear().domain([0, 100]).range([m.l, W - m.r]);
    const svg = d3.create('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('width', '100%').attr('role', 'img').attr('aria-label', label + ' by school');
    const g = svg.selectAll('g').data(rows).join('g').attr('transform', (_, i) => `translate(0,${i * (bh + gap)})`);
    g.append('text').attr('class', 'isc-lbl').attr('x', m.l - 8).attr('y', bh / 2).attr('dy', '0.35em').attr('text-anchor', 'end').text((r) => r.school.replace(/ School$/, ''));
    g.append('rect').attr('x', m.l).attr('y', 0).attr('height', bh).attr('width', W - m.l - m.r).attr('rx', 3).style('fill', 'var(--cds-chart-grid)').style('opacity', 0.35);
    g.append('rect').attr('x', m.l).attr('y', 0).attr('height', bh).attr('rx', 3).attr('width', (r) => Math.max(1, x(r[f]) - m.l)).style('fill', (r) => ISC.cmpColors[r.school]);
    g.append('text').attr('class', 'isc-lbl').attr('x', (r) => x(r[f]) + 5).attr('y', bh / 2).attr('dy', '0.35em').text((r) => d3.format('.1f')(r[f]) + '%');
    binds.push([g, f, label]);
    panel.appendChild(svg.node());
    wrap.appendChild(panel);
  }
  el.replaceChildren(wrap);
  const tip = ISC.tip(el);
  for (const [g, f, label] of binds) g.on('pointermove', (ev, r) => tip.show(ev, [[r.school], [d3.format('.1f')(r[f]) + '%', label.toLowerCase()]])).on('pointerleave', () => tip.hide());
});
dash.draw('cmpGrades', (el) => {
  const d = dash.data('cmp_grades');
  if (d.status === 'loading') return;
  if (d.status !== 'ok' || !d.data.length) return ISC.failed(el, 'Grade comparison could not be loaded.');
  const grades = [...new Set(d.data.map((r) => r.grade))].sort((a, b) => ISC.gnum(a) - ISC.gnum(b));
  const schools = Object.values(window.ISC_SCHOOLS).map((S) => S.name).filter((n) => d.data.some((r) => r.school === n));
  const by = new Map(d.data.map((r) => [r.school + '|' + r.grade, r]));
  const shade = d3.scaleLinear().domain([0, 50, 100]).range(['#FF7F1C', '#FFE9A8', '#0A6FEB']).clamp(true);
  const table = document.createElement('table'); table.className = 'isc-table isc-heat';
  const thead = table.createTHead().insertRow();
  const th0 = document.createElement('th'); th0.textContent = 'Grade'; thead.appendChild(th0);
  for (const s of schools) { const th = document.createElement('th'); th.className = 'isc-r'; th.textContent = s.replace(/ School$/, ''); thead.appendChild(th); }
  const tb = table.createTBody();
  for (const g of grades) {
    const tr = tb.insertRow();
    const td0 = tr.insertCell(); td0.textContent = g;
    for (const s of schools) {
      const td = tr.insertCell(); td.className = 'isc-r';
      const r = by.get(s + '|' + g);
      if (!r) { td.textContent = '·'; td.classList.add('isc-muted'); td.title = s + ' has no ' + g; continue; }
      td.textContent = d3.format('.0f')(r.rate) + '%';
      td.style.backgroundColor = `color-mix(in srgb, ${shade(r.rate)} 30%, transparent)`;
      td.title = `${s} · ${g}: ${r.submitted} of ${r.registered} students submitted (${d3.format('.1f')(r.rate)}%)`;
    }
  }
  const wrapT = document.createElement('div'); wrapT.className = 'isc-tablewrap isc-tablewrap-auto';
  wrapT.appendChild(table);
  el.replaceChildren(wrapT);
});
dash.draw('cmpRows', (el) => {
  const d = dash.data('cmp_schools');
  if (d.status !== 'ok' || d.data.length < 2) { el.replaceChildren(); return; }
  const schools = d.data;
  const fmt = { int: (v) => ISC.int(v), pct: (v) => d3.format('.1f')(v) + '%', dec: (v) => d3.format('.2f')(v), date: (v) => ISC.fmtDate(v) };
  const lines = [['Registered students', 'registered', 'int'], ['Submitted projects', 'projects', 'int'], ['Students who submitted', 'submitters', 'int'],
    ['Submission rate', 'coverage', 'pct'], ['Students with 0 projects', 'zero', 'int'], ['Zero-submission rate', 'zero_rate', 'pct'],
    ['Students with multiple submissions', 'multi', 'int'], ['Multiple-submission rate', 'multi_rate', 'pct'], ['Average projects per student', 'avg', 'dec'],
    ['Average per student who submitted', 'avg_submitter', 'dec'], ['Highest projects by one student', 'max_projects', 'int'], ['Grades on roster', 'grades', 'int'],
    ['Earliest submission', 'earliest', 'date'], ['Latest submission', 'latest', 'date']];
  el.replaceChildren(...lines.map(([label, f, t]) => {
    const tr = document.createElement('tr');
    const vals = schools.map((s) => s[f]);
    const best = { coverage: 'max', projects: 'max', submitters: 'max', avg: 'max', multi_rate: 'max', zero_rate: 'min' }[f];
    const target = best === 'max' ? Math.max(...vals) : best === 'min' ? Math.min(...vals) : null;
    tr.append(cell(label), ...schools.map((s) => cell(fmt[t](s[f]), 'isc-r' + (target != null && s[f] === target ? ' isc-best' : ''))));
    return tr;
  }));
});

// ---- export (CSV that opens in Excel: UTF-8 with BOM) ---------------------
ISC.csv = (cols, rows) => {
  const q = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return '﻿' + [cols.map((c) => q(c[0])).join(','), ...rows.map((r) => cols.map((c) => q(r[c[1]])).join(','))].join('\r\n');
};
ISC.download = (filename, text) => {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = filename; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};
document.querySelectorAll('.isc [data-export]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const S = ISC.school(btn), kind = btn.dataset.export;
    const msg = btn.closest('[data-school]').querySelector(`[data-export-msg="${kind}"]`);
    const p = dash.params();
    const rng = (p[S.start] || 'start') + '_to_' + (p[S.end] || 'end');
    const classLabel = S.key === 'a' || S.key === 'v' ? 'Platform Group' : 'Class';
    const cols = kind === 'zero'
      ? [['Student ID', 'student_id'], ['Student Name', 'student_name'], ['Grade', 'grade'], [classLabel, 'class'], ['Submission Status', 'status'], ['Reason', 'activity']]
      : [['Student ID', 'student_id'], ['Student Name', 'student_name'], ['Grade', 'grade'], [classLabel, 'class'], ['Total Projects Submitted', 'projects'],
        ['First Submission Date', 'first_submission'], ['Latest Submission Date', 'latest_submission'], ['Submission Status', 'status'], ['Activity', 'activity']];
    const rows = kind === 'zero' ? ISC.zeroFiltered(S) : ISC.detailFiltered(S);
    const name = `iSchool_${S.file}_${kind === 'zero' ? 'zero_submission_students' : 'student_projects'}_${rng}.csv`;
    let ok = true;
    try { ISC.download(name, ISC.csv(cols, rows)); } catch (err) { console.error(err); ok = false; }
    if (msg) msg.hidden = ok;
  });
});
