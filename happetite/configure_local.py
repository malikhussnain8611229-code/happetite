"""Configure native PostgreSQL and Compose Redis for local development."""
from getpass import getpass
from pathlib import Path
import os


ROOT = Path(__file__).resolve().parent


def configure():
    password = getpass("Local PostgreSQL and Redis password: ")
    if not password.strip() or password != password.strip() or "\n" in password or "\r" in password:
        raise SystemExit("Enter a nonempty password without leading or trailing spaces.")
    if any(char in password for char in ("'", '"', "$", "#")):
        raise SystemExit("For this local setup, choose a password without quotes, dollar signs, or #.")

    destination = ROOT / ".env"
    settings = {
        "DJANGO_SETTINGS_MODULE": "config.settings.dev",
        "POSTGRES_DB": "happetite",
        "POSTGRES_USER": "happetite",
        "POSTGRES_PASSWORD": password,
        "POSTGRES_HOST": "127.0.0.1",
        "POSTGRES_PORT": "5432",
        "REDIS_PASSWORD": password,
        "REDIS_PORT": "6379",
    }
    source = destination if destination.exists() else ROOT / ".env.example"
    lines = []
    written = set()
    for line in source.read_text(encoding="utf-8").splitlines():
        key, separator, _ = line.partition("=")
        key = key.strip()
        if separator and key in settings:
            if key in written:
                continue
            written.add(key)
            line = f"{key}={settings[key]}"
        elif separator and key == "REDIS_URL":
            # Local Compose Redis uses REDIS_PASSWORD. Keep the old URL available as a comment.
            line = f"# {line}"
        lines.append(line)
    lines.extend(f"{key}={value}" for key, value in settings.items() if key not in written)

    temporary = ROOT / ".env.tmp"
    with os.fdopen(os.open(temporary, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600),
                   "w", encoding="utf-8") as handle:
        handle.write("\n".join(lines) + "\n")
    temporary.replace(destination)
    print("Saved local PostgreSQL and Redis settings to happetite/.env.")


if __name__ == "__main__":
    configure()
