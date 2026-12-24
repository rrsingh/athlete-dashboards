/* global ACTIVITIES, META */
// Everything derived from the embedded activities. Nothing here invents a value:
// a missing field stays null and the visual that needs it skips the activity.

const utc = (iso) => { const [y, m, d] = iso.slice(0, 10).split("-").map(Number); return Date.UTC(y, m - 1, d); };
export const DAY0 = utc(META.from);
export const dayIdx = (iso) => Math.round((utc(iso) - DAY0) / 864e5);
export const N_DAYS = dayIdx(META.to) + 1;
export const isoOfDay = (i) => new Date(DAY0 + i * 864e5).toISOString().slice(0, 10);

export const pct = (arr, p) => {
  const a = arr.filter((v) => v != null && Number.isFinite(v)).sort((x, y) => x - y);
  if (!a.length) return null;
  const i = (a.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
  return a[lo] + (a[hi] - a[lo]) * (i - lo);
};
export const median = (arr) => pct(arr, 0.5);

// deterministic PRNG so the galaxy looks the same on every load
export const rng = (seed) => () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h; };

// ---------- activities, chronological ----------
export const ACTS = [...ACTIVITIES]
  .sort((a, b) => (a.start_utc ?? a.date).localeCompare(b.start_utc ?? b.date))
  .map((a) => ({ ...a, di: dayIdx(a.date) }));
export const RUNS = ACTS.filter((a) => a.sport === "run" && a.distance_km > 0 && a.moving_time_s > 0 && a.avg_pace_s_per_km > 0);

// The page follows the sport with the most hours: a cyclist gets rides where a runner gets runs.
export const RIDES = ACTS.filter((a) => a.sport === "ride" && a.distance_km > 0 && a.moving_time_s > 0);
const secsOf = (l) => l.reduce((t, a) => t + (a.moving_time_s ?? 0), 0);
export const RIDER = secsOf(RIDES) > secsOf(RUNS);
export const FOCUS = RIDER ? RIDES : RUNS;
export const powerOf = (a) => a.np_w ?? a.avg_power_w ?? null;

// ---------- load model (Fitness and form) ----------
const maxHr = Math.max(0, ...ACTS.map((a) => a.max_hr ?? 0));
export const THRESHOLD_HR = maxHr ? Math.round(0.9 * maxHr) : null;
export const MAX_HR = maxHr || null;
let nHrTss = 0, nNoLoad = 0;
export const loadOf = (a) => {
  if (a.load != null) return a.load;
  if (a.avg_hr != null && a.moving_time_s != null && THRESHOLD_HR) return (a.moving_time_s / 3600) * (a.avg_hr / THRESHOLD_HR) ** 2 * 100;
  if (a.moving_time_s > 0) return (a.moving_time_s / 3600) * 50; // no heart rate either: count an easy hour as 50
  return null;
};
for (const a of ACTS) { if (a.load == null) { if (loadOf(a) != null) nHrTss++; else nNoLoad++; } }

export const PMC = (() => {
  const load = new Array(N_DAYS).fill(0);
  for (const a of ACTS) if (a.di >= 0 && a.di < N_DAYS) load[a.di] += loadOf(a) ?? 0;
  const kc = 1 - Math.exp(-1 / 42), ka = 1 - Math.exp(-1 / 7);
  const ctl = [], atl = [], tsb = [];
  let c = 0, f = 0;
  for (let i = 0; i < N_DAYS; i++) {
    tsb.push(c - f); // yesterday's CTL - ATL
    c += (load[i] - c) * kc; f += (load[i] - f) * ka;
    ctl.push(c); atl.push(f);
  }
  const vis = Math.min(84, N_DAYS), from = N_DAYS - vis, last = N_DAYS - 1;
  const slope4 = ctl[last] - ctl[Math.max(0, last - 28)];
  const form = tsb[last];
  const verdict = form < -30 || (form < -20 && slope4 > 8) ? "burn" : slope4 >= 2 ? "build" : slope4 <= -2 && form > 5 ? "rest" : "even";
  return { load, ctl, atl, tsb, from, vis, slope4, form, verdict, nHrTss, nNoLoad };
})();

