// Calculations. Every figure on the page comes from one of these.
// Each school gets the same set of calculations, on its own data and its own date filter.
// Royalty School: datasets students / submissions / validation, ids unprefixed, filters start / end / gran.
// Alpha School:   datasets alpha_*, ids prefixed a_, filters a_start / a_end / a_gran.
window.ISC_SCHOOLS = {
  r: { key: 'r', name: 'Royalty School', p: '', start: 'start', end: 'end', gran: 'gran', students: 'students', submissions: 'submissions', validation: 'validation', file: 'Royalty' },
  a: { key: 'a', name: 'Alpha School', p: 'a_', start: 'a_start', end: 'a_end', gran: 'a_gran', students: 'alpha_students', submissions: 'alpha_submissions', validation: 'alpha_validation', file: 'Alpha' },
  c: { key: 'c', name: 'Cardiff School', p: 'c_', start: 'c_start', end: 'c_end', gran: 'c_gran', students: 'cardiff_students', submissions: 'cardiff_submissions', validation: 'cardiff_validation', file: 'Cardiff' },
  q: { key: 'q', name: 'EL Quds School', p: 'q_', start: 'q_start', end: 'q_end', gran: 'q_gran', students: 'quds_students', submissions: 'quds_submissions', validation: 'quds_validation', file: 'EL_Quds' },
  m: { key: 'm', name: 'Mansoura College', p: 'm_', start: 'm_start', end: 'm_end', gran: 'm_gran', students: 'mansoura_students', submissions: 'mansoura_submissions', validation: 'mansoura_validation', file: 'Mansoura_College' },
  b: { key: 'b', name: 'Blue Sky School', p: 'b_', start: 'b_start', end: 'b_end', gran: 'b_gran', students: 'bluesky_students', submissions: 'bluesky_submissions', validation: 'bluesky_validation', file: 'Blue_Sky' },
  v: { key: 'v', name: 'Victoria School', p: 'v_', start: 'v_start', end: 'v_end', gran: 'v_gran', students: 'victoria_students', submissions: 'victoria_submissions', validation: 'victoria_validation', file: 'Victoria' },
  g: { key: 'g', name: 'The Globe School', p: 'g_', start: 'g_start', end: 'g_end', gran: 'g_gran', students: 'globe_students', submissions: 'globe_submissions', validation: 'globe_validation', file: 'The_Globe' },
  h: { key: 'h', name: 'ADH Schools', p: 'h_', start: 'h_start', end: 'h_end', gran: 'h_gran', students: 'adh_students', submissions: 'adh_submissions', validation: 'adh_validation', file: 'ADH_Schools' },
};

