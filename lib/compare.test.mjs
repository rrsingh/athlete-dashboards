// node --test lib/compare.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { comparePlans, effortOf } from "./compare.mjs";

const S = (source, d, intensity, load = 50, more = {}) => ({ source, d, sport: "Ride", title: "x", min: 60, load, intensity, status: "planned", ...more });
const run = (plan, more = {}) => comparePlans({ plan, sources: ["A", "B"], main: "A", today: "2026-12-21", fitness: { d: "2026-12-20", ctl: 50 }, ...more });
const kinds = (r) => r.clashes.map((c) => c.kind);

test("effort: the source wins, a guess is marked, no load stays unknown", () => {
  assert.deepEqual(effortOf({ sport: "Ride", intensity: "easy", min: 60, load: 95 }), { effort: "easy", guess: false });
  assert.deepEqual(effortOf({ sport: "Ride", min: 60, load: 70 }), { effort: "hard", guess: true });
  assert.deepEqual(effortOf({ sport: "Ride", min: 60, load: 69 }), { effort: "easy", guess: true });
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
test("one source means nothing to compare", () => assert.equal(run([S("A", "2026-12-22", "hard")], { sources: ["A"] }), null));
