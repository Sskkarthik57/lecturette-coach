"""Start Lecturette Coach and open it in the browser."""
import threading
import webbrowser

import uvicorn

from app import config

if __name__ == "__main__":
    url = f"http://{config.HOST}:{config.PORT}"
    print(f"\n  Lecturette Coach running at {url}\n  Keep this window open. Press Ctrl+C to stop.\n")
    threading.Timer(2.0, lambda: webbrowser.open(url)).start()
    uvicorn.run("app.server:app", host=config.HOST, port=config.PORT, log_level="warning")
