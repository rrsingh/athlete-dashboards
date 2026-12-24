// Reads data/, checks it, and returns clean rows. Every problem is reported with file and line.
import fs from "node:fs";
import path from "node:path";
import { parseCsv } from "./csv.mjs";

export const COLUMNS = {
  activities: ["date", "sport", "name", "minutes", "km", "avg_hr", "max_hr", "elevation_m", "load", "start_time", "splits"],
  daily: ["date", "ctl", "atl", "tsb", "load", "rhr", "hrv", "hrv_baseline", "rhr_baseline", "sleep_min", "sleep_score", "deep_min", "rem_min", "light_min", "awake_min", "sleep_need_min", "sleep_debt_min", "readiness", "verdict", "steps", "acwr", "stress", "battery_charged", "battery_drained", "sleep_source", "hrv_source", "rhr_source"],
  stream: ["sec", "hr", "pace", "elev", "km", "lat", "lng"],
};
const REQUIRED = { activities: ["date", "sport", "minutes"], daily: ["date"], stream: ["sec"] };
const TEXT = new Set(["date", "sport", "name", "start_time", "splits", "verdict", "sleep_source", "hrv_source", "rhr_source"]);
const RANGE = { minutes: [0, 2880], km: [0, 1000], avg_hr: [30, 230], max_hr: [30, 240], hr: [30, 240], rhr: [25, 130], hrv: [3, 300], hrv_baseline: [3, 300], rhr_baseline: [25, 130], sleep_min: [0, 1200], sleep_score: [0, 100], readiness: [0, 100], stress: [0, 100], ctl: [0, 400], atl: [0, 600], tsb: [-400, 300], acwr: [0, 10], elevation_m: [0, 20000], lat: [-90, 90], lng: [-180, 180] };
const isDate = (s) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(s || "")) return false; const d = new Date(s + "T00:00:00Z"); return !Number.isNaN(+d) && d.toISOString().slice(0, 10) === s; };
export const secs = (t) => { if (typeof t !== "string") return null; const m = t.replace(/^sub\s*/i, "").trim().match(/^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})$/); return m ? (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3] : null; };

