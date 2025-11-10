# backup.py

import os
import shutil
from datetime import datetime
from dotenv import load_dotenv

load_dotenv()

LIBRARY_PATH = os.getenv("LIBRARY_PATH")
DESKTOP = os.path.join(os.path.expanduser("~"), "Desktop")
BACKUP_PATH = os.path.join(DESKTOP, "last_backup.zip")


def make_backup():
    # Remove prvious backup
    if os.path.exists(BACKUP_PATH):
        os.remove(BACKUP_PATH)

    # Exclude logs/cache if present
    def exclude_func(dir, files):
        return [f for f in files if f in ("logs", "cache")]
    shutil.make_archive(BACKUP_PATH[:-4], 'zip', LIBRARY_PATH, logger=None)
    print(f"Backup created at {BACKUP_PATH}")

if __name__ == "__main__":
    make_backup()