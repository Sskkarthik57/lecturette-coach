"""Settings for the Lecturette Coach. Edit these values to tune the app."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = Path(os.environ.get("LC_DATA_DIR", ROOT / "data"))  # override only for testing
RECORDINGS_DIR = DATA_DIR / "recordings"
DB_PATH = DATA_DIR / "coach.db"
STATIC_DIR = ROOT / "static"

# Speech-to-text (runs locally). Options: "base.en" (faster), "small.en" (better), "medium.en" (best, slow)
WHISPER_MODEL = "small.en"

# Local AI coach via Ollama
OLLAMA_URL = "http://127.0.0.1:11434"
OLLAMA_MODEL = "qwen3:4b-instruct"
OLLAMA_TIMEOUT_SEC = 900

HOST = "127.0.0.1"
PORT = 8765

DATA_DIR.mkdir(exist_ok=True)
RECORDINGS_DIR.mkdir(exist_ok=True)
