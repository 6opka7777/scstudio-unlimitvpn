"""Deploy over OpenSSH to a Docker Compose host."""
import pathlib
import re
import subprocess

host = input("SSH (user@host): ").strip()
domain = input("DNS name: ").strip()
if not re.fullmatch(r"[\w][\w.-]*@[a-zA-Z0-9][a-zA-Z0-9.-]*", host):
    raise SystemExit("Invalid SSH host")
if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9.-]+\.[A-Za-z]{2,}", domain):
    raise SystemExit("Invalid domain")

def run(*args):
    subprocess.run(args, check=True, cwd=pathlib.Path(__file__).resolve().parent)

run("ssh", host, "docker compose version && mkdir -p scstudio-unlimitvpn")
run("scp", "index.html", "qr.js", "vault.js", "server.mjs", "issue.mjs", "bot.mjs", "Dockerfile", ".dockerignore", "compose.yaml", "Caddyfile",
    host + ":scstudio-unlimitvpn/")
run("ssh", host, "cd scstudio-unlimitvpn && echo SITE=" + domain +
    " > .env && docker compose up -d && docker compose ps")

