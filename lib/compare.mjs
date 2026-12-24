// Checks the coming weeks of a plan, and puts the plans of several coaching sources next to each other.
// Used by the "Plan check" tab, which is called "Compare plans" when there are two or more sources.
// The thresholds below are this template's own rules of thumb, not values from a coach or an app. The page says so.
export const RULES = {
  hardPerHour: 70,  // a session counts as hard from this much load per hour (about 84% of threshold effort) ...
  moderatePerHour: 50, // from this much load per hour it counts as moderate, below it as easy
  hardMinMin: 30,   // ... when it lasts at least this many minutes
  hardLoad: 150,    // a long session counts as hard from this total load
  hardRpe: 7,       // a finished session was hard when the athlete rated it this high out of 10 ...
  moderateRpe: 5,   // ... and moderate from here
  recentDays: 7,    // finished sessions shown with their feedback
  bigWeek: 1.3,     // a week is flagged above this multiple of the load that holds current fitness
  weeks: 4,         // weeks shown, starting with the current one
  ctlDays: 42,      // time constant of the usual fitness (CTL) model
  minHistory: 120,  // days of sessions needed before fitness is estimated from them
};
const ENDURANCE = ["Ride", "Run", "Swim"];
const DAY = 864e5, ms = (s) => Date.parse(s + "T00:00:00Z"), add = (s, n) => new Date(ms(s) + n * DAY).toISOString().slice(0, 10);
const gap = (a, b) => Math.round((ms(b) - ms(a)) / DAY), monday = (s) => add(s, -((new Date(ms(s)).getUTCDay() + 6) % 7));

// The effort of one session. A value from the source wins. Without one it is estimated from load and time.
// That only works for endurance sports: load says little about how heavy a gym session is. Everything else,
// and any session without a load, stays unknown (null): it is then never part of a clash.
export function effortOf({ sport, intensity, min, load }) {
  if (sport === "Rest") return { effort: "rest", guess: false };
  if (intensity) return { effort: intensity, guess: false };
  if (load == null || !ENDURANCE.includes(sport)) return { effort: null, guess: false };
  if (load >= RULES.hardLoad) return { effort: "hard", guess: true };
  if (!min) return { effort: null, guess: false };
  const perHour = load / (min / 60);
  return { effort: min >= RULES.hardMinMin && perHour >= RULES.hardPerHour ? "hard" : perHour >= RULES.moderatePerHour ? "moderate" : "easy", guess: true };
}

// How hard a finished session really was. The athlete's own rating (RPE) decides. Without one the same estimate is
// used, so a gym session that was not rated stays unknown.
export function feltEffort({ rpe, ...s }) {
  if (rpe != null) return { effort: rpe >= RULES.hardRpe ? "hard" : rpe >= RULES.moderateRpe ? "moderate" : "easy", guess: false };
  return effortOf({ ...s, intensity: null });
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

// done: finished sessions, { d, sport, name, min, load, rpe, feel }. plan: every planned session, with `source`. sources: names in display order. fitness: { d, ctl, estimate } or null.
export function comparePlans({ plan, sources, main, today, fitness, done = [] }) {
  if (!sources.length) return null;
  const wk0 = monday(today), all = plan.filter((s) => s.status !== "skipped" && s.d >= wk0).map((s) => ({ ...s, ...effortOf(s) }));
  if (!all.length) return null;
  // From here on a finished day is judged by what was done, not by what was planned.
  const did = done.filter((a) => a.d <= today && gap(a.d, today) < Math.max(RULES.recentDays, 8)).map((a) => ({ ...a, ...feltEffort(a) }));
  const used = new Set();
  for (const s of all) if (s.source === (main || sources[0]) && s.d <= today) {
    const a = did.find((x) => x.d === s.d && x.sport === s.sport && !used.has(x));
    if (a) { used.add(a); Object.assign(s, { effort: a.effort, guess: a.guess, rpe: a.rpe ?? null, felt: true }); }
  }
  const last = all.reduce((a, s) => (s.d > a ? s.d : a), today), nW = Math.min(RULES.weeks, Math.floor(gap(wk0, last) / 7) + 1);
  const end = add(wk0, 7 * nW - 1), shown = all.filter((s) => s.d <= end), hold = fitness ? Math.round(fitness.ctl * 7) : null;
  const of = (source, d) => shown.filter((s) => s.source === source && s.d === d);
  const open = (s) => s.d > today || (s.d === today && !s.felt && s.status !== "completed");
  const didHard = (d) => did.find((a) => a.d === d && a.effort === "hard");
  // Hard sessions still to come. A past day only counts when the plan says it was completed and nothing was logged.
  const hardOn = (source, d) => of(source, d).find((s) => s.effort === "hard" && (open(s) || (d < today && s.status === "completed" && !did.some((a) => a.d === d))));

  const weeks = Array.from({ length: nW }, (_, i) => {
    const from = add(wk0, 7 * i), to = add(from, 6);
    return { from, to, totals: sources.map((source) => {
      const l = shown.filter((s) => s.source === source && s.d >= from && s.d <= to && s.sport !== "Rest"), loads = l.filter((s) => s.load != null);
      return { source, n: l.length, min: l.reduce((a, s) => a + (s.min || 0), 0), load: loads.length ? loads.reduce((a, s) => a + s.load, 0) : null, noLoad: l.length - loads.length, hard: l.filter((s) => s.effort === "hard").length };
    }) };
  });

  const clashes = [], flag = (kind, dates, who, text) => clashes.push({ kind, dates, sources: who, text });
  for (let d = today; d <= end; d = add(d, 1)) {
    const prev = add(d, -1), was = didHard(prev);
    const hard = sources.filter((s) => hardOn(s, d)), before = was ? [] : sources.filter((s) => hardOn(s, prev));
    if (was) for (const s of hard) flag("after", [prev, d], [s], `${was.name} was hard${was.rpe != null ? `, you rated it ${was.rpe} of 10` : ""}. ${s} has a hard session the next day.`);
    for (const s of hard) if (before.includes(s)) flag("row", [prev, d], [s], `${s} has two hard days in a row.`);
    // only a problem when sessions from both are mixed, so it is worded that way
    for (const a of before) for (const b of hard) if (a !== b && !before.includes(b) && !hard.includes(a)) flag("mix", [prev, d], [a, b], `Hard with ${a}, then hard with ${b} the next day. Avoid doing both.`);
    for (const s of hard) if (of(s, d).filter((x) => x.effort === "hard" && open(x)).length > 1) flag("double", [d], [s], `${s} has two hard sessions on one day.`);
    if (hard.length > 1) flag("double", [d], hard, `${hard.join(" and ")} both have a hard session. Do one, not both.`);
    const soft = sources.filter((s) => { const l = of(s, d).filter(open); return l.length && l.every((x) => x.effort === "rest" || x.effort === "easy"); });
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
  const ahead = shown.filter((s) => open(s) && s.sport !== "Rest"), unrated = ahead.filter((s) => s.effort == null).length, unratedGym = ahead.filter((s) => s.effort == null && !ENDURANCE.includes(s.sport)).length;
  const recent = did.filter((a) => gap(a.d, today) < RULES.recentDays).sort((a, b) => b.d.localeCompare(a.d));
  return { sources, main, recent, unrated, unratedGym, unchecked: unrated > 0 && unrated === ahead.length, from: wk0, to: end, hold, fitness, weeks, clashes, outlook, sessions: shown, rules: RULES };
}
