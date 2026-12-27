# MediTwin

[Try MediTwin](https://medi-twin.vercel.app) · [Mobile view](docs/mobile.png)

MediTwin plots how a dose moves from the gut into the bloodstream over 24 hours. Try switching from the pill to caffeine, then move the time slider. The white dot marks the peak. The other dot tracks the time you picked, and the 3D model turns red when that sample is above the modeled threshold.

![MediTwin with the 24-hour concentration curve and 3D model](docs/desktop.png)

The parameters are simplified for teaching. Don't use the results to make dosing or safety decisions.

## Why run the model twice?

The browser solves the equations directly so the graph updates as you drag a slider. When you stop, FastAPI runs the same model with SciPy's `odeint`. The app checks all 200 samples before showing **SciPy verified**. If the request fails, you can [keep using the graph](docs/fallback.png) and retry the check.

```mermaid
flowchart LR
  A[React] --> B[Browser calculation]
  A -->|/api/simulate| C[FastAPI on Vercel]
  C --> D[NumPy and SciPy]
  B --> E[Compare results]
  D --> E
  E --> F[Recharts and Three.js]
```

## Run locally

Use Python 3.12 and Node 24. From the repo root, start the API in a virtual environment.

```sh
python -m pip install -r backend/requirements-dev.txt
python -m uvicorn main:app --app-dir backend --reload
```

In another terminal, start React.

```sh
cd frontend
npm ci
npm start
```

Open [localhost:3000](http://localhost:3000). The API defaults to port 8000. To change it, copy `frontend/.env.example` to `frontend/.env.local`, edit `REACT_APP_API_URL` and restart React.

[Model, API and tests](docs/development.md) · [Original demo](https://github.com/user-attachments/assets/f38aa7d4-629b-4ef5-b601-2fbe6ae99824)
