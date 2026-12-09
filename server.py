#!/usr/bin/env python3
"""루틴 퀘스트 로컬 서버.

python3 -m http.server 대신 이걸로 켜면, 앱 기록이 브라우저뿐 아니라
이 폴더의 data/ 안에도 파일로 저장돼요. 브라우저 기록이 지워져도 되살아나요.

    python3 server.py          # http://localhost:5173
"""
import json
import os
import sys
from datetime import date
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(ROOT, 'data')
SAVE = os.path.join(DATA, 'save.json')
KEEP_DAYS = 30  # 날짜별 백업을 며칠치 남길지
MAX_BYTES = 5 * 1024 * 1024


def read_save():
    try:
        with open(SAVE, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return None


def write_atomic(path, text):
    tmp = path + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        f.write(text)
    os.replace(tmp, path)


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    # 수정한 코드가 바로 보이도록 캐시하지 않음
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def send_json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path.split('?')[0] == '/api/load':
            data = read_save()
            return self.send_json(200, {'state': data})
        if self.path.startswith('/data/'):
            return self.send_json(403, {'error': 'forbidden'})
        return super().do_GET()

    def do_POST(self):
        if self.path.split('?')[0] != '/api/save':
            return self.send_json(404, {'error': 'not found'})
        n = int(self.headers.get('Content-Length') or 0)
        if n <= 0 or n > MAX_BYTES:
            return self.send_json(413, {'error': 'size'})
        try:
            payload = json.loads(self.rfile.read(n).decode('utf-8'))
            state = payload['state']
            force = bool(payload.get('force'))
            assert isinstance(state, dict) and state.get('version') == 1
        except Exception:
            return self.send_json(400, {'error': 'bad data'})

        old = read_save()
        # 안전장치: 새로 시작한(빈) 기록이 기존 기록을 덮어쓰지 못하게 함 (초기화 버튼은 force)
        if old and old.get('onboarded') and not state.get('onboarded') and not force:
            return self.send_json(409, {'error': 'would overwrite records', 'state': old})
        if old and not force and (old.get('savedAt') or 0) > (state.get('savedAt') or 0):
            return self.send_json(409, {'error': 'older than saved', 'state': old})

        os.makedirs(DATA, exist_ok=True)
        text = json.dumps(state, ensure_ascii=False)
        write_atomic(SAVE, text)
        # 날짜별 백업 (하루 한 파일, 최근 것만 남김)
        write_atomic(os.path.join(DATA, f'backup-{date.today().isoformat()}.json'), text)
        backups = sorted(f for f in os.listdir(DATA) if f.startswith('backup-') and f.endswith('.json'))
        for f in backups[:-KEEP_DAYS]:
            os.remove(os.path.join(DATA, f))
        return self.send_json(200, {'ok': True})

    def log_message(self, fmt, *args):
        if '/api/' in (args[0] if args else ''):
            return  # 저장 요청은 로그를 남기지 않음 (너무 많아서)
        super().log_message(fmt, *args)


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5173
    # 이 컴퓨터에서만 접속 가능 (같은 와이파이의 다른 기기는 접근 불가)
    srv = ThreadingHTTPServer(('localhost', port), Handler)
    print(f'루틴 퀘스트: http://localhost:{port}  (기록 파일: {DATA})')
    srv.serve_forever()
