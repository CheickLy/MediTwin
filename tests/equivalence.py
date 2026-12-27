"""Exercise the production JS engine against SciPy, including simultaneous extremes."""
import itertools
import json
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "backend"))
from main import simulate

cases = [{}, {"weight": 88}]
keys = ["substance", "weight", "dose", "age", "gen_factor", "liver_health"]
for values in itertools.product(
    ["pill", "alcohol", "caffeine"], [40, 150], [50, 1000],
    [12, 17, 18, 60, 61, 90], [.5, 2.5], [.4, 1.4]
):
    cases.append(dict(zip(keys, values)))

script = """
const {simulate,agrees}=require('./frontend/src/model');
const cases=JSON.parse(require('fs').readFileSync(0,'utf8'));
let maxLevel=0,maxAuc=0;
for (const [params,server] of cases) {
  const local=simulate(params);
  if(!agrees(local,server)) throw Error(JSON.stringify(params));
  maxLevel=Math.max(maxLevel,...local.levels.map((v,i)=>Math.abs(v-server.levels[i])));
  maxAuc=Math.max(maxAuc,Math.abs(local.auc-server.auc));
}
console.log({cases:cases.length,maxLevel,maxAuc});
"""
payload = [(params, simulate(**params)) for params in cases]
assert {d["crossing_status"] for _, d in payload} == {"never_exceeded", "returned", "still_above"}
subprocess.run(["node", "-e", script], cwd=root, check=True,
               input=json.dumps(payload, allow_nan=False).encode())