export function loadData(dir) {
  const errors = [], warnings = [];
  const read = (kind) => {
    const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f === `${kind}.csv` || (f.startsWith(`${kind}-`) && f.endsWith(".csv"))).sort() : [];
    const out = [];
    for (const f of files) {
      const { cols, rows } = parseCsv(fs.readFileSync(path.join(dir, f), "utf8"));
      for (const c of REQUIRED[kind]) if (!cols.includes(c)) errors.push(`${f}: column "${c}" is missing`);
      for (const c of cols) if (!COLUMNS[kind].includes(c)) errors.push(`${f}: unknown column "${c}". Allowed: ${COLUMNS[kind].join(", ")}`);
      for (const r of rows) {
        const at = `${f} line ${r._line}`;
        if (r._cells !== cols.length) errors.push(`${at}: ${r._cells} cells, the header has ${cols.length}. Put quotes around names that contain a comma`);
        for (const c of cols) {
          if (r[c] == null || TEXT.has(c)) continue;
          const n = Number(r[c]);
          if (!Number.isFinite(n)) { errors.push(`${at}: ${c} "${r[c]}" is not a number`); r[c] = null; continue; }
          if (RANGE[c] && (n < RANGE[c][0] || n > RANGE[c][1])) errors.push(`${at}: ${c} ${n} is outside ${RANGE[c].join(" to ")}. Check the unit`);
          r[c] = n;
        }
        if (cols.includes("date") && !isDate(r.date)) errors.push(`${at}: date "${r.date}" is not YYYY-MM-DD`);
        for (const c of REQUIRED[kind]) if (r[c] == null && c !== "date") errors.push(`${at}: ${c} is empty`);
        out.push(r);
      }
    }
    return out;
  };
  let profile = {};
  const pf = path.join(dir, "profile.json");
  if (!fs.existsSync(pf)) errors.push("data/profile.json is missing");
  else try { profile = JSON.parse(fs.readFileSync(pf, "utf8")); } catch (e) { errors.push(`profile.json is not valid JSON: ${e.message}`); }
  const activities = read("activities"), daily = read("daily"), stream = read("stream");
  if (!isDate(profile.pulled_at)) errors.push('profile.json: "pulled_at" must be the athlete\'s local date today, YYYY-MM-DD');
  if (!activities.length) errors.push("data/activities.csv is missing or empty");
  if (profile.accent && !/^#[0-9a-f]{6}$/i.test(profile.accent)) errors.push('profile.json: "accent" must be a hex colour like #6B93FF');
  for (const k of ["goals", "races_done", "phases", "plan", "plan_sources", "memory", "checklist", "integrations"]) if (profile[k] != null && !Array.isArray(profile[k])) { errors.push(`profile.json: "${k}" must be a list`); profile[k] = []; }
  for (const k of ["goals", "races_done", "plan"]) (profile[k] || []).forEach((g, i) => { if (!isDate(g.date)) errors.push(`profile.json: ${k}[${i}].date must be YYYY-MM-DD`); });
  const names = (profile.plan_sources || []).map((s) => s?.name);
  names.forEach((n, i) => { if (typeof n !== "string" || !n.trim()) errors.push(`profile.json: plan_sources[${i}] needs a name`); else if (names.indexOf(n) !== i) errors.push(`profile.json: plan_sources has "${n}" twice`); });
  if ((profile.plan_sources || []).filter((s) => s?.main).length > 1) errors.push('profile.json: only one of plan_sources can have "main": true');
  const labelled = names.length || (profile.plan || []).some((s) => s.source);
  (profile.plan || []).forEach((s, i) => {
    if (labelled && !s.source) errors.push(`profile.json: plan[${i}].source is missing. Once one session names its source, every session must`);
    else if (names.length && !names.includes(s.source)) errors.push(`profile.json: plan[${i}].source "${s.source}" is not in plan_sources`);
    if (s.intensity != null && !["easy", "moderate", "hard"].includes(s.intensity)) errors.push(`profile.json: plan[${i}].intensity must be easy, moderate or hard`);
    for (const k of ["min", "load"]) if (s[k] != null && !(Number.isFinite(s[k]) && s[k] >= 0)) errors.push(`profile.json: plan[${i}].${k} must be a number`);
  });
  if (new Set([...names, ...(profile.plan || []).map((s) => s.source).filter(Boolean)]).size > 4) errors.push("profile.json: at most 4 coaching sources fit side by side");
  (profile.goals || []).forEach((g, i) => { for (const k of ["target", "best"]) if (g[k] && secs(g[k]) == null) errors.push(`profile.json: goals[${i}].${k} "${g[k]}" must look like 1:45:00 or 45:00`); });
  (profile.races_done || []).forEach((g, i) => { for (const k of ["result", "prior", "target"]) if (g[k] && secs(g[k]) == null) errors.push(`profile.json: races_done[${i}].${k} "${g[k]}" must look like 1:45:00 or 45:00`); });
  (profile.phases || []).forEach((p, i) => { if (!isDate(p.from) || !isDate(p.to) || !p.name) errors.push(`profile.json: phases[${i}] needs name, from and to`); });
  if (isDate(profile.pulled_at)) for (const [k, rows] of [["activities", activities], ["daily", daily]]) for (const r of rows) if (r.date > profile.pulled_at) errors.push(`${k} line ${r._line}: ${r.date} is after pulled_at`);
  // The same workout often exists in several apps. Count it once.
  const by = new Map();
  for (const a of activities) { const k = a.date + sportOf(a.sport); (by.get(k) || by.set(k, []).get(k)).push(a); }
  for (const l of by.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    const a = l[i], b = l[j];
    if (a.start_time && b.start_time && a.start_time !== b.start_time) continue;
    if (Math.abs(a.minutes - b.minutes) <= 2 && Math.abs((a.km || 0) - (b.km || 0)) <= 0.2) warnings.push(`activities: ${a.date} has two near-identical ${a.sport} rows (lines ${a._line} and ${b._line}). Keep one if both apps recorded the same workout`);
  }
  const seen = new Set();
  for (const d of daily) { if (seen.has(d.date)) errors.push(`daily: ${d.date} appears twice`); seen.add(d.date); }
  if (activities.length === 100 || activities.length === 30) warnings.push(`activities: exactly ${activities.length} rows. That is a common page limit, so check that older sessions are not cut off`);
  return { profile, activities, daily, stream, errors, warnings };
}

export function sportOf(s) {
  const t = String(s || "").toLowerCase().replace(/[_-]+/g, " ");
  if (/run|jog|treadmill/.test(t)) return "Run";
  if (/ride|cycl|bik|spin|zwift/.test(t)) return "Ride";
  if (/swim/.test(t)) return "Swim";
  if (/strength|weight|lift|gym/.test(t)) return "Strength";
  if (/cross ?fit/.test(t)) return "Crossfit";
  if (/hiit/.test(t)) return "HIIT";
  if (/^rest/.test(t)) return "Rest";
  return t ? t[0].toUpperCase() + t.slice(1) : "Other";
}
