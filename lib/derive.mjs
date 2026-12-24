// Turns the raw rows into what the dashboards draw. Nothing here invents a value:
// a missing field stays null, and the card or tab that needs it is left out.
import { secs, sportOf } from "./load.mjs";
import { comparePlans, estimateFitness } from "./compare.mjs";

const DAY = 864e5, ms = (s) => Date.parse(s + "T00:00:00Z"), iso = (t) => new Date(t).toISOString().slice(0, 10);
const add = (s, n) => iso(ms(s) + n * DAY), gap = (a, b) => Math.round((ms(b) - ms(a)) / DAY);
const monday = (s) => add(s, -((new Date(ms(s)).getUTCDay() + 6) % 7));
const r1 = (v) => Math.round(v * 10) / 10, sum = (a) => a.reduce((x, y) => x + (y || 0), 0);
const nn = (v) => (v == null ? null : v);

// Power bests, and the usual seven power zones as a share of FTP (Coggan). The last zone has no upper end.
export const BESTS = [["best_5s", "5 s"], ["best_1min", "1 min"], ["best_5min", "5 min"], ["best_20min", "20 min"], ["best_60min", "1 h"]];
const ZONES = [["Recovery", 0.55], ["Endurance", 0.75], ["Tempo", 0.9], ["Threshold", 1.05], ["VO2 max", 1.2], ["Anaerobic", 1.5], ["Sprint", null]];
const powerZones = (ftp) => ZONES.map(([name, k], i) => ({ z: "Z" + (i + 1), name, from: i ? Math.round(ftp * ZONES[i - 1][1]) + 1 : 0, to: k ? Math.round(ftp * k) : null }));
const pos = (v) => (v > 0 ? v : null), rnd = (v) => (v > 0 ? Math.round(v) : null);
const kmh = (km, min) => (km > 0 && min > 0 ? r1(km / (min / 60)) : null);
const ftpList = (p) => [...(p.ftp_history || [])].filter((f) => f.date <= p.pulled_at).sort((a, b) => a.date.localeCompare(b.date));
const ftpOn = (list, d) => list.findLast((f) => f.date <= d)?.watts ?? null;

