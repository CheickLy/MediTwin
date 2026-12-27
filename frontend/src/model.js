// Same constants and sampling grid as backend/main.py.
const parameters = {
  pill: [0.8, 0.15, 4.5],
  alcohol: [2.5, 0.12, 8],
  caffeine: [3.5, 0.08, 3],
};

function concentration(t, gut, ka, ke) {
  // Factor out the slower exponential so neither sign can overflow.
  const delta = Math.abs(ka - ke);
  const factor = delta === 0 ? t : -Math.expm1(-delta * t) / delta;
  return gut * ka * Math.exp(-Math.min(ka, ke) * t) * factor;
}

function simulate({
  weight = 70,
  gen_factor = 1,
  dose = 500,
  age = 18,
  liver_health = 1,
  substance = "pill",
} = {}) {
  const [ka, base, threshold] = parameters[substance];
  const ageFactor = age > 60 ? 0.85 : age < 18 ? 0.9 : 1;
  const ke = base * (gen_factor * liver_health * ageFactor);
  const time = Array.from({ length: 200 }, (_, i) => (i * 24) / 199);
  const levels = time.map((t) =>
    concentration(t, dose / (weight * 0.6), ka, ke),
  );
  const peak_value = Math.max(...levels);
  const peak = levels.indexOf(peak_value);
  const is_toxic = peak_value > threshold;
  const back = levels.findIndex((v, i) => i > peak && v <= threshold);
  const crossing_time = is_toxic && back >= 0 ? time[back] : null;
  const crossing_status = !is_toxic
    ? "never_exceeded"
    : back < 0
      ? "still_above"
      : "returned";
  let auc = 0;
  for (let i = 1; i < 200; i++)
    auc += ((time[i] - time[i - 1]) * (levels[i] + levels[i - 1])) / 2;
  return {
    time,
    levels,
    peak_value,
    peak_time: time[peak],
    auc,
    half_life: Math.log(2) / ke,
    is_toxic,
    threshold,
    crossing_status,
    crossing_time,
    hours_to_safe: is_toxic ? (crossing_time ?? 24) : 0,
  };
}

function agrees(local, server) {
  const close = (a, b) => Math.abs(a - b) <= 1e-5 + 1e-6 * Math.abs(b);
  return (
    local.crossing_status === server.crossing_status &&
    local.is_toxic === server.is_toxic &&
    (local.crossing_time === null
      ? server.crossing_time === null
      : Number.isFinite(server.crossing_time) &&
        close(local.crossing_time, server.crossing_time)) &&
    [
      "peak_value",
      "peak_time",
      "half_life",
      "auc",
      "threshold",
      "hours_to_safe",
    ].every((k) => close(local[k], server[k])) &&
    local.levels.every(
      (v, i) =>
        close(v, server.levels[i]) &&
        close(local.time[i], server.time[i]) &&
        v > local.threshold === server.levels[i] > server.threshold,
    )
  );
}
module.exports = { simulate, concentration, agrees };
