#!/usr/bin/env node
// node sample/make.mjs power|no-power|run [folder]
// Writes made-up training data, to look at the pages without a real athlete. Every number here is invented.
//   power     a cyclist with a power meter on most rides, and FTP tests
//   no-power  the same rides with speed, heart rate and cadence only
//   run       mostly running, to check that the pages still work for a runner
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DAY = 864e5, TODAY = "2026-12-20", iso = (t) => new Date(t).toISOString().slice(0, 10), T0 = Date.parse(TODAY);
const csv = (cols, rows) => [cols.join(","), ...rows.map((r) => cols.map((c) => r[c] ?? "").join(","))].join("\n") + "\n";
const r1 = (v) => Math.round(v * 10) / 10;

// name, minutes, share of FTP, share of FTP held at 5 s, 1 min, 5 min, 20 min and 1 h, share of time in Z1 to Z7
const RIDES = {
  long: ["Long endurance ride", 185, 0.66, [2.9, 1.25, 0.98, 0.86, 0.78], [0.18, 0.56, 0.18, 0.05, 0.02, 0.01, 0]],
  easy: ["Easy spin", 55, 0.55, [1.9, 0.9, 0.75, 0.66, 0], [0.48, 0.49, 0.03, 0, 0, 0, 0]],
  sweet: ["Sweet spot 3 x 15", 75, 0.8, [2.2, 1.15, 0.98, 0.95, 0.86], [0.2, 0.26, 0.17, 0.35, 0.02, 0, 0]],
  vo2: ["VO2 max 5 x 4", 68, 0.76, [3.1, 1.45, 1.17, 0.95, 0], [0.3, 0.33, 0.06, 0.03, 0.25, 0.03, 0]],
  sprint: ["Sprints and tempo", 80, 0.72, [4.1, 1.95, 1.08, 0.9, 0.78], [0.27, 0.41, 0.2, 0.06, 0.02, 0.02, 0.02]],
  test: ["FTP test, 20 min", 62, 0.79, [2.8, 1.4, 1.12, 1.05, 0], [0.32, 0.27, 0.07, 0.12, 0.21, 0.01, 0]],
};