export function deriveToday({ profile: p, activities, daily, stream }) {
  const today = p.pulled_at;
  const acts = activities.map((a) => { const sport = sportOf(a.sport); return { d: a.date, t: a.start_time || "", sport, name: a.name || sport, min: Math.round(a.minutes), minRaw: a.minutes, km: a.km ? Math.round(a.km * 100) / 100 : null, pace: sport === "Run" && a.km > 0 ? Math.round((a.minutes * 60) / a.km) : null, hr: nn(a.avg_hr), maxHr: nn(a.max_hr), load: a.load == null ? null : Math.round(a.load), elev: a.elevation_m == null ? null : Math.round(a.elevation_m), ...(sport === "Ride" ? { kmh: kmh(a.km, a.minutes), pw: rnd(a.avg_power), np: rnd(a.np), cad: rnd(a.avg_cadence), raw: a } : {}) }; })
    .sort((a, b) => (b.d + b.t).localeCompare(a.d + a.t));
  const days = [...daily].sort((a, b) => a.date.localeCompare(b.date)).filter((d) => gap(d.date, today) < 120).map((d) => ({
    d: d.date, ctl: nn(d.ctl), atl: nn(d.atl), tsb: nn(d.tsb), load: d.load == null ? null : Math.round(d.load), rhr: nn(d.rhr), hrv: nn(d.hrv), hrvB: nn(d.hrv_baseline), rhrB: nn(d.rhr_baseline),
    sl: nn(d.sleep_min), ss: nn(d.sleep_score), deep: nn(d.deep_min), rem: nn(d.rem_min), light: nn(d.light_min), awake: nn(d.awake_min), need: nn(d.sleep_need_min), debt: nn(d.sleep_debt_min),
    rec: d.readiness == null ? null : Math.round(d.readiness), verdict: d.verdict, steps: nn(d.steps), acwr: nn(d.acwr), stress: nn(d.stress), bbc: nn(d.battery_charged), bbd: nn(d.battery_drained), slSrc: d.sleep_source, hrvSrc: d.hrv_source, rhrSrc: d.rhr_source }));
  const loadBy = Object.fromEntries(days.map((d) => [d.d, d.load]));

  // weeks, Monday to Sunday
  const wk0 = monday(today), first = acts.length ? acts[acts.length - 1].d : today;
  const nWeeks = Math.min(14, Math.max(4, Math.floor(gap(monday(first), wk0) / 7) + 1));
  const weekOf = (wk) => {
    const l = acts.filter((a) => a.d >= wk && a.d <= add(wk, 6));
    const own = sum(l.map((a) => a.load)), daySum = sum(Array.from({ length: 7 }, (_, i) => loadBy[add(wk, i)]));
    return { wk, n: l.length, h: r1(sum(l.map((a) => a.minRaw)) / 60), km: Math.round(sum(l.map((a) => a.km))), load: Math.round(daySum || own) };
  };
  const weeks = Array.from({ length: nWeeks }, (_, i) => weekOf(add(wk0, -7 * (nWeeks - 1 - i))));

  // this calendar year, or the last one while the new one has only a few sessions
  const nY = (y) => acts.filter((a) => a.d.startsWith(y)).length, prev = String(+today.slice(0, 4) - 1);
  const yr = nY(today.slice(0, 4)) < 15 && nY(prev) > nY(today.slice(0, 4)) ? prev : today.slice(0, 4), yEnd = today < `${yr}-12-31` ? today : `${yr}-12-31`;
  const Y = acts.filter((a) => a.d.startsWith(yr)), yd = {}, months = Array(12).fill(0), sports = {};
  for (const a of Y) { yd[a.d] = (yd[a.d] || 0) + a.min; months[+a.d.slice(5, 7) - 1] += a.minRaw / 60; sports[a.sport] = (sports[a.sport] || 0) + a.minRaw / 60; }
  let streak = { len: 0 }, run = 0;
  for (let d = `${yr}-01-01`; d <= yEnd; d = add(d, 1)) { run = yd[d] ? run + 1 : 0; if (run > streak.len) streak = { len: run, start: add(d, 1 - run), end: d }; }
  const yWeeks = [...new Set(Y.map((a) => monday(a.d)))].map(weekOf);
  const runs = Y.filter((a) => a.sport === "Run" && a.km > 0).reverse();
  const longest = runs.reduce((a, r) => (!a || r.km > a.km ? r : a), null);
  const rides = Y.filter((a) => a.sport === "Ride" && a.km > 0).sort((a, b) => b.km - a.km);
  const dayMin = {}; for (const a of acts) dayMin[a.d] = (dayMin[a.d] || 0) + a.min;
  const year = { y: +yr, from: `${yr}-01-01`, to: yEnd, days: yd, months: months.map(r1), sports: Object.fromEntries(Object.entries(sports).map(([k, v]) => [k, r1(v)]).filter((x) => x[1] > 0)), totalH: r1(sum(months)), n: Y.length, runKm: Math.round(sum(runs.map((r) => r.km))), km: Math.round(sum(Y.map((a) => a.km))), activeDays: Object.keys(yd).length, streak,
    bigWeek: yWeeks.reduce((a, w) => (!a || w.h > a.h ? w : a), null), longest: longest && { d: longest.d, km: r1(longest.km), name: longest.name },
    main: (sports.Ride || 0) > (sports.Run || 0) ? "Ride" : "Run", rideKm: Math.round(sum(rides.map((r) => r.km))), nRides: rides.length, longRides: rides.slice(0, 6).map(slim),
    rideStars: rides.map((r) => [r.d, r.name, r.min, r.km, r.kmh, r.hr, r.load, r.elev, r.np || r.pw]).reverse() };
  const split90 = {};
  for (const a of acts) if (gap(a.d, today) < 90) split90[a.sport] = (split90[a.sport] || 0) + a.minRaw / 60;

  // races: the main one is flagged, otherwise the next one
  const goals = (p.goals || []).filter((g) => g.date >= today).sort((a, b) => a.date.localeCompare(b.date)).map((g) => ({ ...g, targetSec: secs(g.target), bestSec: secs(g.best), km: g.km || null }));
  const mi = goals.findIndex((g) => g.main); if (mi > 0) goals.unshift(...goals.splice(mi, 1));
  const raced = [...(p.races_done || [])].filter((r) => r.date <= today && r.result).sort((a, b) => b.date.localeCompare(a.date))[0] || null;
  let phases = (p.phases || []).map((x) => ({ ...x, stored: x.stored !== false }));
  if (!phases.length && goals.length) {
    const end = goals[0].date, n = Math.max(1, Math.ceil((gap(today, end) + 1) / 7)), cuts = [["Taper", 2], ["Sharpen", 3], ["Build", 6], ["Base", 1e3]];
    let to = end, left = n;
    for (const [name, w] of cuts) { if (left <= 0) break; const k = Math.min(left, w); let from = add(to, 1 - 7 * k); if (left - k <= 0) from = today; if (from < today) from = today; phases.unshift({ name, from, to, stored: false }); to = add(from, -1); left -= k; if (to < today) break; }
  }
  const allPlan = [...(p.plan || [])].sort((a, b) => a.date.localeCompare(b.date)).map((s) => ({ d: s.date, sport: sportOf(s.sport), title: s.title || sportOf(s.sport), min: nn(s.min), load: nn(s.load), status: s.status || "planned", source: s.source || null, intensity: s.intensity || null }));
  // With several coaching sources only the main one feeds the calendar and the totals. The rest is for comparison.
  const named = p.plan_sources || [], planSources = named.length ? named.map((s) => s.name) : [...new Set(allPlan.map((s) => s.source).filter(Boolean))];
  const mainSource = (named.find((s) => s.main) || {}).name || planSources[0] || null;
  const plan = allPlan.filter((s) => !mainSource || s.source === mainSource).map(({ source, intensity, ...s }) => s);
  const fit = [...days].reverse().find((d) => d.ctl != null);
  const fitness = fit ? { d: fit.d, ctl: fit.ctl, estimate: false } : estimateFitness(activities.map((a) => ({ d: a.date, load: a.load })), today);
  // a plan that names no source is checked as one plan
  const compare = comparePlans({ plan: planSources.length ? allPlan : allPlan.map((s) => ({ ...s, source: "Your plan" })), sources: planSources.length ? planSources : ["Your plan"], main: mainSource, today, fitness, done: activities.map((a) => ({ d: a.date, sport: sportOf(a.sport), name: a.name || sportOf(a.sport), min: a.minutes, load: a.load ?? null, rpe: a.rpe ?? null, feel: a.feel ?? null })) });

  const integrations = (p.integrations || []).map((i) => ({ ...i, id: String(i.id || i.name).toLowerCase(), name: i.name || i.id, what: i.what || "" }));
  const garmin = integrations.some((i) => i.id === "garmin");
  const src = p.activity_source || (garmin ? "Garmin" : integrations[0]?.name || "athletedata");
  return {
    pulledAt: today, via: p.data_source || "athletedata", demo: !!p.demo, tabs: p.tabs || null, athlete: { initials: (p.initials || (p.name || "ME").slice(0, 2)).toUpperCase() }, accent: p.accent || "#6B93FF",
    source: { name: src, garmin: garmin || /garmin/i.test(src), device: p.garmin_device || null },
    goals, raced, phases, plan, planSource: mainSource, compare, checklist: p.checklist || [], memory: (p.memory || []).filter((m) => m && m.t && ["goal", "pref", "note", "plan"].includes(m.k)),
    strength: strength(p.strength, today), nutrition: nutrition(p.nutrition, today), daily: days, weeks, year, dayMin: Object.fromEntries(Object.entries(dayMin).filter(([d]) => gap(d, today) < 45)), split90: Object.fromEntries(Object.entries(split90).map(([k, v]) => [k, r1(v)])),
    sessions: acts.filter((a) => gap(a.d, today) < 21).slice(0, 14).map(slim), last: acts[0] ? slim(acts[0]) : null, cycling: cycling(acts, p),
    thresholds: p.thresholds || {}, integrations, devices: p.devices || [], analyzer: analyze(stream, p, acts), runs: runs.map((r) => [r.d, r.name, r.min, r.km, r.pace, r.hr, r.load, r.elev]),
  };
}