// ---------- galaxy ----------
const linreg = (pts) => {
  const n = pts.length; if (n < 8) return null;
  const mx = pts.reduce((s, p) => s + p[0], 0) / n, my = pts.reduce((s, p) => s + p[1], 0) / n;
  const sxx = pts.reduce((s, p) => s + (p[0] - mx) ** 2, 0); if (!sxx) return null;
  const b = pts.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / sxx;
  return { a: my - b * mx, b };
};
const within = (a, km) => Math.abs(a.distance_km - km) <= km * 0.05;
const fastest = (km) => RUNS.filter((a) => within(a, km)).sort((x, y) => x.avg_pace_s_per_km - y.avg_pace_s_per_km)[0]?.id ?? null;
export const FLAGS = (() => {
  const out = new Map();
  const add = (id, f) => { if (id != null) out.set(id, [...(out.get(id) ?? []), f]); };
  const longest = [...FOCUS].sort((a, b) => b.distance_km - a.distance_km)[0];
  add(longest?.id, RIDER ? "fLongestRide" : "fLongest");
  if (RIDER) add(RIDES.filter((a) => powerOf(a) != null).sort((a, b) => powerOf(b) - powerOf(a))[0]?.id, "fTopPower");
  add(fastest(10), "fFast10"); add(fastest(5), "fFast5"); add(fastest(21.0975), "fFastHm");
  // "Puls zu hoch": avg HR above the 90th percentile of what this pace usually costs (residual of HR ~ pace)
  const withHr = RUNS.filter((a) => a.avg_hr != null);
  const fit = linreg(withHr.map((a) => [a.avg_pace_s_per_km, a.avg_hr]));
  if (fit) {
    const res = withHr.map((a) => a.avg_hr - (fit.a + fit.b * a.avg_pace_s_per_km));
    const p90 = pct(res, 0.9);
    withHr.forEach((a, i) => { if (res[i] > p90) add(a.id, "fHighHr"); });
  }
  return out;
})();

const norm = (vals, invert = false) => {
  const lo = pct(vals, 0.04), hi = pct(vals, 0.96);
  return { lo, hi, t: (v) => { if (v == null || lo == null || hi === lo) return null; const t = Math.min(1, Math.max(0, (v - lo) / (hi - lo))); return invert ? 1 - t : t; } };
};
export const SCALES = {
  pace: norm(RUNS.map((a) => a.avg_pace_s_per_km), true), // lower pace = harder
  power: norm(RIDES.map(powerOf)),
  speed: norm(RIDES.map((a) => a.avg_speed_kmh)),
  hr: norm(ACTS.map((a) => a.avg_hr)),
  dist: norm(ACTS.map((a) => a.distance_km)),
  elev: norm(ACTS.map((a) => (a.elevation_m > 0 ? a.elevation_m : null))),
};
export const METRICS = [...(RIDER ? [...(RIDES.filter((a) => powerOf(a) != null).length >= 3 ? ["power"] : []), "speed"] : ["pace"]), "hr", "dist", "elev"];
const metricOf = (a) => ({ pace: a.sport === "run" ? a.avg_pace_s_per_km : null, power: powerOf(a), speed: a.avg_speed_kmh, hr: a.avg_hr, dist: a.distance_km, elev: a.elevation_m });
export const STARS = (() => {
  const maxKm = Math.max(1, ...ACTS.map((a) => a.distance_km ?? 0));
  const loadHi = pct(ACTS.map(loadOf), 0.95) || 1;
  const perDay = new Map();
  for (const a of ACTS) perDay.set(a.di, (perDay.get(a.di) ?? 0) + 1);
  const seen = new Map();
  return ACTS.map((a) => {
    const r = rng(hash(a.id));
    const k = (seen.get(a.di) ?? 0) + 1; seen.set(a.di, k);
    const g = (r() + r() + r() - 1.5) / 1.5; // bell-shaped jitter, -1..1
    const raw = metricOf(a), l = loadOf(a);
    return {
      a, raw,
      xN: (a.di + k / (perDay.get(a.di) + 1)) / N_DAYS,
      yN: Math.max(-1, Math.min(1, g * 1.15)),
      z: 0.45 + r() * 0.55, tw: r() * Math.PI * 2,
      r: 1.5 + 7.5 * Math.sqrt((a.distance_km ?? 0) / maxKm),
      glow: l == null ? 0.12 : Math.min(1, l / loadHi),
      m: Object.fromEntries(Object.keys(SCALES).map((key) => [key, SCALES[key].t(raw[key])])),
    };
  });
})();
export const MONTHS = (() => {
  const out = [];
  const d = new Date(DAY0);
  let y = d.getUTCFullYear(), m = d.getUTCMonth();
  for (;;) {
    const start = Math.max(0, Math.round((Date.UTC(y, m, 1) - DAY0) / 864e5));
    const end = Math.min(N_DAYS, Math.round((Date.UTC(y, m + 1, 1) - DAY0) / 864e5));
    if (start >= N_DAYS) break;
    out.push({ y, m, start, end, n: ACTS.filter((a) => a.di >= start && a.di < end).length });
    m++; if (m > 11) { m = 0; y++; }
  }
  return out;
})();
export const BUSIEST = [...MONTHS].sort((a, b) => b.n - a.n)[0];