export function make(kind = "power", dir) {
  let seed = 11; // fixed, so every build shows the same made-up athlete
  const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const jig = (v, s) => v * (1 + (rnd() - 0.5) * 2 * s);
  const tests = [[330, 224], [262, 231], [196, 243], [128, 251], [75, 249], [19, 262]].map(([ago, watts]) => ({ date: iso(T0 - ago * DAY), watts, source: "20 min test" }));
  const acts = [];
  for (let ago = 350; ago >= 0; ago--) {
    const t = T0 - ago * DAY, date = iso(t), dow = new Date(t).getUTCDay(), week = Math.floor((350 - ago) / 7), month = +date.slice(5, 7);
    if (week === 23 || week === 24) continue; // two weeks off
    const rest = week % 4 === 3;
    if (kind === "run") {
      const km = { 0: 18, 2: 8, 4: 10, 6: 6 }[dow];
      if (km) { const k = r1(jig(km, 0.12)), pace = jig(330 - week * 0.7, 0.03); acts.push({ date, sport: "Run", name: km > 15 ? "Long run" : "Easy run", minutes: r1((k * pace) / 60), km: k, avg_hr: Math.round(jig(146, 0.04)), max_hr: Math.round(jig(170, 0.03)), elevation_m: Math.round(k * 7), load: Math.round(k * 6.5) }); }
      if (dow === 3 && week % 3 === 0) acts.push({ date, sport: "Ride", name: "Commute", minutes: 32, km: 11.2, avg_hr: 118, load: 18 });
      continue;
    }
    if (dow === 5 && week % 2) acts.push({ date, sport: "Strength", name: "Gym", minutes: 45, load: 25, start_time: "18:00" });
    if (dow === 1 && week % 3 === 1) acts.push({ date, sport: "Run", name: "Short run", minutes: r1(jig(31, 0.05)), km: r1(jig(5.6, 0.1)), avg_hr: 148, max_hr: 163, load: 34, start_time: "07:00" });
    let type = { 0: "long", 2: week % 2 ? "vo2" : "sweet", 4: rest ? null : "easy", 6: week % 3 ? "sprint" : "sweet" }[dow];
    if (tests.some((f) => f.date === date)) type = "test";
    if (!type || rnd() < 0.08) continue;
    const [name, min, share, bests, zones] = RIDES[type], ftp = tests.findLast((f) => f.date <= date)?.watts ?? 220;
    const indoor = type !== "long" && (month < 4 || month > 9 || type === "test"), minutes = r1(jig(min * (rest ? 0.75 : 1), 0.1));
    const power = kind === "power" && (indoor || rnd() > 0.22); // a second bike has no power meter
    const speed = jig(indoor ? 33 : 26 + share * 4 + week * 0.03, 0.05), np = jig(ftp * share, 0.03);
    acts.push({
      date, sport: indoor ? "VirtualRide" : "Ride", name: indoor ? `${name} (trainer)` : name, minutes, km: r1((speed * minutes) / 60), start_time: type === "long" ? "09:10" : "17:40",
      avg_hr: Math.round(jig(100 + share * 62, 0.03)), max_hr: Math.round(jig(150 + share * 28, 0.03)), elevation_m: Math.round(jig((minutes / 60) * (indoor ? 180 : 430), 0.3)), load: Math.round((minutes / 60) * share * share * 100),
      avg_cadence: Math.round(jig(84 + week * 0.09, 0.03)),
      ...(power ? { np: Math.round(np), avg_power: Math.round(np * (indoor ? 0.96 : 0.9)), power_zones: zones.map((z) => Math.round(z * minutes * 60)).join("|"),
        ...Object.fromEntries(["best_5s", "best_1min", "best_5min", "best_20min", "best_60min"].map((k, i) => [k, bests[i] ? Math.round(ftp * bests[i] * (0.975 + rnd() * 0.03)) : null])) } : {}),
    });
  }
  const daily = []; let ctl = 38, atl = 38;
  for (let ago = 350; ago >= 0; ago--) {
    const date = iso(T0 - ago * DAY), load = acts.filter((a) => a.date === date).reduce((s, a) => s + (a.load || 0), 0), tsb = ctl - atl;
    ctl += (load - ctl) / 42; atl += (load - atl) / 7;
    if (ago < 120) daily.push({ date, ctl: r1(ctl), atl: r1(atl), tsb: r1(tsb), load });
  }
  // the featured workout is the latest interval ride, or the latest long run, one row every 30 seconds
  const f = acts.findLast((a) => (kind === "run" ? a.name === "Long run" : /VO2/.test(a.name))), stream = [], n = Math.floor(f.minutes * 2);
  let km = 0, hr = 105;
  for (let i = 0; i <= n; i++) {
    const m = i / 2, on = m >= 16 && m < 51 && (m - 16) % 7 < 4, run = kind === "run", share = m < 14 ? 0.5 + m * 0.012 : on ? 1.14 : m < 51 ? 0.48 : 0.52, w = 262 * jig(share, 0.03);
    hr += ((run ? 138 + m * 0.12 : 88 + share * 72 + m * 0.08) - hr) * 0.3;
    const speed = run ? jig((f.km / f.minutes) * 60, 0.04) : jig(on ? 40 : 30, 0.03); if (i) km += speed / 120;
    stream.push({ sec: i * 30, hr: Math.round(hr), elev: r1(60 + 25 * Math.sin(m / 9)), km: Math.round(km * 1000) / 1000, speed: r1(speed), ...(run ? {} : { cadence: Math.round(jig(on ? 96 : 86, 0.02)) }), ...(kind === "power" ? { power: Math.round(w) } : {}) });
  }
  const plan = [[-6, "Rest", "Rest day", 0], [-5, "Ride", "VO2 max 5 x 4", 70], [-3, "Ride", "Easy spin", 55], [-1, "Ride", "Sweet spot 3 x 15", 75], [0, "Ride", "Long endurance ride", 180], [2, "Ride", "Sweet spot 3 x 15", 75], [4, "Ride", "Easy spin", 55], [6, "Ride", "Sprints and tempo", 80], [7, "Ride", "Long endurance ride", 190]];
  const profile = {
    pulled_at: TODAY, demo: true, name: "Sam", initials: "SA", activity_source: "Sample",
    goals: kind === "run" ? [{ name: "Sample Half Marathon", short: "Half", date: "2027-04-11", target: "1:45:00", best: "1:49:30", km: 21.1, sport: "Run", main: true }] : [{ name: "Sample Gran Fondo", short: "Gran Fondo", date: "2027-05-16", target: "5:15:00", km: 145, sport: "Ride", target_ctl: 75, main: true }],
    thresholds: { lthr_bpm_run: 168, threshold_pace_sec_per_km: 285 }, featured_workout: { date: f.date, name: f.name },
    ...(kind === "run" ? {} : { plan: plan.map(([d, sport, title, min]) => ({ date: iso(T0 + d * DAY), sport, title, min, status: d < 0 ? "completed" : "planned" })) }),
    ...(kind === "power" ? { ftp_history: tests } : {}),
  };
  fs.mkdirSync(dir, { recursive: true });
  const cols = ["date", "sport", "name", "minutes", "km", "avg_hr", "max_hr", "elevation_m", "load", "start_time", ...(kind === "power" ? ["avg_power", "np"] : []), "avg_cadence", ...(kind === "power" ? ["best_5s", "best_1min", "best_5min", "best_20min", "best_60min", "power_zones"] : [])];
  fs.writeFileSync(path.join(dir, "activities.csv"), csv(cols, acts.map((a) => ({ ...a, name: `"${a.name}"` }))));
  fs.writeFileSync(path.join(dir, "daily.csv"), csv(["date", "ctl", "atl", "tsb", "load"], daily));
  fs.writeFileSync(path.join(dir, "stream.csv"), csv(["sec", "hr", "elev", "km", "speed", ...(kind === "run" ? [] : ["cadence"]), ...(kind === "power" ? ["power"] : [])], stream));
  fs.writeFileSync(path.join(dir, "profile.json"), JSON.stringify(profile, null, 2) + "\n");
  return dir;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const kind = process.argv[2] || "power";
  if (!["power", "no-power", "run"].includes(kind)) { console.error("Usage: node sample/make.mjs power|no-power|run [folder]"); process.exit(2); }
  console.log("Wrote made-up data to " + make(kind, path.resolve(process.argv[3] || path.join(path.dirname(fileURLToPath(import.meta.url)), "../dist/sample-" + kind))));
}