const slim = ({ t, minRaw, maxHr, raw, ...a }) => a;

// Everything for the Cycling tab. Rides without a power meter count for distance, speed and cadence
// and are left out of every power number.
function cycling(acts, p) {
  const today = p.pulled_at, rides = acts.filter((a) => a.sport === "Ride");
  if (!rides.length) return null;
  const ftps = ftpList(p), ftp = ftps.at(-1) || null, wk = monday(today);
  const within = (n, skip = 0) => rides.filter((a) => { const g = gap(a.d, today); return g >= skip && g < skip + n; });
  const best = (list, k) => { const a = list.reduce((m, r) => (pos(r.raw[k]) && (!m || r.raw[k] > m.raw[k]) ? r : m), null); return a && { w: Math.round(a.raw[k]), d: a.d, name: a.name }; };
  // weighted by time, over the rides that have the value
  const mean = (list, k) => { const l = list.filter((a) => a[k] != null), t = sum(l.map((a) => a.minRaw)); return t ? sum(l.map((a) => a[k] * a.minRaw)) / t : null; };

  // FTP by week: the stored value, and an estimate of 95% of the best 20 minutes in the six weeks before
  const nW = Math.min(52, Math.max(1, gap(monday(rides.at(-1).d), wk) / 7 + 1));
  const ftpWeeks = Array.from({ length: nW }, (_, i) => {
    const s = add(wk, -7 * (nW - 1 - i)), e = add(s, 6) < today ? add(s, 6) : today, b = best(rides.filter((a) => a.d <= e && gap(a.d, e) < 42), "best_20min");
    return { wk: s, ftp: ftpOn(ftps, e), est: b && Math.round(b.w * 0.95) };
  });
  const before = ftpOn(ftps, add(today, -90));
  const now = within(90), prev = within(90, 90), z28 = within(28).filter((a) => a.raw.power_zones);
  const secsIn = z28.length ? z28.reduce((t, a) => a.raw.power_zones.split("|").map((v, i) => t[i] + Number(v)), Array(7).fill(0)).map(Math.round) : null;
  const curve = BESTS.map(([k, label]) => ({ label, now: best(now, k), prev: best(prev, k) }));
  const weeks = Array.from({ length: Math.min(12, nW) }, (_, i, n = Math.min(12, nW)) => {
    const s = add(wk, -7 * (n - 1 - i)), l = rides.filter((a) => a.d >= s && a.d <= add(s, 6)), t = l.filter((a) => a.km > 0), c = mean(l, "cad");
    return { wk: s, n: l.length, km: Math.round(sum(l.map((a) => a.km))), h: r1(sum(l.map((a) => a.minRaw)) / 60), elev: l.some((a) => a.elev != null) ? sum(l.map((a) => a.elev)) : null, cad: c && r1(c), kmh: kmh(sum(t.map((a) => a.km)), sum(t.map((a) => a.minRaw))) };
  });
  const c28 = mean(within(28), "cad"), m = within(28), mt = m.filter((a) => a.km > 0);
  return {
    ftp, ftpGain: ftp && before ? ftp.watts - before : null, est: ftpWeeks.at(-1).est, ftpWeeks: ftpWeeks.some((w) => w.ftp || w.est) ? ftpWeeks : null,
    curve: curve.some((c) => c.now) ? curve : null, zones: ftp ? powerZones(ftp.watts) : null, zoneSec: secsIn && sum(secsIn) ? secsIn : null, zoneRides: z28.length,
    cad28: c28 && Math.round(c28), weeks, m28: { n: m.length, km: Math.round(sum(m.map((a) => a.km))), h: r1(sum(m.map((a) => a.minRaw)) / 60), elev: sum(m.map((a) => a.elev)), kmh: kmh(sum(mt.map((a) => a.km)), sum(mt.map((a) => a.minRaw))) },
    n90: now.length, power90: now.filter((a) => a.pw || a.np).length,
    recent: rides.slice(0, 10).map((a) => { const f = ftpOn(ftps, a.d); return { ...slim(a), if: a.np && f ? Math.round((a.np / f) * 100) / 100 : null }; }),
  };
}

