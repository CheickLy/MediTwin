# Model and development notes

The initial gut value is dose divided by 0.6 times body weight. The gut loses material at rate ka, and blood receives that flow and eliminates material at rate ke. The browser uses the difference of exponentials, factored with expm1 for numerical stability. At equal rates it uses the limiting expression G₀ ka t exp(−ka t). Both solvers use the same clearance factors, 200 evenly spaced samples from 0 to 24 hours, sampled peak, log(2)/ke half-life and trapezoidal AUC. A threshold return is the first post-peak sample at or below the threshold. Time resolution is about 7.24 minutes. The sampled peak can differ from the continuous maximum.

## HTTP API

- GET `/api/health` returns JSON with status ok and service meditwin-api.
- GET `/api/simulate` accepts the following query parameters. Invalid values return HTTP 422. The backend also accepts unprefixed routes for direct local use.

| Parameter | Range | API default |
|---|---|---|
| weight | integer 40–150 kg | 70 (UI starts at 88) |
| gen_factor | 0.5–2.5 | 1 |
| substance | pill, caffeine, alcohol | pill |
| dose | 50–1000 mg | 500 |
| age | integer 12–90 | 18 |
| liver_health | 0.4–1.4 | 1 |

The response contains time (hours), levels (mg/L), peak_value, peak_time, half_life, auc (mg·h/L), threshold, is_toxic (any sample above threshold), crossing_status and crossing_time. Only `returned` has a numeric crossing_time. Both `never_exceeded` and `still_above` return null. The legacy hours_to_safe field retains 0 and 24 as sentinels. Always use the explicit status for display.

## Verification

```powershell
python -m pytest backend
python tests/equivalence.py
npm --prefix frontend test -- --watchAll=false --runInBand
npm --prefix frontend run build
npm --prefix tests ci
cd tests
npx playwright install chromium
python -m uvicorn preview:app --port 3012
```

In a second terminal run `node tests/browser.cjs` from the root. The local harness serves the optimized frontend and real FastAPI endpoints together. It does not emulate Vercel's build or function packaging. Screenshots and recordings go to test-results. Chromium uses reduced motion and software WebGL for repeatable framing. The suite exercises eight viewports, network failures, retry, stale requests and disabled WebGL.

The 290-case comparison runs the actual browser module in Node against SciPy for both defaults and a Cartesian product of substance, weight, dose, age, metabolism and liver-health boundaries. Numeric differences must be at most 1e−5 + 1e−6 × |reference| per value. Classifications and nullability must agree exactly. Tiny solver differences near a threshold may cause verification to be withheld.


## Deployment

Use the repository root and the Services preset in Vercel. The [configuration](../vercel.json) builds the React app in frontend and runs main:app from backend. Requests under /api go to FastAPI. Both services use the same origin, so preview and production need no API URL variable. For local development, ALLOWED_ORIGINS defaults to http://localhost:3000.

Run npx vercel deploy from the root to create a preview. Check /api/health and /api/simulate for JSON before releasing. Set DEMO to the preview origin to run the browser tests against it.
