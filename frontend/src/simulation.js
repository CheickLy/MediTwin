import { simulate, agrees } from "./model";
import { useEffect, useMemo, useState } from "react";

export function endpoint(raw, dev) {
  // Production always uses the same origin, even with a stale build variable.
  if (!dev) return "/api/simulate";
  const base = raw?.trim() || "http://localhost:8000";
  const error = new Error("Invalid simulation API configuration.");
  if (/[?#\\\s]/.test(base) || base.startsWith("//")) throw error;
  if (!base.startsWith("/")) {
    let url;
    try {
      url = new URL(base);
    } catch {
      throw error;
    }
    if (!/^https?:\/\//.test(base) || url.username || url.password) throw error;
  }
  return base.replace(/\/+$/, "") + "/simulate";
}

export function valid(d) {
  const fields = [
    "peak_value",
    "peak_time",
    "auc",
    "threshold",
    "half_life",
    "hours_to_safe",
  ];
  return (
    Array.isArray(d?.time) &&
    Array.isArray(d.levels) &&
    d.time.length === 200 &&
    d.levels.length === 200 &&
    d.time[0] === 0 &&
    d.time[199] === 24 &&
    d.time.every((v, i) => Number.isFinite(v) && (!i || v > d.time[i - 1])) &&
    d.levels.every(Number.isFinite) &&
    fields.every((k) => Number.isFinite(d[k])) &&
    d.peak_value === Math.max(...d.levels) &&
    d.peak_time === d.time[d.levels.indexOf(d.peak_value)] &&
    ["never_exceeded", "returned", "still_above"].includes(d.crossing_status) &&
    (d.crossing_status === "returned"
      ? Number.isFinite(d.crossing_time)
      : d.crossing_time === null) &&
    d.threshold > 0 &&
    d.half_life > 0 &&
    d.is_toxic === d.peak_value > d.threshold
  );
}

export function crossing(d) {
  if (!d.is_toxic) return "Never exceeded";
  if (d.crossing_status === "still_above") return "Still above at 24 h";
  return "Back at or below by " + d.crossing_time.toFixed(2) + " h";
}

export function useSimulation(params) {
  const local = useMemo(() => simulate(params), [params]);
  const [attempt, retry] = useState(0);
  const [result, set] = useState({});
  const query = new URLSearchParams(params).toString();
  const key = query + ":" + attempt;
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const wake = setTimeout(() => set({ key, waking: true }), 4000);
    const timeout = setTimeout(() => controller.abort(), 30000);
    const timer = setTimeout(async () => {
      let error;
      try {
        const url = endpoint(
          process.env.REACT_APP_API_URL,
          process.env.NODE_ENV === "development",
        );
        const response = await fetch(url + "?" + query, {
          signal: controller.signal,
        });
        if (!response.ok)
          error = "Simulation failed (HTTP " + response.status + ").";
        else {
          const data = await response.json().catch(() => null);
          if (!valid(data)) error = "Invalid simulation response.";
          else if (!agrees(local, data))
            error = "SciPy and browser results differ.";
          else if (active) set({ key, data });
        }
      } catch (e) {
        error =
          e.message === "Invalid simulation API configuration."
            ? e.message
            : "Cannot reach the simulation engine.";
      } finally {
        clearTimeout(timeout);
        clearTimeout(wake);
        if (active && controller.signal.aborted)
          error = "Simulation timed out.";
        if (active && error) set({ key, error });
      }
    }, 250);
    return () => {
      active = false;
      [timer, wake, timeout].forEach(clearTimeout);
      controller.abort();
    };
  }, [key, query, local]);
  const current = result.key === key ? result : {};
  return {
    ...current,
    verified: !!current.data,
    data: current.data || local,
    retry: () => retry((n) => n + 1),
  };
}