function strength(s, today) {
  const ses = (s?.sessions || []).filter((x) => x.date <= today).sort((a, b) => b.date.localeCompare(a.date));
  if (!ses.length) return null;
  const M = ["quads", "glutes", "hamstrings", "calves", "abs", "obliques", "lowerBack", "lats", "traps", "chest", "shoulders", "triceps", "biceps", "forearms"];
  const muscles = Object.fromEntries(M.map((m) => [m, 0])), sets = (e) => (e.sets || []).filter((x) => x[0] > 0);
  for (const x of ses) if (gap(x.date, today) < 28) for (const e of x.exercises || []) for (const m of new Set(e.muscles || [])) if (m in muscles) muscles[m] += sets(e).length;
  const vol = (x) => sum((x.exercises || []).flatMap((e) => sets(e).map(([r, kg]) => r * (kg || 0))));
  const wk = monday(today), W = (n) => Array.from({ length: n }, (_, i) => add(wk, -7 * (n - 1 - i)));
  const volWeeks = W(8), ormWeeks = W(12), inW = (x, w) => x.date >= w && x.date <= add(w, 6);
  const count = {}; for (const x of ses) for (const e of x.exercises || []) if (sets(e).some(([r, kg]) => kg > 0 && r <= 12)) count[e.name] = (count[e.name] || 0) + 1;
  // estimated 1RM, Epley, only from sets of 12 reps or fewer
  const orm = Object.keys(count).sort((a, b) => count[b] - count[a]).slice(0, 3).map((name) => ({ name, vals: ormWeeks.map((w) => { const v = ses.filter((x) => inW(x, w)).flatMap((x) => x.exercises.filter((e) => e.name === name).flatMap((e) => sets(e).filter(([r, kg]) => kg > 0 && r <= 12).map(([r, kg]) => (r === 1 ? kg : kg * (1 + r / 30))))); return v.length ? r1(Math.max(...v)) : null; }) })).filter((o) => o.vals.some((v) => v != null));
  const recent = ses.slice(0, 6).map((x) => { const all = (x.exercises || []).flatMap((e) => sets(e).map(([r, kg]) => ({ n: e.name, r, kg: kg || 0 }))), top = all.reduce((a, b) => (!a || b.kg > a.kg ? b : a), null); return [x.title || "Strength", x.date, all.length, Math.round(vol(x)), top ? `${top.n} ${top.kg ? top.kg + " kg x " : "x "}${top.r}` : ""]; });
  return { muscles, ormWeeks, orm, volWeeks, volume: volWeeks.map((w) => Math.round(sum(ses.filter((x) => inW(x, w)).map(vol)))), next: s.next || null, recent };
}