function iscSchoolCalcs(S) {
  dash.calc(S.p + 'student_stats', {
    title: S.name + ': students, projects in selected dates',
    description: 'Every roster student, with valid projects counted inside the selected dates.',
    inputs: [S.students, S.submissions],
    fn: (students, submissions) => {
      const p = dash.params(), s = p[S.start] || '', e = p[S.end] || '';
      const inRange = (d) => (!s || d >= s) && (!e || d <= e);
      const per = new Map();
      for (const r of submissions) {
        if (r.record_status !== 'Valid') continue;
        let o = per.get(r.student_id);
        if (!o) { o = { n: 0, all: 0, first: '', last: '' }; per.set(r.student_id, o); }
        o.all += 1;
        if (!inRange(r.submit_date)) continue;
        o.n += 1;
        if (!o.first || r.submit_date < o.first) o.first = r.submit_date;
        if (!o.last || r.submit_date > o.last) o.last = r.submit_date;
      }
      const gradeNo = (g) => Number(String(g).replace(/\D/g, '')) || 0;
      const rows = students.map((st) => {
        const o = per.get(st.student_id) || { n: 0, all: 0, first: '', last: '' };
        return {
          student_id: st.student_id, student_name: st.student_name, grade: st.grade, class: st.class,
          projects: o.n, first_submission: o.first || null, latest_submission: o.last || null,
          status: o.n === 0 ? 'No Submission' : o.n === 1 ? 'One Submission' : 'Multiple Submissions',
          activity: o.n > 0 ? 'Submitted in selected dates' : o.all > 0 ? 'Submitted outside selected dates only' : 'Never submitted',
          all_time_projects: o.all,
          alternate_id: st.alternate_id || '',
          on_platform: st.on_platform || '',
        };
      });
      rows.sort((a, b) => b.projects - a.projects || gradeNo(a.grade) - gradeNo(b.grade) || a.student_name.localeCompare(b.student_name));
      return rows;
    },
  });

  dash.calc(S.p + 'kpis', {
    title: S.name + ': headline KPIs (selected dates)',
    description: 'Totals, rates and the submission date range for the selected dates.',
    inputs: [S.p + 'student_stats', S.submissions],
    fn: (stats, submissions) => {
      const p = dash.params(), s = p[S.start] || '', e = p[S.end] || '';
      const valid = submissions.filter((r) => r.record_status === 'Valid' && (!s || r.submit_date >= s) && (!e || r.submit_date <= e));
      const allDates = submissions.filter((r) => r.record_status === 'Valid').map((r) => r.submit_date).sort();
      const dates = valid.map((r) => r.submit_date).sort();
      const r1 = (x) => Math.round(x * 10) / 10, r2 = (x) => Math.round(x * 100) / 100;
      const registered = stats.length;
      const submitters = stats.filter((r) => r.projects > 0).length;
      const zero = registered - submitters;
      const never = stats.filter((r) => r.all_time_projects === 0).length;
      const maxP = stats.reduce((m, r) => Math.max(m, r.projects), 0);
      const earliest = dates[0] || null, latest = dates[dates.length - 1] || null;
      const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1;
      return [{
        registered, projects: valid.length, submitters, zero,
        rate: registered ? r1(submitters / registered * 100) : 0,
        zero_pct: registered ? r1(zero / registered * 100) : 0,
        avg: registered ? r2(valid.length / registered) : 0,
        avg_submitter: submitters ? r2(valid.length / submitters) : 0,
        max_projects: maxP,
        max_students: maxP > 0 ? stats.filter((r) => r.projects === maxP).length : 0,
        multi: stats.filter((r) => r.projects > 1).length,
        one: stats.filter((r) => r.projects === 1).length,
        never, outside_only: zero - never,
        earliest, latest,
        period_days: earliest ? days(earliest, latest) : 0,
        active_days: new Set(dates).size,
        range_start: s || allDates[0] || null,
        range_end: e || allDates[allDates.length - 1] || null,
      }];
    },
  });

  dash.calc(S.p + 'grade_stats', {
    title: S.name + ': grade scorecard (selected dates)',
    description: 'Registered, submitting and zero-submission students per roster grade.',
    inputs: [S.p + 'student_stats'],
    fn: (stats) => {
      const by = new Map();
      for (const r of stats) {
        let g = by.get(r.grade);
        if (!g) { g = { grade: r.grade, registered: 0, submitted: 0, zero: 0, projects: 0 }; by.set(r.grade, g); }
        g.registered += 1; g.projects += r.projects;
        if (r.projects > 0) g.submitted += 1; else g.zero += 1;
      }
      const n = (g) => Number(String(g).replace(/\D/g, '')) || 0;
      return [...by.values()]
        .map((g) => ({ ...g, rate: g.registered ? Math.round(g.submitted / g.registered * 1000) / 10 : 0 }))
        .sort((a, b) => n(a.grade) - n(b.grade));
    },
  });

  dash.calc(S.p + 'status_dist', {
    title: S.name + ': submission status distribution',
    description: 'Students with no, one or multiple projects in the selected dates.',
    inputs: [S.p + 'student_stats'],
    fn: (stats) => {
      const order = ['No Submission', 'One Submission', 'Multiple Submissions'];
      const total = stats.length;
      return order.map((status) => {
        const students = stats.filter((r) => r.status === status).length;
        return { status, students, pct: total ? Math.round(students / total * 1000) / 10 : 0 };
      });
    },
  });

  dash.calc(S.p + 'frequency', {
    title: S.name + ': students by number of projects',
    description: 'How many students submitted 0, 1, 2, 3, 4 or 5+ projects in the selected dates.',
    inputs: [S.p + 'student_stats'],
    fn: (stats) => {
      const buckets = ['0', '1', '2', '3', '4', '5+'];
      const total = stats.length;
      return buckets.map((bucket, i) => {
        const students = stats.filter((r) => (i === 5 ? r.projects >= 5 : r.projects === i)).length;
        return { bucket, students, pct: total ? Math.round(students / total * 1000) / 10 : 0 };
      });
    },
  });

  dash.calc(S.p + 'timeline', {
    title: S.name + ': submissions per period',
    description: 'Projects and unique students per day, week (Sunday start) or month in the selected dates.',
    inputs: [S.submissions],
    fn: (submissions) => {
      const p = dash.params(), s = p[S.start] || '', e = p[S.end] || '', gran = p[S.gran] || 'week';
      const valid = submissions.filter((r) => r.record_status === 'Valid' && (!s || r.submit_date >= s) && (!e || r.submit_date <= e));
      if (!valid.length) return [];
      const ds = valid.map((r) => r.submit_date).sort();
      const lo = ds[0], hi = ds[ds.length - 1];
      const key = (d) => {
        if (gran === 'day') return d;
        if (gran === 'month') return d.slice(0, 7) + '-01';
        const t = new Date(d + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() - t.getUTCDay());
        return t.toISOString().slice(0, 10);
      };
      const keys = [];
      for (let t = new Date(lo + 'T00:00:00Z'); t <= new Date(hi + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + 1)) {
        const k = key(t.toISOString().slice(0, 10));
        if (keys[keys.length - 1] !== k) keys.push(k);
      }
      const agg = new Map(keys.map((k) => [k, { projects: 0, ids: new Set() }]));
      for (const r of valid) { const a = agg.get(key(r.submit_date)); if (a) { a.projects += 1; a.ids.add(r.student_id); } }
      return keys.map((k) => ({ period: k, projects: agg.get(k).projects, students: agg.get(k).ids.size, granularity: gran }));
    },
  });

  dash.calc(S.p + 'insights', {
    title: S.name + ': executive insight figures',
    description: 'Leading and lagging grades, high activity and peak periods for the selected dates.',
    inputs: [S.p + 'kpis', S.p + 'grade_stats', S.p + 'student_stats', S.submissions],
    fn: (kpis, grades, stats, submissions) => {
      const k = kpis[0] || {};
      const p = dash.params(), s = p[S.start] || '', e = p[S.end] || '';
      const valid = submissions.filter((r) => r.record_status === 'Valid' && (!s || r.submit_date >= s) && (!e || r.submit_date <= e));
      const r1 = (x) => Math.round(x * 10) / 10;
      const byRate = [...grades].sort((a, b) => b.rate - a.rate || b.submitted - a.submitted);
      const top = byRate[0] || {}, top2 = byRate[1] || {};
      const low = [...byRate].reverse();
      const low3 = low.slice(0, 3);
      const low3Zero = low3.reduce((t, g) => t + g.zero, 0);
      const low1Zero = low3[0] ? low3[0].zero : 0;
      const zeroReissued = stats.filter((r) => r.projects === 0 && r.alternate_id).length;
      const high = stats.filter((r) => r.projects >= 5);
      const hg = new Map(); for (const r of high) hg.set(r.grade, (hg.get(r.grade) || 0) + 1);
      const hTop = [...hg.entries()].sort((a, b) => b[1] - a[1])[0] || ['—', 0];
      const perDay = new Map(); for (const r of valid) perDay.set(r.submit_date, (perDay.get(r.submit_date) || 0) + 1);
      const peak = [...perDay.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0] || [null, 0];
      const perMonth = new Map(); for (const r of valid) { const m = r.submit_date.slice(0, 7); perMonth.set(m, (perMonth.get(m) || 0) + 1); }
      const bm = [...perMonth.entries()].sort((a, b) => b[1] - a[1])[0] || [null, 0];
      const monthName = bm[0] ? new Date(bm[0] + '-01T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : '—';
      const noSub = grades.filter((g) => g.submitted === 0).map((g) => g.grade);
      const total = valid.length;
      const level = k.rate >= 75 ? 'high' : k.rate >= 50 ? 'moderate' : 'low';
      return [{
        engagement_level: level,
        top_grade: top.grade || '—', top_rate: top.rate ?? 0,
        top2_grade: top2.grade || '—', top2_rate: top2.rate ?? 0,
        top2_projects: (top.projects || 0) + (top2.projects || 0),
        top2_project_share: total ? r1(((top.projects || 0) + (top2.projects || 0)) / total * 100) : 0,
        low_grade: low3[0]?.grade || '—', low_rate: low3[0]?.rate ?? 0,
        low2_grade: low3[1]?.grade || '—', low2_rate: low3[1]?.rate ?? 0,
        low3_grade: low3[2]?.grade || '—', low3_rate: low3[2]?.rate ?? 0,
        low3_list: low3.map((g) => g.grade).join(', '),
        low3_zero: low3Zero,
        low3_zero_share: k.zero ? r1(low3Zero / k.zero * 100) : 0,
        low1_zero: low1Zero, low1_zero_share: k.zero ? r1(low1Zero / k.zero * 100) : 0,
        zero_reissued: zeroReissued,
        zero_no_platform: stats.filter((r) => r.projects === 0 && r.on_platform === 'No').length,
        no_sub_grades: noSub.length ? noSub.join(', ') : 'none',
        no_sub_count: noSub.length,
        high_activity: high.length, high_activity_grade: hTop[0], high_activity_top_n: hTop[1],
        peak_day: peak[0], peak_day_projects: peak[1], peak_day_share: total ? r1(peak[1] / total * 100) : 0,
        busiest_month: monthName, busiest_month_projects: bm[1], busiest_month_share: total ? r1(bm[1] / total * 100) : 0,
      }];
    },
  });

  dash.calc(S.p + 'validation_summary', {
    title: S.name + ': data validation summary (all dates)',
    description: 'Matching and duplicate counts across the full submissions file.',
    inputs: [S.students, S.submissions, S.validation],
    fn: (students, submissions, validation) => {
      const ids = new Set(students.map((r) => r.student_id));
      const valid = submissions.filter((r) => r.record_status === 'Valid');
      const matched = new Set(valid.map((r) => r.student_id)).size;
      const byId = submissions.filter((r) => r.match_method === 'Student ID').length;
      return [{
        registered: ids.size,
        matched_students: matched,
        zero_all_time: ids.size - matched,
        total_records: submissions.length,
        valid_records: valid.length,
        duplicate_records: submissions.filter((r) => r.record_status === 'Duplicate').length,
        unmatched_records: submissions.filter((r) => r.record_status === 'Unmatched').length,
        id_match_rate: submissions.length ? Math.round(byId / submissions.length * 1000) / 10 : 0,
        review_items: validation.filter((v) => v.severity === 'Review').reduce((t, v) => t + Number(v.count), 0),
      }];
    },
  });

  dash.calc(S.p + 'reconcile', {
    title: S.name + ': reconciliation checks',
    description: 'Totals that must agree with each other for the selected dates.',
    inputs: [S.students, S.submissions, S.p + 'student_stats', S.p + 'grade_stats', S.p + 'kpis'],
    fn: (students, submissions, stats, grades, kpis) => {
      const k = kpis[0] || {};
      const sum = (a, f) => a.reduce((t, r) => t + Number(r[f] || 0), 0);
      const uniq = new Set(students.map((r) => r.student_id)).size;
      const rows = [
        ['Registered students = unique roster Student IDs', uniq, k.registered],
        ['Every registered student appears in the student table', uniq, stats.length],
        ['No Student ID repeated in the student table', stats.length, new Set(stats.map((r) => r.student_id)).size],
        ['Students who submitted + 0-project students = registered', k.registered, k.submitters + k.zero],
        ['Sum of student project counts = total projects', k.projects, sum(stats, 'projects')],
        ['Grade registered totals = registered students', k.registered, sum(grades, 'registered')],
        ['Grade submitting totals = students who submitted', k.submitters, sum(grades, 'submitted')],
        ['Grade 0-project totals = 0-project students', k.zero, sum(grades, 'zero')],
        ['Grade project totals = total projects', k.projects, sum(grades, 'projects')],
        ['Valid + duplicate + unmatched = records in file', submissions.length,
          submissions.filter((r) => ['Valid', 'Duplicate', 'Unmatched'].includes(r.record_status)).length],
      ];
      return rows.map(([check, expected, actual]) => ({ check, expected, actual, result: expected === actual ? 'Pass' : 'Fail' }));
    },
  });
}

iscSchoolCalcs(window.ISC_SCHOOLS.r);
iscSchoolCalcs(window.ISC_SCHOOLS.a);
iscSchoolCalcs(window.ISC_SCHOOLS.c);
iscSchoolCalcs(window.ISC_SCHOOLS.q);
iscSchoolCalcs(window.ISC_SCHOOLS.m);
iscSchoolCalcs(window.ISC_SCHOOLS.b);
iscSchoolCalcs(window.ISC_SCHOOLS.v);
iscSchoolCalcs(window.ISC_SCHOOLS.g);
iscSchoolCalcs(window.ISC_SCHOOLS.h);

// ---- School comparison: same definitions, aggregates only, one shared date filter ----------------
// cmp_start / cmp_end ('' = open) apply to every school at once, so the period compared is the same.
// Inputs are each school's roster then submissions, in ISC_SCHOOLS order (Royalty, Alpha, Cardiff, EL Quds, Mansoura College, Blue Sky, Victoria, The Globe, ADH Schools).
const ISC_CMP_INPUTS = Object.values(window.ISC_SCHOOLS).flatMap((S) => [S.students, S.submissions]);
const ISC_CMP_NAMES = Object.values(window.ISC_SCHOOLS).map((S) => S.name);
dash.calc('cmp_schools', {
  title: 'School comparison (comparison dates)',
  description: 'Each school measured separately on its own roster and submissions, over the comparison dates, then set side by side.',
  inputs: ISC_CMP_INPUTS,
  fn: (...rosterThenSubmissionsPerSchool) => {
    const p = dash.params(), s = p.cmp_start || '', e = p.cmp_end || '';
    const measure = (school, students, submissions) => {
      const ids = new Set(students.map((r) => r.student_id));
      const valid = submissions.filter((r) => r.record_status === 'Valid' && ids.has(r.student_id) && (!s || r.submit_date >= s) && (!e || r.submit_date <= e));
      const per = new Map(); for (const r of valid) per.set(r.student_id, (per.get(r.student_id) || 0) + 1);
      const reg = ids.size, sub = per.size, multi = [...per.values()].filter((n) => n > 1).length;
      const dates = valid.map((r) => r.submit_date).sort();
      const pct = (a, b) => (b ? Math.round(a / b * 1000) / 10 : 0);
      return {
        school, registered: reg, projects: valid.length, submitters: sub, zero: reg - sub,
        coverage: pct(sub, reg), zero_rate: pct(reg - sub, reg), multi, multi_rate: pct(multi, reg),
        avg: reg ? Math.round(valid.length / reg * 100) / 100 : 0,
        avg_submitter: sub ? Math.round(valid.length / sub * 100) / 100 : 0,
        max_projects: Math.max(0, ...per.values()),
        grades: new Set(students.map((r) => r.grade)).size,
        earliest: dates[0] || null, latest: dates[dates.length - 1] || null,
      };
    };
    return ISC_CMP_NAMES.map((name, i) => measure(name, rosterThenSubmissionsPerSchool[2 * i], rosterThenSubmissionsPerSchool[2 * i + 1]));
  },
});

dash.calc('cmp_grades', {
  title: 'Grade submission rates by school (comparison dates)',
  description: 'Submission rate per roster grade, each school on its own data, over the comparison dates.',
  inputs: ISC_CMP_INPUTS,
  fn: (...rosterThenSubmissionsPerSchool) => {
    const p = dash.params(), s = p.cmp_start || '', e = p.cmp_end || '';
    const rows = [];
    const add = (school, students, submissions) => {
      const done = new Set(submissions.filter((r) => r.record_status === 'Valid' && (!s || r.submit_date >= s) && (!e || r.submit_date <= e)).map((r) => r.student_id));
      const by = new Map();
      for (const st of students) {
        const g = by.get(st.grade) || { registered: 0, submitted: 0 };
        g.registered += 1; if (done.has(st.student_id)) g.submitted += 1;
        by.set(st.grade, g);
      }
      for (const [grade, g] of by) rows.push({ key: school + '|' + grade, school, grade, registered: g.registered, submitted: g.submitted, rate: Math.round(g.submitted / g.registered * 1000) / 10 });
    };
    ISC_CMP_NAMES.forEach((name, i) => add(name, rosterThenSubmissionsPerSchool[2 * i], rosterThenSubmissionsPerSchool[2 * i + 1]));
    const n = (g) => Number(String(g).replace(/\D/g, '')) || 0;
    return rows.sort((a, b) => n(a.grade) - n(b.grade));
  },
});

dash.calc('cmp_insights', {
  title: 'School comparison highlights',
  description: 'Which school leads on each comparison measure, the comparison period and the common period of all schools.',
  inputs: ['cmp_schools', 'cmp_grades', ...Object.values(window.ISC_SCHOOLS).map((S) => S.submissions)],
  fn: (schools, grades, ...submissionsPerSchool) => {
    if (schools.length < 2) return [];
    const p = dash.params();
    const top = (f, dir = 1) => [...schools].sort((a, b) => dir * (b[f] - a[f]))[0];
    const rate = top('coverage'), rateLow = top('coverage', -1), zero = top('zero_rate', -1), vol = top('projects'), avg = top('avg'), multi = top('multi_rate');
    const spans = submissionsPerSchool.map((subs) => {
      const d = subs.filter((r) => r.record_status === 'Valid').map((r) => r.submit_date).sort();
      return [d[0], d[d.length - 1]];
    });
    const overlapStart = spans.map((x) => x[0]).sort().pop(), overlapEnd = spans.map((x) => x[1]).sort()[0];
    const allStart = spans.map((x) => x[0]).sort()[0], allEnd = spans.map((x) => x[1]).sort().pop();
    const byGrade = new Map(); for (const g of grades) { const a = byGrade.get(g.grade) || []; a.push(g); byGrade.set(g.grade, a); }
    const shared = [...byGrade.entries()].filter(([, a]) => a.length >= 2);
    let gap = { grade: '—', diff: 0, hi: '—', lo: '—' };
    for (const [grade, a] of shared) {
      const s = [...a].sort((x, y) => y.rate - x.rate), d = Math.round((s[0].rate - s[s.length - 1].rate) * 10) / 10;
      if (d > gap.diff) gap = { grade, diff: d, hi: s[0].school, lo: s[s.length - 1].school };
    }
    const totalProjects = schools.reduce((t, x) => t + x.projects, 0);
    const byZero = [...schools].sort((a, b) => b.zero - a.zero), totalZero = schools.reduce((t, x) => t + x.zero, 0);
    return [{
      range_start: p.cmp_start || allStart, range_end: p.cmp_end || allEnd, overlap_start: overlapStart, overlap_end: overlapEnd,
      rate_leader: rate.school, rate_leader_val: rate.coverage, rate_last: rateLow.school, rate_last_val: rateLow.coverage,
      zero_best: zero.school, zero_best_val: zero.zero_rate,
      volume_leader: vol.school, volume_val: vol.projects, volume_share: totalProjects ? Math.round(vol.projects / totalProjects * 1000) / 10 : 0,
      avg_leader: avg.school, avg_leader_val: avg.avg, multi_leader: multi.school, multi_leader_val: multi.multi_rate,
      largest_school: top('registered').school, largest_val: top('registered').registered, smallest_school: top('registered', -1).school, smallest_val: top('registered', -1).registered,
      widest_grade: gap.grade, widest_gap: gap.diff, widest_hi: gap.hi, widest_lo: gap.lo, shared_grades: shared.length,
      zero_total_r: schools[0].zero, zero_total_a: schools[1].zero, zero_total_c: schools[2].zero, zero_total_q: schools[3] ? schools[3].zero : 0, zero_total_m: schools[4] ? schools[4].zero : 0, zero_total_b: schools[5] ? schools[5].zero : 0, zero_total_v: schools[6] ? schools[6].zero : 0, zero_total_g: schools[7] ? schools[7].zero : 0, zero_total_h: schools[8] ? schools[8].zero : 0,
      zero_total_all: schools.reduce((t, x) => t + x.zero, 0),
      intervene_1: byZero[0].school, intervene_1_n: byZero[0].zero, intervene_1_rate: byZero[0].zero_rate,
      intervene_2: byZero[1].school, intervene_2_n: byZero[1].zero, intervene_2_rate: byZero[1].zero_rate,
      intervene_share: totalZero ? Math.round((byZero[0].zero + byZero[1].zero) / totalZero * 1000) / 10 : 0,
      school_count: schools.length,
    }];
  },
});
