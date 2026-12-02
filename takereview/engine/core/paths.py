"""Where TakeReview keeps its data. Original media is never written to."""
import os
from pathlib import Path

def data_dir() -> Path:
    base = os.environ.get("TAKEREVIEW_HOME") or os.path.join(
        os.environ.get("APPDATA") or str(Path.home() / ".local" / "share"), "TakeReview")
    p = Path(base)
    for sub in ("", "logs", "proxies", "models"):
        (p / sub).mkdir(parents=True, exist_ok=True)
    return p

def log_file() -> Path: return data_dir() / "logs" / "takereview.log"
def proxy_dir() -> Path: return data_dir() / "proxies"
def models_dir() -> Path: return data_dir() / "models"
def db_file() -> Path: return data_dir() / "workspace.sqlite"
def settings_file() -> Path: return data_dir() / "settings.json"
