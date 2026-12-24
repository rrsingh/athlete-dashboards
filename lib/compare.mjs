// Checks the coming weeks of a plan, and puts the plans of several coaching sources next to each other.
// Used by the "Plan check" tab, which is called "Compare plans" when there are two or more sources.
// The thresholds below are this template's own rules of thumb, not values from a coach or an app. The page says so.
export const RULES = {
  hardPerHour: 70,  // a session counts as hard from this much load per hour (about 84% of threshold effort) ...
  hardMinMin: 30,   // ... when it lasts at least this many minutes
  hardLoad: 150,    // a long session counts as hard from this total load
  bigWeek: 1.3,     // a week is flagged above this multiple of the load that holds current fitness
  weeks: 4,         // weeks shown, starting with the current one
  ctlDays: 42,      // time constant of the usual fitness (CTL) model
  minHistory: 120,  // days of sessions needed before fitness is estimated from them
};
const DAY = 864e5, ms = (s) => Date.parse(s + "T00:00:00Z"), add = (s, n) => new Date(ms(s) + n * DAY).toISOString().slice(0, 10);
const gap = (a, b) => Math.round((ms(b) - ms(a)) / DAY), monday = (s) => add(s, -((new Date(ms(s)).getUTCDay() + 6) % 7));

// The effort of one session. A value from the source wins. Without one it is estimated from load and time.
// That only works for endurance sports: load says little about how heavy a gym session is. Everything else,
// and any session without a load, stays unknown (null): it is then never part of a clash.
export function effortOf({ sport, intensity, min, load }) {
  if (sport === "Rest") return { effort: "rest", guess: false };
  if (intensity) return { effort: intensity, guess: false };
  if (load == null || !["Ride", "Run", "Swim"].includes(sport)) return { effort: null, guess: false };
  if (load >= RULES.hardLoad) return { effort: "hard", guess: true };
  if (!min) return { effort: null, guess: false };
  return { effort: min >= RULES.hardMinMin && load / (min / 60) >= RULES.hardPerHour ? "hard" : "easy", guess: true };
}

// Fitness (CTL) from the athlete's own sessions, for when no app supplied it. Sessions that are missing from the
// list make it too low, so the page calls it an estimate. acts: { d, load }.
export function estimateFitness(acts, today) {
  const l = acts.filter((a) => a.d <= today), first = l.reduce((a, s) => (s.d < a ? s.d : a), today);
  if (gap(first, today) < RULES.minHistory || l.filter((a) => a.load != null).length < l.length * 0.9) return null;
  const by = {}; for (const a of l) by[a.d] = (by[a.d] || 0) + (a.load || 0);
  const end = by[today] != null ? today : add(today, -1); // today is not over while nothing is logged
  let ctl = 0;
  for (let d = first; d <= end; d = add(d, 1)) ctl += ((by[d] || 0) - ctl) / RULES.ctlDays;
  return { d: end, ctl: Math.round(ctl * 10) / 10, estimate: true };
}

// plan: every planned session, with `source`. sources: names in display order. fitness: { d, ctl, estimate } or null.
export function comparePlans({ plan, sources, main, today, fitness }) {
  if (!sources.length) return null;
  const wk0 = monday(today), all = plan.filter((s) => s.status !== "skipped" && s.d >= wk0).map((s) => ({ ...s, ...effortOf(s) }));
  if (!all.length) return null;
  const last = all.reduce((a, s) => (s.d > a ? s.d : a), today), nW = Math.min(RULES.weeks, Math.floor(gap(wk0, last) / 7) + 1);
  const end = add(wk0, 7 * nW - 1), shown = all.filter((s) => s.d <= end), hold = fitness ? Math.round(fitness.ctl * 7) : null;
  const of = (source, d) => shown.filter((s) => s.source === source && s.d === d);
  const hardOn = (source, d) => of(source, d).find((s) => s.effort === "hard");

  const weeks = Array.from({ length: nW }, (_, i) => {
    const from = add(wk0, 7 * i), to = add(from, 6);
    return { from, to, totals: sources.map((source) => {
      const l = shown.filter((s) => s.source === source && s.d >= from && s.d <= to && s.sport !== "Rest"), loads = l.filter((s) => s.load != null);
      return { source, n: l.length, min: l.reduce((a, s) => a + (s.min || 0), 0), load: loads.length ? loads.reduce((a, s) => a + s.load, 0) : null, noLoad: l.length - loads.length, hard: l.filter((s) => s.effort === "hard").length };
    }) };
  });

  const clashes = [], flag = (kind, dates, who, text) => clashes.push({ kind, dates, sources: who, text });
  for (let d = today; d <= end; d = add(d, 1)) {
    const prev = add(d, -1);
    const hard = sources.filter((s) => hardOn(s, d)), before = sources.filter((s) => hardOn(s, prev));
    for (const s of hard) if (before.includes(s)) flag("row", [prev, d], [s], `${s} has two hard days in a row.`);
    // only a problem when sessions from both are mixed, so it is worded that way
    for (const a of before) for (const b of hard) if (a !== b && !before.includes(b) && !hard.includes(a)) flag("mix", [prev, d], [a, b], `Hard with ${a}, then hard with ${b} the next day. Avoid doing both.`);
    for (const s of hard) if (of(s, d).filter((x) => x.effort === "hard").length > 1) flag("double", [d], [s], `${s} has two hard sessions on one day.`);
    if (hard.length > 1) flag("double", [d], hard, `${hard.join(" and ")} both have a hard session. Do one, not both.`);
    const soft = sources.filter((s) => { const l = of(s, d); return l.length && l.every((x) => x.effort === "rest" || x.effort === "easy"); });
    for (const a of hard) for (const b of soft) flag("differ", [d], [a, b], `${a} says hard, ${b} says ${of(b, d).every((x) => x.effort === "rest") ? "rest" : "easy"}.`);
  }
  if (hold) for (const w of weeks) for (const t of w.totals) if (t.load > hold * RULES.bigWeek && w.to >= today) flag("big", [w.from, w.to], [t.source], `${t.source} plans ${t.load} load, ${Math.round((t.load / hold - 1) * 100)}% above what holds your fitness.`);
  clashes.sort((a, b) => a.dates[0].localeCompare(b.dates[0]));

  // Where fitness would end if only this source were followed, to the last day it has stored.
  const outlook = sources.map((source) => {
    const l = shown.filter((s) => s.source === source), to = l.reduce((a, s) => (s.d > a ? s.d : a), "");
    const noLoad = !!fitness && l.some((s) => s.d > fitness.d && s.sport !== "Rest" && s.load == null);
    if (!fitness || !to || to <= fitness.d || noLoad) return { source, to: to || null, ctl: null, noLoad };
    let ctl = fitness.ctl;
    for (let d = add(fitness.d, 1); d <= to; d = add(d, 1)) ctl += (of(source, d).reduce((a, s) => a + (s.load || 0), 0) - ctl) / RULES.ctlDays;
    return { source, to, ctl: Math.round(ctl * 10) / 10, noLoad };
  });
  const ahead = shown.filter((s) => s.d >= today && s.sport !== "Rest"), unrated = ahead.filter((s) => s.effort == null).length;
  return { sources, main, unrated, unchecked: unrated > 0 && unrated === ahead.length, from: wk0, to: end, hold, fitness, weeks, clashes, outlook, sessions: shown, rules: RULES };
}