// ---------- weeks (Training Soundwave) ----------
export const WEEKS = (() => {
  const nFull = Math.floor(N_DAYS / 7); // a trailing partial week is not classified
  const wk = Array.from({ length: Math.ceil(N_DAYS / 7) }, (_, i) => ({ i, km: 0, n: 0, full: i < nFull, streak: false, drop: false }));
  for (const a of FOCUS) { const w = wk[Math.floor(a.di / 7)]; if (w) { w.km += a.distance_km; w.n++; } }
  const full = wk.filter((w) => w.full);
  const med = median(full.map((w) => w.km)) ?? 0;
  const blocks = (test, minLen, key) => {
    const out = []; let s = -1;
    for (let i = 0; i <= full.length; i++) {
      const ok = i < full.length && test(full[i]);
      if (ok && s < 0) s = i;
      if (!ok && s >= 0) { if (i - s >= minLen) { out.push({ from: s, to: i - 1, len: i - s, km: full.slice(s, i).reduce((t, w) => t + w.km, 0) }); for (let j = s; j < i; j++) full[j][key] = true; } s = -1; }
    }
    return out;
  };
  const streaks = med > 0 ? blocks((w) => w.km >= 0.8 * med, 3, "streak") : [];
  const drops = med > 0 ? blocks((w) => w.km < 0.4 * med, 2, "drop") : [];
  let best = null;
  for (let i = 0; i + 4 <= full.length; i++) { const km = full.slice(i, i + 4).reduce((t, w) => t + w.km, 0); if (!best || km > best.km) best = { from: i, to: i + 3, km }; }
  const months = MONTHS.map((mo) => {
    const rs = FOCUS.filter((a) => a.di >= mo.start && a.di < mo.end);
    return { ...mo, days: new Set(rs.map((a) => a.di)).size, km: rs.reduce((t, a) => t + a.distance_km, 0), span: mo.end - mo.start };
  }).filter((mo) => mo.span >= 28);
  const consistent = [...months].sort((a, b) => b.days / b.span - a.days / a.span || b.km - a.km)[0] ?? null;
  return { wk, med, streaks, drops, best, consistent, weekStart: (i) => isoOfDay(i * 7), weekEnd: (i) => isoOfDay(Math.min(N_DAYS - 1, i * 7 + 6)) };
})();

// ---------- power (riders) ----------
// The best effort per duration in the whole period, and in its first 90 days.
export const POWER = (() => {
  const best = (l, k) => l.reduce((m, a) => (a.best_w?.[k] != null && (!m || a.best_w[k] > m.w) ? { w: a.best_w[k], a } : m), null);
  const rows = (META.bests ?? []).map((label, k) => ({ label, top: best(RIDES, k), first: best(RIDES.filter((a) => a.di < 90), k) })).filter((r) => r.top);
  const ftp = (META.ftp ?? []).map((f) => ({ ...f, di: dayIdx(f.date) }));
  return rows.length || ftp.length ? { rows, ftp } : null;
})();

export const haversineM = (a, b) => {
  if (a.start_lat == null || a.start_lon == null || b.start_lat == null || b.start_lon == null) return null;
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (b.start_lat - a.start_lat) * rad, dLon = (b.start_lon - a.start_lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.start_lat * rad) * Math.cos(b.start_lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
