import { endpoint, valid, crossing } from "./simulation";

test("development, production and same-origin routing", () => {
  expect(endpoint("", true)).toBe("http://localhost:8000/simulate");
  expect(endpoint(undefined, false)).toBe("/api/simulate");
  expect(endpoint(" /api/// ", false)).toBe("/api/simulate");
  expect(endpoint("https://example.org///", true)).toBe(
    "https://example.org/simulate",
  );
});
test.each([
  "//example.org",
  "undefined",
  "https://a:b@example.org",
  "/api?q",
  "/api#x",
])("reject %s", (url) => {
  expect(() => endpoint(url, true)).toThrow();
});
test("validate finite samples, peak and unresolved tail", () => {
  const d = {
    time: Array.from({ length: 200 }, (_, i) => (i * 24) / 199),
    levels: Array(200).fill(4),
    peak_value: 4,
    peak_time: 0,
    auc: 96,
    threshold: 3,
    half_life: 5,
    is_toxic: true,
    hours_to_safe: 24,
    crossing_status: "still_above",
    crossing_time: null,
  };
  expect(valid(d)).toBe(true);
  expect(crossing(d)).toMatch(/Still above/);
  expect(valid({ ...d, levels: [] })).toBe(false);
  expect(valid({ ...d, peak_time: 3 })).toBe(false);
  expect(valid({ ...d, auc: Infinity })).toBe(false);
  d.levels[199] = 3;
  d.crossing_time = 24;
  d.crossing_status = "returned";
  expect(crossing(d)).toMatch(/by 24/);
  d.levels[199] = NaN;
  expect(valid(d)).toBe(false);
});

test("production ignores stale environment settings", () => {
  expect(endpoint("https://obsolete.invalid", false)).toBe("/api/simulate");
});
test("equal and near-equal rate constants", () => {
  const { concentration } = require("./model");
  for (const ke of [1, 1 + 1e-12, 1 - 1e-12])
    expect(concentration(2, 5, 1, ke)).toBeCloseTo(10 * Math.exp(-2), 9);
});
