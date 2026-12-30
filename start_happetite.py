"""Run the local Happetite services in one terminal."""
import argparse
from hashlib import sha256
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import time
from urllib.error import URLError
from urllib.request import urlopen
import venv


ROOT = Path(__file__).resolve().parent
BACKEND = ROOT / "happetite"
FRONTEND = ROOT / "frontend"
WINDOWS = os.name == "nt"


def run(command, cwd, description, env=None):
    print(description, flush=True)
    if subprocess.run(command, cwd=cwd, env=env).returncode:
        raise RuntimeError(description + " failed. See the error above.")


def install_if_changed(marker, files, command, cwd, description):
    digest = sha256()
    for file in files:
        digest.update(file.read_bytes())
    value = digest.hexdigest()
    if marker.is_file() and marker.read_text(encoding="utf-8") == value:
        return
    run(command, cwd, description)
    marker.write_text(value, encoding="utf-8")


def require_free_port(port):
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
            if WINDOWS:
                probe.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
            else:
                probe.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            probe.bind(("127.0.0.1", port))
    except OSError as exc:
        raise RuntimeError(f"Port {port} is unavailable on 127.0.0.1: {exc}") from exc


def wait_for_http(process, url, name):
    for _ in range(60):
        if process.poll() is not None:
            raise RuntimeError(f"{name} stopped during startup. See the output above.")
        try:
            with urlopen(url, timeout=1) as response:
                if response.status == 200:
                    return
        except (URLError, TimeoutError):
            time.sleep(0.5)
    raise RuntimeError(f"{name} did not respond at {url}.")


def stop(process):
    if process.poll() is None:
        process.terminate()
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()


def start(args):
    if sys.version_info[:2] not in {(3, 12), (3, 13)}:
        raise RuntimeError("Use Python 3.12 or 3.13 to start Happetite.")
    if not all(1024 <= port <= 65535 for port in (args.frontend_port, args.backend_port)):
        raise RuntimeError("Use ports between 1024 and 65535.")
    if args.frontend_port == args.backend_port:
        raise RuntimeError("Use different ports for React and Django.")
    require_free_port(args.backend_port)
    require_free_port(args.frontend_port)
    node = shutil.which("node")
    npm = shutil.which("npm.cmd" if WINDOWS else "npm")
    if not node or not npm:
        raise RuntimeError("Install Node.js 24 with npm and reopen the terminal.")
    if not (BACKEND / ".env").is_file():
        run([sys.executable, "configure_local.py"], BACKEND, "Configure the local database and Redis")
    virtualenv = BACKEND / ".venv"
    python = virtualenv / ("Scripts/python.exe" if WINDOWS else "bin/python")
    if not python.is_file():
        print("Creating the Python virtual environment", flush=True)
        venv.EnvBuilder(with_pip=True).create(virtualenv)
    install_if_changed(
        virtualenv / ".happetite-requirements", [BACKEND / "requirements-dev.txt", BACKEND / "requirements.txt"],
        [python, "-m", "pip", "install", "-r", "requirements-dev.txt"], BACKEND, "Install Python dependencies",
    )

    django_env = {
        **os.environ,
        "DJANGO_SETTINGS_MODULE": "config.settings.dev",
        "FRONTEND_BASE_URL": f"http://localhost:{args.frontend_port}",
        "FRONTEND_ORIGINS": f"http://localhost:{args.frontend_port},http://127.0.0.1:{args.frontend_port}",
    }
    manage = [python, "manage.py"]
    run(
        manage + ["shell", "-c", "from django.db import connection; connection.ensure_connection()"],
        BACKEND, "Check PostgreSQL. If this fails, check the service and happetite/.env", django_env,
    )
    redis_check = manage + ["shell", "-c", "from django.core.cache import cache; cache.get('happetite-startup-check')"]
    redis = subprocess.run(redis_check, cwd=BACKEND, env=django_env, capture_output=True, text=True)
    if redis.returncode == 0:
        print("Connected to the configured Redis service", flush=True)
    else:
        docker = shutil.which("docker")
        if not docker:
            print(redis.stderr, file=sys.stderr)
            raise RuntimeError("Start your configured Redis service or install Docker for the included Redis service.")
        run(
            [docker, "compose", "-f", "compose.redis.yml", "up", "-d", "--wait"], BACKEND,
            "Start Redis. If this fails, check Docker and the Redis settings in happetite/.env",
        )
        run(redis_check, BACKEND, "Check the Django connection to Redis", django_env)
    run(manage + ["migrate", "--noinput"], BACKEND, "Apply any pending database migrations", django_env)
    seed = manage + ["seed_sample_menu"]
    if not args.sample_menu:
        seed.append("--if-empty")
    run(seed, BACKEND, "Check for sample menu and stock", django_env)

    if args.demo_rider:
        run(manage + ["seed_demo_rider"], BACKEND, "Add the local demo rider and deliveries", django_env)

    modules = FRONTEND / "node_modules"
    vite = modules / "vite" / "bin" / "vite.js"
    marker = modules / ".happetite-package-lock"
    if not vite.is_file():
        marker.unlink(missing_ok=True)
    install_if_changed(
        marker, [FRONTEND / "package-lock.json", FRONTEND / "package.json"],
        [npm, "ci"], FRONTEND, "Install frontend dependencies",
    )

    backend_url = f"http://127.0.0.1:{args.backend_port}"
    frontend_url = f"http://localhost:{args.frontend_port}"
    vite_env = {
        **os.environ,
        "VITE_BACKEND_ORIGIN": backend_url,
        "VITE_BACKEND_WS_ORIGIN": f"ws://127.0.0.1:{args.backend_port}",
    }
    children = []
    try:
        backend = subprocess.Popen(
            [python, "-m", "daphne", "-b", "127.0.0.1", "-p", str(args.backend_port), "config.asgi:application"],
            cwd=BACKEND, env=django_env,
        )
        children.append(backend)
        wait_for_http(backend, f"{backend_url}/health/", "Django")
        frontend = subprocess.Popen(
            [node, vite, "--host", "127.0.0.1", "--port", str(args.frontend_port), "--strictPort"],
            cwd=FRONTEND, env=vite_env,
        )
        children.append(frontend)
        wait_for_http(frontend, f"http://127.0.0.1:{args.frontend_port}/health/", "React and its API proxy")
        print(f"\nHappetite is ready at {frontend_url}\nPress Ctrl+C to stop Django and React.", flush=True)
        while all(child.poll() is None for child in children):
            time.sleep(0.5)
        raise RuntimeError("An app server stopped. See the output above.")
    finally:
        for child in reversed(children):
            stop(child)


def main():
    if WINDOWS and sys.version_info[:2] not in {(3, 12), (3, 13)}:
        launcher = shutil.which("py")
        if launcher:
            for version in ("-3.13", "-3.12"):
                check = subprocess.run([launcher, version, "-c", "import sys"], capture_output=True)
                if check.returncode == 0:
                    return subprocess.call([launcher, version, "-u", str(Path(__file__).resolve()), *sys.argv[1:]])
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sample-menu", action="store_true", help="Add sample menu items and starter stock.")
    parser.add_argument("--demo-rider", action="store_true", help="Add a local demo rider and five deliveries.")
    parser.add_argument("--backend-port", type=int, default=8009)
    parser.add_argument("--frontend-port", type=int, default=3000)
    args = parser.parse_args()
    try:
        start(args)
    except KeyboardInterrupt:
        print("\nStopped Happetite.")
        return 0
    except (OSError, RuntimeError) as exc:
        print(f"\nHappetite could not start: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
