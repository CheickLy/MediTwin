"""Serve a built frontend for local browser checks."""
from pathlib import Path
import sys

from fastapi.staticfiles import StaticFiles

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "backend"))
from main import app as backend

app = backend
app.mount("/", StaticFiles(directory=root / "frontend/build", html=True))
