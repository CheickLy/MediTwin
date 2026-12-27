import os
from threading import Lock
from typing import Annotated, Literal

from fastapi import FastAPI, Query, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import numpy as np
from scipy.integrate import odeint

app = FastAPI()

origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in origins if o.strip() and o.strip() != "*"],
    allow_credentials=False,
    allow_methods=["GET"],
)

# Serialize access to the stateful LSODA solver within this process.
solver_lock = Lock()


@app.get("/api/health")
@app.get("/health")
def health():
    return {"status": "ok", "service": "meditwin-api"}


def pk_model(y, t, ka, ke):
    gut, blood = y

    dgut_dt = -ka * gut
    dblood_dt = ka * gut - ke * blood

    return [dgut_dt, dblood_dt]


@app.get("/api/simulate")
@app.get("/simulate")
def simulate(
    weight: Annotated[int, Query(ge=40, le=150)] = 70,
    gen_factor: Annotated[float, Query(ge=0.5, le=2.5, allow_inf_nan=False)] = 1.0,
    substance: Literal["pill", "alcohol", "caffeine"] = "pill",
    dose: Annotated[float, Query(ge=50, le=1000, allow_inf_nan=False)] = 500,
    age: Annotated[int, Query(ge=12, le=90)] = 18,
    liver_health: Annotated[float, Query(ge=0.4, le=1.4, allow_inf_nan=False)] = 1.0
):

    t = np.linspace(0, 24, 200)

    age_factor = 1.0

    if age > 60:
        age_factor = 0.85
    elif age < 18:
        age_factor = 0.9

    clearance_factor = (
        gen_factor * liver_health * age_factor
    )

    if substance == "alcohol":
        ka = 2.5
        ke = 0.12 * clearance_factor
        threshold = 8.0

    elif substance == "caffeine":
        ka = 3.5
        ke = 0.08 * clearance_factor
        threshold = 3.0

    else:
        ka = 0.8
        ke = 0.15 * clearance_factor
        threshold = 4.5

    v_dist = weight * 0.6

    y0 = [dose / v_dist, 0]

    with solver_lock:
        sol = odeint(pk_model, y0, t, args=(ka, ke))

    blood_levels = sol[:, 1]

    peak_val = float(np.max(blood_levels))
    peak_idx = np.argmax(blood_levels)

    peak_time = float(t[peak_idx])

    auc = float(np.trapz(blood_levels, t))

    half_life = float(np.log(2) / ke)

    if not np.isfinite([*blood_levels, auc, half_life]).all():
        raise HTTPException(500, "Non-finite simulation result")

    # Preserve the legacy numeric sentinel. Inspect the last level to
    # distinguish an unresolved crossing from one at the last sample.
    hours_to_safe = 0
    crossing_time = None
    status = "never_exceeded"

    if peak_val > threshold:

        after_peak = blood_levels[peak_idx:]

        safe_indices = np.where(after_peak <= threshold)[0]

        if len(safe_indices) > 0:
            hours_to_safe = float(
                t[safe_indices[0] + peak_idx]
            )
            crossing_time = hours_to_safe
            status = "returned"
        else:
            status = "still_above"
            hours_to_safe = 24.0

    return {
        "crossing_time": crossing_time,
        "crossing_status": status,
        "time": t.tolist(),
        "levels": blood_levels.tolist(),
        "peak_value": peak_val,
        "peak_time": peak_time,
        "auc": auc,
        "half_life": half_life,
        "hours_to_safe": hours_to_safe,
        "is_toxic": peak_val > threshold,
        "threshold": threshold
    }
