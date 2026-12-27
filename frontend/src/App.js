import React, { useState } from "react";
import { Activity, SlidersHorizontal } from "lucide-react";
import { useSimulation, crossing } from "./simulation";
import Twin from "./Twin";
import Curve from "./Curve";
import "./index.css";

const controls = [
  ["weight", "Body weight", 40, 150, 1, " kg"],
  ["gen_factor", "Metabolic rate", 0.5, 2.5, 0.1, "×"],
  ["dose", "Dosage", 50, 1000, 50, " mg"],
  ["age", "Age", 12, 90, 1, " years"],
  ["liver_health", "Liver health", 0.4, 1.4, 0.1, "×"],
];

function Metric({ name, value, unit }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>
        {value ?? "—"} <small>{unit}</small>
      </dd>
    </div>
  );
}

export default function App() {
  const [params, change] = useState({
    substance: "pill",
    weight: 88,
    gen_factor: 1,
    dose: 500,
    age: 18,
    liver_health: 1,
  });
  const [index, seek] = useState(0);
  const { data, error, waking, retry, verified } = useSimulation(params);
  const above = data && data.levels[index] > data.threshold;
  const color = !data ? "#83929d" : above ? "#ff5058" : "#00d2ff";
  function update(key, value) {
    change((prev) => ({ ...prev, [key]: value }));
    seek(0);
  }
  return (
    <main style={{ "--signal": color }}>
      <header>
        <h1>
          <Activity size={30} /> MEDI-TWIN
        </h1>
        <span className="subtitle">Digital pharmacokinetic engine</span>
        <div role="status" data-verified={verified}>
          {verified
            ? "SciPy verified"
            : error
              ? "Browser calculated"
              : waking
                ? "Browser calculated · waiting for SciPy"
                : "Browser calculated · checking"}
        </div>
      </header>
      {error && (
        <div role="alert">
          {error} Showing the browser calculation.{" "}
          <button onClick={retry}>Retry</button>
        </div>
      )}
      <div className="dashboard">
        <aside>
          <h2>
            <SlidersHorizontal size={16} /> Simulation inputs
          </h2>
          <label>
            Substance
            <select
              value={params.substance}
              onChange={(e) => update("substance", e.target.value)}
            >
              <option value="pill">Prescription pill</option>
              <option value="caffeine">Caffeine</option>
              <option value="alcohol">Alcohol</option>
            </select>
          </label>
          {controls.map(([key, label, min, max, step, unit]) => (
            <label key={key}>
              <span>
                {label}
                <b>
                  {params[key].toFixed(step < 1 ? 1 : 0)}
                  {unit}
                </b>
              </span>
              <input
                type="range"
                aria-label={label}
                min={min}
                max={max}
                step={step}
                value={params[key]}
                onChange={(e) => update(key, Number(e.target.value))}
              />
            </label>
          ))}
          <footer>
            Educational simulation only. Generic parameters and thresholds are
            illustrative and cannot guide dosing or medical decisions.
          </footer>
        </aside>
        <section className="model" aria-label="Digital twin">
          <Twin color={color} />
        </section>
        <section className="metrics">
          <h2>24-hour profile</h2>
          <dl>
            <Metric
              name="Peak concentration"
              value={data?.peak_value.toFixed(2)}
              unit="mg/L"
            />
            <Metric
              name="Peak time"
              value={data?.peak_time.toFixed(2)}
              unit="h"
            />
            <Metric
              name="Half-life"
              value={data?.half_life.toFixed(2)}
              unit="h"
            />
            <Metric
              name="AUC · 0–24 h"
              value={data?.auc.toFixed(2)}
              unit="mg·h/L"
            />
          </dl>
          <div className="cross">
            Modeled threshold return
            <strong>{data ? crossing(data) : "—"}</strong>
          </div>
        </section>
        <section className="chart">
          <h2>
            Concentration · mg/L{" "}
            {data && <em>Threshold {data.threshold.toFixed(1)}</em>}
          </h2>
          <div className="plot">
            {data ? (
              <Curve data={data} index={index} color={color} />
            ) : (
              <p>
                {error ? "No simulation available" : "Calculating profile…"}
              </p>
            )}
          </div>
        </section>
        <section className="timeline">
          <h2>Selected time</h2>
          <strong>{data ? data.time[index].toFixed(2) + " h" : "—"}</strong>
          <input
            aria-label="Simulation time"
            type="range"
            min="0"
            max="199"
            disabled={!data}
            aria-valuetext={data && data.time[index].toFixed(2) + " hours"}
            value={index}
            onChange={(e) => seek(Number(e.target.value))}
          />
          <div className="current">
            {data && data.levels[index].toFixed(2) + " mg/L"}
          </div>
          <div className="state">
            {data &&
              (above
                ? "Above modeled threshold"
                : "At or below modeled threshold")}
          </div>
        </section>
      </div>
    </main>
  );
}
