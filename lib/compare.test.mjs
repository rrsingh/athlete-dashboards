// node --test lib/compare.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { comparePlans, effortOf, estimateFitness, feltEffort } from "./compare.mjs";

const S = (source, d, intensity, load = 50, more = {}) => ({ source, d, sport: "Ride", title: "x", min: 60, load, intensity, status: "planned", ...more });
const run = (plan, more = {}) => comparePlans({ plan, sources: ["A", "B"], main: "A", today: "2026-12-21", fitness: { d: "2026-12-20", ctl: 50 }, ...more });
const kinds = (r) => r.clashes.map((c) => c.kind);

test("effort: the source wins, a guess is marked, no load stays unknown", () => {
  assert.deepEqual(effortOf({ sport: "Ride", intensity: "easy", min: 60, load: 95 }), { effort: "easy", guess: false });
  assert.deepEqual(effortOf({ sport: "Ride", min: 60, load: 70 }), { effort: "hard", guess: true });
  assert.deepEqual(effortOf({ sport: "Ride", min: 60, load: 69 }), { effort: "moderate", guess: true });
  assert.deepEqual(effortOf({ sport: "Ride", min: 240, load: 160 }), { effort: "hard", guess: true });
  assert.equal(effortOf({ sport: "Ride", min: 60, load: null }).effort, null);
});
test("two hard days in a row within one source, also across a week boundary", () => {
  const r = run([S("A", "2026-12-27", "hard"), S("A", "2026-12-28", "hard"), S("B", "2026-12-23", "easy")]);
  assert.deepEqual(kinds(r), ["row"]);
  assert.deepEqual(r.clashes[0].dates, ["2026-12-27", "2026-12-28"]);
});
test("hard days next to each other in different sources only matter when mixed", () => {
  assert.deepEqual(kinds(run([S("A", "2026-12-22", "hard"), S("B", "2026-12-23", "hard")])), ["mix"]);
});
test("same day: two hard sessions, and hard against rest", () => {
  assert.deepEqual(kinds(run([S("A", "2026-12-22", "hard"), S("B", "2026-12-22", "hard")])), ["double"]);
  const r = run([S("A", "2026-12-22", "hard"), S("B", "2026-12-22", null, null, { sport: "Rest" })]);
  assert.deepEqual(kinds(r), ["differ"]);
  assert.match(r.clashes[0].text, /B says rest/);
});
test("skipped sessions and days before today are not flagged", () => {
  assert.deepEqual(kinds(run([S("A", "2026-12-22", "hard"), S("A", "2026-12-23", "hard", 50, { status: "skipped" }), S("B", "2026-12-26", "easy")])), []);
  assert.deepEqual(kinds(run([S("A", "2026-12-21", "hard"), S("A", "2026-12-22", "hard"), S("B", "2026-12-26", "easy")], { today: "2026-12-24" })), []);
});
test("weekly load is measured against current fitness, and missing loads are counted", () => {
  const r = run([S("A", "2026-12-22", "easy", 456), S("B", "2026-12-22", "easy", 455), S("B", "2026-12-24", "easy", null)]);
  assert.equal(r.hold, 350);
  assert.deepEqual(r.clashes.map((c) => [c.kind, c.sources[0]]), [["big", "A"]]);
  assert.equal(r.weeks[0].totals[1].noLoad, 1);
  assert.equal(r.outlook[1].ctl, null);
});
test("expected fitness holds when each day matches it", () => {
  const plan = Array.from({ length: 7 }, (_, i) => S("A", `2026-12-${21 + i}`, "easy", 50));
  assert.equal(run([...plan, S("B", "2026-12-21", "easy")]).outlook[0].ctl, 50);
});
test("one source is checked on its own", () => {
  const r = run([S("A", "2026-12-22", "hard"), S("A", "2026-12-23", "hard"), S("A", "2026-12-25", "hard"), S("A", "2026-12-25", "hard")], { sources: ["A"] });
  assert.deepEqual(kinds(r), ["row", "double"]);
});
test("no plan, no check", () => assert.equal(run([], { sources: ["A"] }), null));
test("strength is only rated by its source, and unrated sessions are counted", () => {
  const gym = { sport: "Strength" };
  assert.equal(effortOf({ sport: "Strength", min: 45, load: 160 }).effort, null);
  assert.equal(effortOf({ sport: "Strength", min: 45, load: 34, intensity: "hard" }).effort, "hard");
  assert.equal(run([S("A", "2026-12-22", null, 34, gym), S("A", "2026-12-24", null, 34, gym)], { sources: ["A"] }).unrated, 2);
  assert.equal(run([S("A", "2026-12-22", null, 34, gym)], { sources: ["A"] }).unchecked, true);
  assert.equal(run([S("A", "2026-12-22", null, 34, gym), S("A", "2026-12-24", "easy")], { sources: ["A"] }).unchecked, false);
});
test("fitness is estimated only from a long and complete history", () => {
  const day = (i) => new Date(Date.parse("2026-12-21T00:00:00Z") - i * 864e5).toISOString().slice(0, 10);
  const hist = (n) => Array.from({ length: n }, (_, i) => ({ d: day(i + 1), load: 60 }));
  assert.equal(estimateFitness(hist(100), "2026-12-21"), null);
  const f = estimateFitness(hist(365), "2026-12-21");
  assert.equal(f.d, "2026-12-20");
  assert.ok(Math.abs(f.ctl - 60) < 0.1 && f.estimate);
  assert.equal(estimateFitness(hist(365).map((a, i) => (i % 2 ? a : { ...a, load: null })), "2026-12-21"), null);
});
test("a finished session is judged by the athlete's rating, not by the plan", () => {
  const gym = { sport: "Strength", min: 45, load: 34 };
  assert.deepEqual(feltEffort({ ...gym, rpe: 7 }), { effort: "hard", guess: false });
  assert.deepEqual(feltEffort({ ...gym, rpe: 4 }), { effort: "easy", guess: false });
  assert.equal(feltEffort({ ...gym, rpe: null }).effort, null);
  const plan = [S("A", "2026-12-23", null, 34, { sport: "Strength" }), S("A", "2026-12-24", "hard")];
  const go = (rpe) => run(plan, { sources: ["A"], today: "2026-12-24", done: [{ d: "2026-12-23", name: "Gym", ...gym, rpe }] });
  assert.deepEqual(kinds(go(8)), ["after"]);
  assert.match(go(8).clashes[0].text, /rated it 8 of 10/);
  assert.deepEqual(kinds(go(4)), []);
  assert.deepEqual(kinds(go(null)), []);
});
test("a hard plan that turned out easy is not a clash, and a Sunday counts for Monday", () => {
  const ride = { sport: "Ride", name: "Ride", min: 60, load: 50 };
  assert.deepEqual(kinds(run([S("A", "2026-12-23", "hard"), S("A", "2026-12-24", "hard")], { sources: ["A"], today: "2026-12-24", done: [{ d: "2026-12-23", ...ride, rpe: 3 }] })), []);
  assert.deepEqual(kinds(run([S("A", "2026-12-21", "hard")], { sources: ["A"], done: [{ d: "2026-12-20", ...ride, rpe: 9 }] })), ["after"]);
});
test("a session finished today is no longer ahead, but counts for tomorrow", () => {
  const r = run([S("A", "2026-12-21", null, 34, { sport: "Strength" }), S("A", "2026-12-22", "hard")], { sources: ["A"], done: [{ d: "2026-12-21", sport: "Strength", name: "Gym", min: 45, load: 34, rpe: 7 }] });
  assert.equal(r.unrated, 0);
  assert.deepEqual(kinds(r), ["after"]);
});