function nutrition(n, today) {
  if (!n?.days?.length) return null;
  const by = Object.fromEntries(n.days.map((d) => [d.date, d])), days7 = Array.from({ length: 7 }, (_, i) => add(today, i - 6));
  if (!days7.some((d) => by[d])) return null;
  const t = by[today] || {};
  return { targets: n.targets || {}, today: { kcal: t.kcal || 0, p: t.protein || 0, c: t.carbs || 0, f: t.fat || 0 }, hasToday: !!by[today], days7, protein7: days7.map((d) => nn(by[d]?.protein)), kcal7: days7.map((d) => nn(by[d]?.kcal)), meals: (n.meals_today || []).map((m) => [m.name, m.kcal ?? null, m.protein ?? null, m.carbs ?? null, m.fat ?? null]), logs7: Object.entries(n.sources || {}) };
}

// One workout in depth. Coordinates are used to draw the shape and are never written to the page.
function analyze(stream, p, acts) {
  const f = p.featured_workout;
  if (!f || stream.length < 20) return null;
  const S = [...stream].sort((a, b) => a.sec - b.sec), last = S[S.length - 1], a = acts.find((x) => x.d === f.date && (!f.name || x.name === f.name)) || acts.find((x) => x.d === f.date);
  const ride = a?.sport === "Ride";
  S.forEach((s) => { if (s.pace == null && s.speed > 0) s.pace = 3600 / s.speed; });
  if (S[0].km == null) S.forEach((s, i) => { s.km = i === 0 ? 0 : S[i - 1].km + (s.pace > 0 ? (s.sec - S[i - 1].sec) / s.pace : 0); });
  const km = a?.km || r1(last.km || 0), dt = (i) => (i ? Math.min(60, S[i].sec - S[i - 1].sec) : 0);
  const hrs = S.map((s) => s.hr).filter((v) => v != null), paces = S.filter((s) => s.pace > 0), watts = S.filter((s) => s.power != null).length > 10;
  if (!hrs.length && !paces.length && !watts) return null;
  const step = Math.max(1, Math.ceil(S.length / 340)), pts = S.filter((_, i) => i % step === 0 || i === S.length - 1).map((s) => [Math.round(s.sec), nn(s.hr), s.pace > 0 ? Math.round(s.pace) : null, s.elev == null ? null : r1(s.elev), s.km == null ? null : Math.round(s.km * 100) / 100, s.power == null ? null : Math.round(s.power), s.cadence == null ? null : Math.round(s.cadence)]);
  const mean = (l, k) => { const v = l.map((s) => s[k]).filter((x) => x != null); return v.length ? sum(v) / v.length : null; };
  const splits = [];
  if (paces.length && !ride) for (let k = 0; k < Math.floor(last.km + 0.02); k++) {
    const at = (d) => { const i = S.findIndex((s) => s.km >= d); if (i <= 0) return { sec: S[Math.max(0, i)].sec, elev: S[Math.max(0, i)].elev }; const u = S[i - 1], v = S[i], q = (d - u.km) / (v.km - u.km || 1); return { sec: u.sec + (v.sec - u.sec) * q, elev: u.elev == null || v.elev == null ? null : u.elev + (v.elev - u.elev) * q }; };
    if (last.km < k + 1) break;
    const A = at(k), B = at(k + 1), seg = S.filter((s) => s.km >= k && s.km < k + 1), h = mean(seg, "hr");
    if (B.sec > A.sec) splits.push({ km: k + 1, pace: Math.round(B.sec - A.sec), hr: h && Math.round(h), el: A.elev == null || B.elev == null ? null : r1(B.elev - A.elev) });
  }
  const lt = p.thresholds?.lthr_bpm_run; let zones = null;
  const ftp = ftpOn(ftpList(p), f.date);
  if (ride) { // the run threshold says nothing about a ride, so a ride only gets power zones
    if (ftp && watts) { const z = powerZones(ftp).slice(0, 6).map((x) => x.to); zones = Array(7).fill(0); S.forEach((s, i) => { if (s.power != null) zones[z.filter((b) => s.power > b).length] += dt(i); }); zones = zones.map(Math.round); }
  } else if (lt && hrs.length) { const z = [0.81, 0.89, 0.94, 0.99].map((k) => Math.round(lt * k)); zones = [0, 0, 0, 0, 0]; S.forEach((s, i) => { if (s.hr != null) zones[z.filter((b) => s.hr > b).length] += dt(i); }); zones = zones.map(Math.round); }
  let drift = null;
  if (ride && hrs.length && watts && last.sec >= 2400) {
    const H = [S.filter((s) => s.sec < last.sec / 2), S.filter((s) => s.sec >= last.sec / 2)].map((l) => l.filter((s) => s.hr != null && s.power != null)).map((g) => (g.length > 5 ? { hr: mean(g, "hr"), power: mean(g, "power") } : null));
    // Drift only means something at a steady effort, so an interval ride does not get one.
    const w = S.map((s) => s.power).filter((v) => v != null), avg = sum(w) / w.length, steady = (sum(w.map((v) => v ** 4)) / w.length) ** 0.25 <= avg * 1.1;
    if (steady && H[0]?.power && H[1]?.power) { const e = H.map((h) => h.power / h.hr), r = (h) => ({ hr: Math.round(h.hr), power: Math.round(h.power) }); drift = { pct: r1(((e[0] - e[1]) / e[0]) * 100), h1: r(H[0]), h2: r(H[1]) }; }
  }
  if (!ride && hrs.length && paces.length && last.sec >= 2400) {
    const mid = last.sec / 2, H = [S.filter((s) => s.sec < mid), S.filter((s) => s.sec >= mid)].map((l) => { const g = l.filter((s) => s.hr != null && s.pace > 0); return g.length > 5 ? { hr: Math.round(mean(g, "hr")), pace: Math.round(1000 / (sum(g.map((s) => 1000 / s.pace)) / g.length)) } : null; });
    if (H[0] && H[1]) { const e = H.map((h) => 1000 / h.pace / h.hr), pct = r1(((e[0] - e[1]) / e[0]) * 100); drift = { pct, h1: H[0], h2: H[1] }; }
  }
  const sec = Math.round(a ? a.min * 60 : last.sec);
  return { d: f.date, name: f.name || a?.name || "Workout", sport: a?.sport || "Run", sec: f.sec || sec, km, hr: a?.hr ?? (hrs.length ? Math.round(sum(hrs) / hrs.length) : null), pace: ride ? null : a?.pace ?? (km ? Math.round(sec / km) : null), ...(ride ? { ride, kmh: a.kmh, pw: a.pw, np: a.np, cad: a.cad, ftp } : {}), pts, splits, zones, drift, route: route(S), routeKm: r1(km), elev: a?.elev ?? null };
}
function route(S) {
  const g = S.filter((s) => s.lat != null && s.lng != null); if (g.length < 20) return null;
  const k = Math.cos((g[0].lat * Math.PI) / 180), P = g.map((s) => [s.lng * k * 111320, s.lat * 110540]), c = [0];
  for (let i = 1; i < P.length; i++) c.push(c[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const tot = c[c.length - 1], cut = P.filter((_, i) => c[i] >= 500 && c[i] <= tot - 500); if (tot < 2000 || cut.length < 15) return null;
  const x0 = Math.min(...cut.map((q) => q[0])), y1 = Math.max(...cut.map((q) => q[1])), x1 = Math.max(...cut.map((q) => q[0])), y0 = Math.min(...cut.map((q) => q[1])), span = Math.max(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(cut.length / 260));
  return cut.filter((_, i) => i % n === 0 || i === cut.length - 1).map((q) => [+((q[0] - x0) / span).toFixed(3), +((y1 - q[1]) / span).toFixed(3)]);
}

export function deriveYear({ profile: p, activities }) {
  // In January and February people review the year that just ended, so show that calendar year.
  const now = p.pulled_at, calendar = +now.slice(5, 7) <= 2, year = String(now.slice(0, 4) - (calendar ? 1 : 0));
  const d = new Date(ms(now)); d.setUTCFullYear(d.getUTCFullYear() - 1); d.setUTCDate(d.getUTCDate() + 1);
  const to = calendar ? year + "-12-31" : now, from = calendar ? year + "-01-01" : iso(+d), kind = { Run: "run", Ride: "ride", Swim: "swim" };
  const list = activities.filter((a) => a.date >= from && a.date <= to).map((a, i) => {
    const sport = kind[sportOf(a.sport)] || "other", sec = Math.round(a.minutes * 60), km = a.km > 0 ? Math.round(a.km * 100) / 100 : null;
    const sp = a.splits ? a.splits.split("|").map(Number).filter((v) => v > 0) : null;
    return { id: "a" + String(i + 1).padStart(4, "0"), date: a.date, start_utc: `${a.date}T${/^\d{2}:\d{2}/.test(a.start_time || "") ? a.start_time.slice(0, 5) : "12:00"}:00Z`, sport, distance_km: km, moving_time_s: sec, avg_pace_s_per_km: sport === "run" && km ? Math.round(sec / km) : null, avg_speed_kmh: sport === "ride" && km ? r1(km / (sec / 3600)) : null, avg_hr: nn(a.avg_hr), max_hr: nn(a.max_hr), elevation_m: a.elevation_m == null ? null : Math.round(a.elevation_m), name: a.name || null, load: nn(a.load), splits_s_per_km: sp?.length ? sp : null, ...(sport === "ride" ? { avg_power_w: rnd(a.avg_power), np_w: rnd(a.np), cadence_rpm: rnd(a.avg_cadence), best_w: BESTS.some(([k]) => pos(a[k])) ? BESTS.map(([k]) => rnd(a[k])) : null } : {}) };
  });
  const src = p.activity_source || ((p.integrations || []).some((i) => i.id === "garmin") ? "Garmin" : "athletedata");
  // FTP at the start of the period and every change in it
  const ftps = ftpList(p), f0 = ftps.findLast((f) => f.date < from), ftp = [...(f0 ? [{ date: from, watts: f0.watts }] : []), ...ftps.filter((f) => f.date >= from && f.date <= to)].map(({ date, watts }) => ({ date, watts }));
  return { META: { first_name: p.name || "you", from, to, year, calendar, source: src, demo: !!p.demo, garmin: /garmin/i.test(src), device: p.garmin_device || null, ftp, bests: BESTS.map((b) => b[1]) }, ACTIVITIES: list };
}
