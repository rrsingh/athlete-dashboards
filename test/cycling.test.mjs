import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { loadData } from "../lib/load.mjs";
import { deriveToday, deriveYear } from "../lib/derive.mjs";
import { make } from "../sample/make.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "dash-"));
const load = (csv, profile = {}) => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, "activities.csv"), csv);
  fs.writeFileSync(path.join(dir, "profile.json"), JSON.stringify({ pulled_at: "2026-12-20", ...profile }));
  return loadData(dir);
};
const HEAD = "date,sport,minutes,km,avg_power,np,avg_cadence,best_20min,power_zones\n";

for (const kind of ["power", "no-power", "run"]) test(`both pages build with the ${kind} sample`, () => {
  const dir = make(kind, tmp()), out = tmp(), { errors, warnings } = loadData(dir);
  assert.deepEqual([errors, warnings], [[], []]);
  for (const page of ["today", "year"]) execFileSync("node", [path.join(ROOT, "build.mjs"), page, dir, out]);
  assert.deepEqual(fs.readdirSync(out).sort(), ["today.html", "year-in-review.html"]);
});

test("rides without power stay out of the power numbers", () => {
  const d = load(HEAD + "2026-12-18,Ride,60,30,200,210,90,240,600|1800|600|600|0|0|0\n2026-12-19,Ride,120,50,,,80,,\n", { ftp_history: [{ date: "2026-08-01", watts: 240 }, { date: "2026-12-01", watts: 250 }] });
  assert.deepEqual(d.errors, []);
  const c = deriveToday(d).cycling;
  assert.equal(c.ftp.watts, 250); assert.equal(c.ftpGain, 10); assert.equal(c.est, 228);
  assert.deepEqual([c.power90, c.n90, c.zoneRides], [1, 2, 1]);
  assert.equal(c.cad28, 83); // 60 min at 90 and 120 min at 80
  assert.equal(c.recent[0].np, null); assert.equal(c.recent[0].if, null); assert.equal(c.recent[1].if, 0.84);
  assert.deepEqual(c.zones.map((z) => z.to), [138, 188, 225, 263, 300, 375, null]);
});

test("no power at all leaves the power cards out", () => {
  const c = deriveToday(load("date,sport,minutes,km\n2026-12-18,Ride,60,30\n")).cycling;
  assert.deepEqual([c.ftp, c.est, c.ftpWeeks, c.curve, c.zones, c.zoneSec, c.cad28], [null, null, null, null, null, null, null]);
});

test("no rides means no cycling tab", () => {
  assert.equal(deriveToday(load("date,sport,minutes,km\n2026-12-18,Run,60,12\n")).cycling, null);
});

test("a ride in the analyzer gets power zones, no pace, no km splits and no run zones", () => {
  const a = deriveToday(loadData(make("power", tmp()))).analyzer;
  assert.equal(a.zones.length, 7); assert.equal(a.pace, null); assert.deepEqual(a.splits, []);
  assert.equal(a.drift, null); // intervals are not a steady effort
  const n = deriveToday(loadData(make("no-power", tmp()))).analyzer;
  assert.equal(n.zones, null); assert.equal(n.drift, null);
  assert.equal(deriveToday(loadData(make("run", tmp()))).analyzer.zones.length, 5);
});

test("wrong power data is reported", () => {
  const d = load(HEAD + "2026-12-18,Ride,60,30,200,210,90,240,600|1800\n", { ftp_history: [{ date: "2026-08-01", watts: "240" }] });
  assert.equal(d.errors.length, 2);
  assert.match(load(HEAD + "2026-12-18,Ride,60,30,200,210,90,240,\n").warnings.join(), /no ftp_history/);
});

test("the year page carries the FTP the period started with", () => {
  const d = load(HEAD + "2026-12-18,Ride,60,30,200,210,90,240,\n", { ftp_history: [{ date: "2025-06-01", watts: 220 }, { date: "2026-06-01", watts: 250 }] });
  assert.deepEqual(deriveYear(d).META.ftp, [{ date: "2025-12-21", watts: 220 }, { date: "2026-06-01", watts: 250 }]);
});
