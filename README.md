# MediTwin

MediTwin is a pharmacokinetic simulator that shows how blood concentration changes over 24 hours as the body absorbs and eliminates a substance.

[Live demo](https://medi-twin.vercel.app) · [Mobile screenshot](docs/mobile.png)

![MediTwin dashboard showing the simulation controls, 3D model, and concentration curve](docs/desktop.png)

- Choose a pill, caffeine, or alcohol and adjust the dose, body weight, age, metabolic rate, and liver health.
- Move the time slider to inspect the concentration at any point on the curve. The 3D model turns red above the modeled threshold.
- Compare peak concentration, time to peak, half-life, and area under the curve (AUC) across simulations.

MediTwin is for education only. Do not use it to make dosing decisions.

## Tech stack

- Frontend: React, Three.js, React Three Fiber, Recharts
- Backend: Python, FastAPI, NumPy, SciPy
- Hosting: Vercel

## Run locally

Use Python 3.12 and Node.js 24. From the repository root, activate a Python virtual environment and start the API.

```sh
python -m pip install -r backend/requirements.txt
python -m uvicorn main:app --app-dir backend --reload
```

In a second terminal, start the frontend from the repository root.

```sh
cd frontend
npm ci
npm start
```

Open [localhost:3000](http://localhost:3000). The API runs on [localhost:8000](http://localhost:8000/docs).
