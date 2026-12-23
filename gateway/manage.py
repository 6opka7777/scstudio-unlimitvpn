#!/usr/bin/env python3
"""Issue individual subscriptions for SCStudio-owned devices."""
import base64
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys
import tempfile
from urllib.parse import quote

ROOT = Path('/opt/sc-gateway')
PUBLIC = Path('/var/lib/sc-feeds')
HOST = 'unlimited1.scstudio.tech'
METHOD = 'aes-256-gcm'


def locations(raw):
    text = raw.decode('utf-8-sig').strip()
    if '://' not in text:
        compact = ''.join(text.split())
        text = base64.b64decode(compact + '=' * (-len(compact) % 4),
                                altchars=b'-_', validate=True).decode('utf-8-sig')
    lines = [s.strip() for s in text.splitlines() if s.strip()]
    if not lines or not all(re.fullmatch(r'(?:vless|vmess|ss|trojan|socks5?)://[^\s]+', s) for s in lines):
        raise ValueError('Unsupported list. No changes published.')
    return lines


def write(path, data, public=False):
    with tempfile.NamedTemporaryFile(dir=ROOT, delete=False) as f:
        f.write(data)
    os.chmod(f.name, 0o644 if public else 0o600)
    os.replace(f.name, path)


def feed(device):
    auth = base64.urlsafe_b64encode((METHOD + ':' + device['password']).encode()).decode().rstrip('=')
    own = f"ss://{auth}@{HOST}:{device['port']}#" + quote('SCStudio · VPS 1')
    return base64.b64encode('\n'.join([*device['locations'], own]).encode())


def main(action, name):
    if not re.fullmatch('[a-z0-9-]{1,36}', name):
        raise ValueError('Invalid device name')
    import fcntl
    with (ROOT / 'lock').open('a') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        path = ROOT / (name + '.json')
        unit = 'sc-device@' + name
        if action == 'create':
            if path.exists():
                raise ValueError('Device exists')
            used = {json.loads(p.read_text())['port'] for p in ROOT.glob('*.json')}
            port = next(p for p in range(24431, 24531) if p not in used)
            d = dict(port=port, password=secrets.token_urlsafe(32),
                     token=secrets.token_urlsafe(32), locations=[])
            write(path, json.dumps(d).encode())
        else:
            d = json.loads(path.read_text())
        target = PUBLIC / d['token']
        if action == 'delete':
            target.unlink(missing_ok=True)
            subprocess.run(['systemctl','disable','--now',unit], check=True)
            path.unlink()
            (ROOT / (name+'.jsonconf')).unlink(missing_ok=True)
            return
        if action == 'create':
            conf = {
                "log":{"loglevel":"warning"},
                "inbounds":[{"listen":"0.0.0.0","port":d["port"],"protocol":"shadowsocks",
                             "settings":{"method":METHOD,"password":d["password"],"network":"tcp,udp"}}],
                "outbounds":[{"protocol":"freedom","settings":{"domainStrategy":"UseIPv4"}},
                             {"protocol":"blackhole","tag":"deny"}],
                "routing":{"domainStrategy":"IPOnDemand","rules":[
                    {"type":"field","ip":["127.0.0.0/8","0.0.0.0/8","::1","48.102.40.51","224.0.0.0/4"],
                     "outboundTag":"deny"},
                    {"type":"field","port":"25,465,587","outboundTag":"deny"}]}
            }
            write(ROOT / (name+'.jsonconf'), json.dumps(conf).encode())
            subprocess.run(['systemctl','enable','--now',unit],check=True)
        elif action == 'import':
            d['locations'] = locations(sys.stdin.buffer.read())
            write(path,json.dumps(d).encode())
        elif action != 'show':
            raise ValueError('Use create, import, show or delete')
        write(target,feed(d),True)
        print('https://' + HOST + '/s/' + d['token'])


if __name__ == '__main__':
    main(*sys.argv[1:])
