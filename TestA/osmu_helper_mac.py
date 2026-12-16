#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# osmu_helper_mac.py  (v2.6-mac · 배너 자동화 도우미, Mac용)
# v2.6: 대시보드 [파일 넣기]로 고른 PSD를 받아 대표 PSD 폴더에 저장 (/upload)
# Windows 의 osmu_helper.ps1 (v2.4) 과 같은 일을 Mac 에서 해요. 웹 대시보드는 그대로 써요.
#   1) 웹 대시보드(https://osmu-banner.web.app)가 이 Mac 의 http://localhost:47615 로 작업을 보냄
#   2) 다운로드 폴더에 저장된 osmu_plan_*.txt / osmu_confirm_*.txt 도 지켜봄 (로컬 b_dashboard.html 용)
#   3) 받은 작업은 osmu_job.txt 에 적고, 포토샵에 osmu_auto.jsx 를 실행시킴 (AppleScript "do javascript")
# 대표 PSD 폴더는 osmu_config.txt 의 psd_dir= (여러 줄이면 이 Mac 에 실제로 있는 첫 폴더, 없으면 TestA)
# 보안: 127.0.0.1(이 Mac)에서만 받고, 허용한 대시보드 주소(Origin)와 Host 가 맞는 요청만 처리해요.
# 켜기: python3 osmu_helper_mac.py  (창 없이: --quiet)   끄기: Ctrl+C, 웹 [도우미 끄기], 도우미_끄기_mac.command
import glob
import json
import os
import re
import struct
import subprocess
import sys
import time
import urllib.parse
from datetime import datetime
from http.server import BaseHTTPRequestHandler, HTTPServer
from socketserver import ThreadingMixIn

VERSION = '2.6-mac'
PORT = 47615
QUIET = '--quiet' in sys.argv
NO_DOWNLOADS = '--no-downloads' in sys.argv

HERE = os.path.dirname(os.path.abspath(__file__))
ALLOWED = ['https://osmu-banner.web.app', 'https://osmu-banner.firebaseapp.com',
           'http://localhost:5050', 'http://127.0.0.1:5050']   # 웹에 올리기 전 로컬 미리보기 (python3 -m http.server 5050)
if os.environ.get('OSMU_EXTRA_ORIGIN'):
    ALLOWED += os.environ['OSMU_EXTRA_ORIGIN'].split(',')
HOSTS = ['localhost:%d' % PORT, '127.0.0.1:%d' % PORT]
DL = os.path.expanduser('~/Downloads')
JOB_RE = re.compile(r'^osmu_(plan|confirm)_.*\.txt$')


# ---------- 대표 PSD 폴더 (osmu_config.txt) ----------
def read_config():
    cands = []
    cfg = os.path.join(HERE, 'osmu_config.txt')
    if os.path.isfile(cfg):
        with open(cfg, encoding='utf-8-sig', errors='replace') as f:
            for line in f:
                m = re.match(r'^psd_dir\s*=\s*(.+)$', line.strip())
                if not m:
                    continue
                v = m.group(1).strip().strip('"')
                v = re.sub(r'%(\w+)%', lambda x: os.environ.get(x.group(1), x.group(0)), v)  # Windows 식 %VAR%
                v = os.path.expanduser(os.path.expandvars(v))
                if not v:
                    continue
                if not os.path.isabs(v):
                    v = os.path.join(HERE, v)
                cands.append(v.rstrip('/\\') or v)
    if not cands:
        return HERE, False
    for c in cands:
        if os.path.isdir(c):
            return c, True
    return cands[0], True


PDIR, PDIR_SET = read_config()
RDIR = os.path.join(PDIR, 'variations')       # 결과 폴더 (resize_from_pc 가 PSD 옆에 만듦)
VDIR = os.path.join(HERE, 'variations')       # 진행 상황·기록 (TestA)
JDIR = os.path.join(HERE, 'jobs')
os.makedirs(VDIR, exist_ok=True)
os.makedirs(JDIR, exist_ok=True)
HB = os.path.join(VDIR, 'osmu_helper.js')
STATUS = os.path.join(VDIR, 'osmu_status.js')
REVIEW = os.path.join(RDIR, 'osmu_review_data.js')
LOG = os.path.join(VDIR, 'osmu_helper_log.txt')
AUTO = os.path.join(HERE, 'osmu_auto.jsx')
MISSING = [n for n in ('osmu_auto.jsx', 'resize_from_pc_v1.0.jsx') if not os.path.isfile(os.path.join(HERE, n))]


def pdir_ok():
    return os.path.isdir(PDIR)


def find_photoshop():
    if os.environ.get('OSMU_PHOTOSHOP_CMD'):          # 시험용 (평소엔 비워 둠)
        return os.environ['OSMU_PHOTOSHOP_CMD']
    apps = sorted(glob.glob('/Applications/Adobe Photoshop*/Adobe Photoshop*.app'), reverse=True)
    if apps:
        return apps[0]
    try:
        out = subprocess.run(['mdfind', "kMDItemCFBundleIdentifier == 'com.adobe.Photoshop'"],
                             capture_output=True, text=True, timeout=5).stdout.split('\n')
        out = sorted([p for p in out if p.endswith('.app')], reverse=True)
        if out:
            return out[0]
    except Exception:
        pass
    return None


PS = find_photoshop()


def now_ms():
    return int(time.time() * 1000)


def say(m):
    line = '[%s] %s' % (datetime.now().strftime('%m-%d %H:%M:%S'), m)
    if QUIET:
        try:
            with open(LOG, 'a', encoding='utf-8') as f:
                f.write(line + '\n')
        except Exception:
            pass
    else:
        print(line, flush=True)


def write_text(path, text):
    with open(path, 'w', encoding='utf-8', newline='') as f:
        f.write(text)


def read_text(path):
    try:
        with open(path, encoding='utf-8-sig') as f:
            return f.read()
    except Exception:
        return None


def read_js_var(path, name):
    """window.NAME={...};  → {...} 문자열 (없거나 형식이 다르면 None)"""
    t = read_text(path)
    if t is None:
        return None
    t = t.strip()
    pre = 'window.%s=' % name
    if not t.startswith(pre):
        return None
    t = t[len(pre):].strip()
    if t.endswith(';'):
        t = t[:-1]
    return t


def ms_of(path):
    try:
        return int(os.path.getmtime(path) * 1000)
    except Exception:
        return 0


def jbool(b):
    return 'true' if b else 'false'


def jstr(s):
    return json.dumps(s, ensure_ascii=False)


# ---------- 작업 줄 세우기 ----------
state = {'queue': [], 'job': None, 'quit': False}


def beat():
    try:
        write_text(HB, 'window.OSMU_HELPER={"t":%d,"busy":%s,"v":"%s"};' % (now_ms(), jbool(state['job']), VERSION))
    except Exception:
        pass


def enqueue(path, src):
    state['queue'].append(path)
    say('받음 (%s): %s  · 대기 %d개' % (src, os.path.basename(path), len(state['queue'])))


def run_photoshop():
    if os.environ.get('OSMU_PHOTOSHOP_CMD'):
        subprocess.Popen([PS, AUTO], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return
    # $.evalFile 로 부르면 osmu_auto.jsx 안의 $.fileName 이 그 파일 경로가 돼서 TestA 를 찾을 수 있어요
    js = "$.evalFile(new File(%s));" % json.dumps(AUTO)
    bundle = 'com.adobe.Photoshop'
    script = ('with timeout of 3600 seconds\n'
              'tell application id "%s" to do javascript %s\n'
              'end timeout') % (bundle, json.dumps(js))
    subprocess.Popen(['osascript', '-e', script], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def start_next():
    if state['job'] or not state['queue']:
        return
    f = state['queue'].pop(0)
    name = os.path.basename(f)
    mode = 1 if name.startswith('osmu_plan_') else 2
    label = '1단계 미리보기' if mode == 1 else '2단계 최종'
    jid = str(now_ms())
    if not PS or MISSING or not pdir_ok():
        if not PS:
            why = '포토샵을 못 찾았어요 (/Applications/Adobe Photoshop ...).'
        elif MISSING:
            why = ', '.join(MISSING) + ' 파일이 이 폴더에 없어요.'
        else:
            why = '대표 PSD 폴더를 못 찾았어요: %s (osmu_config.txt 의 psd_dir, iCloud·구글 드라이브가 켜져 있는지 확인해 주세요)' % PDIR
        j = '{"t":%d,"job":"%s","state":"error","mode":%d,"file":"","started":"","ended":"","steps":[],"msgs":[%s]}' % (now_ms(), jid, mode, jstr(why))
        try:
            write_text(STATUS, 'window.OSMU_STATUS=%s;' % j)
        except Exception:
            pass
        say('  %s 실행 못 함: %s' % (label, why))
        return
    write_text(os.path.join(HERE, 'osmu_job.txt'), 'id=%s\r\nmode=%d\r\nfile=%s\r\npsd_dir=%s\r\n' % (jid, mode, f, PDIR))
    say('%s 시작: %s' % (label, name))
    state['job'] = {'id': jid, 'label': label, 'deadline': time.time() + 30 * 60}
    try:
        run_photoshop()
    except Exception as e:
        say('  포토샵을 부르지 못했어요: %s' % e)
        state['job'] = None


def check_job():
    job = state['job']
    if not job:
        return
    t = read_js_var(STATUS, 'OSMU_STATUS')
    mine = bool(t) and ('"job":"%s"' % job['id']) in t
    if mine and '"state":"done"' in t:
        say('%s 끝. 대시보드에 결과가 떠요.' % job['label'])
        state['job'] = None
    elif mine and '"state":"error"' in t:
        say('%s 끝났지만 문제가 있어요. 대시보드에서 확인해 주세요.' % job['label'])
        state['job'] = None
    elif time.time() > job['deadline']:
        say('  30분이 지나도 안 끝나서 기다리기를 멈췄어요. 포토샵에 확인 창이 떠 있는지 봐 주세요.')
        state['job'] = None


# ---------- 파일 도우미 ----------
def review_files():
    t = read_js_var(REVIEW, 'OSMU_REVIEW')
    if not t:
        return []
    try:
        return json.loads(t).get('files') or []
    except Exception:
        return []


def path_for_url(u):
    if re.match(r'^variations/(preview|export)/[^/\\]+$', u):
        return os.path.join(PDIR, *urllib.parse.unquote(u).split('/'))
    if u.startswith('file:///'):
        return '/' + urllib.parse.unquote(u[len('file://'):]).lstrip('/')
    return None


def psd_size(fp):
    # PSD 머리말: 0~3 '8BPS', 14~17 세로, 18~21 가로 (열지 않고 26바이트만 읽음)
    try:
        with open(fp, 'rb') as f:
            b = f.read(26)
        if len(b) < 26 or b[:4] != b'8BPS':
            return None
        h, w = struct.unpack('>II', b[14:22])
        return w, h
    except Exception:
        return None


def safe_psd_name(n):
    n = os.path.basename(str(n or '').replace('\\', '/'))
    n = re.sub(r'[\x00-\x1f\\/:*?"<>|]', '_', n).strip().lstrip('.')
    if not n or len(n) > 150 or not n.lower().endswith('.psd'):
        return None
    return n


MAX_UPLOAD = 4 * 1024 ** 3


def psd_list_json():
    if not pdir_ok():
        return '[]'
    items = []
    for n in sorted(os.listdir(PDIR)):
        fp = os.path.join(PDIR, n)
        if not n.lower().endswith('.psd') or not os.path.isfile(fp) or n.startswith('._'):
            continue
        z = psd_size(fp) or (0, 0)
        items.append('{"name":%s,"w":%d,"h":%d,"ms":%d,"mb":%s}' % (jstr(n), z[0], z[1], ms_of(fp), round(os.path.getsize(fp) / 1048576.0, 1)))
    return '[' + ','.join(items) + ']'


# ---------- 작은 웹 서버 (127.0.0.1 전용) ----------
REASON = {200: 'OK', 204: 'No Content', 400: 'Bad Request', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 413: 'Payload Too Large', 500: 'Server Error'}


class Handler(BaseHTTPRequestHandler):
    server_version = 'osmu-helper'
    sys_version = ''
    timeout = 2   # 브라우저가 연결만 열어 두고 요청을 안 보내도 멈추지 않게 (Windows 도우미의 ReceiveTimeout 과 같음)

    def log_message(self, *a):
        pass

    def send(self, code, ctype, body, origin, preflight=False):
        self.send_response(code, REASON.get(code))
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Connection', 'close')
        self.send_header('Vary', 'Origin')
        if origin:
            self.send_header('Access-Control-Allow-Origin', origin)
            if preflight:
                self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
                self.send_header('Access-Control-Allow-Headers', 'Content-Type')
                self.send_header('Access-Control-Allow-Private-Network', 'true')
                self.send_header('Access-Control-Max-Age', '600')
        self.end_headers()
        if body:
            self.wfile.write(body)
        self.close_connection = True

    def send_json(self, code, text, origin):
        self.send(code, 'application/json; charset=utf-8', text.encode('utf-8'), origin)

    def do_GET(self):
        self.handle_req()

    def do_POST(self):
        self.handle_req()

    def do_OPTIONS(self):
        self.handle_req()

    def handle_req(self):
        try:
            self._handle()
        except Exception as e:
            say('  요청 처리 중 오류: %s' % e)
            try:
                self.send_json(500, '{"ok":false,"why":"error"}', None)
            except Exception:
                pass

    def _handle(self):
        origin = self.headers.get('Origin')
        ok_origin = bool(origin) and origin in ALLOWED
        host_ok = self.headers.get('Host') in HOSTS
        path, _, query = self.path.partition('?')
        method = self.command
        if not host_ok:
            return self.send_json(403, '{"ok":false,"why":"host"}', None)
        if method == 'OPTIONS':
            if ok_origin:
                return self.send(204, 'text/plain', b'', origin, preflight=True)
            return self.send_json(403, '{"ok":false,"why":"origin"}', None)
        if path == '/ping':
            return self.send_json(200, '{"ok":true,"app":"osmu-helper","v":"%s","originOk":%s}' % (VERSION, jbool(ok_origin)), origin if ok_origin else None)
        if not ok_origin:
            say('  허용하지 않은 곳에서 온 요청을 막았어요: %s' % origin)
            return self.send_json(403, '{"ok":false,"why":"origin"}', None)
        if method == 'POST' and path == '/upload':
            return self.upload(query, origin)
        n = int(self.headers.get('Content-Length') or 0)
        if n > 2 * 1024 * 1024:
            return self.send_json(413, '{"ok":false,"why":"too big"}', origin)
        body = self.rfile.read(n).decode('utf-8', 'replace') if n > 0 else ''

        if method == 'GET' and path == '/status':
            st = read_js_var(STATUS, 'OSMU_STATUS') or 'null'
            return self.send_json(200, '{"ok":true,"v":"%s","quiet":%s,"t":%d,"busy":%s,"queue":%d,"photoshop":%s,"folder":%s,"psdDirOk":%s,"status":%s}' % (
                VERSION, jbool(QUIET), now_ms(), jbool(state['job']), len(state['queue']), jbool(PS), jstr(PDIR), jbool(pdir_ok()), st), origin)
        if method == 'GET' and path == '/review':
            t = read_js_var(REVIEW, 'OSMU_REVIEW') or 'null'
            return self.send_json(200, '{"ok":true,"review":%s}' % t, origin)
        if method == 'GET' and path == '/file':
            u = None
            for kv in query.split('&'):
                if kv.startswith('u='):
                    u = urllib.parse.unquote_plus(kv[2:])
            listed = u is not None and any(f.get('url') == u for f in review_files())
            fp = path_for_url(u) if listed else None
            if not fp or not os.path.isfile(fp) or not re.search(r'\.(jpe?g|png)$', fp, re.I):
                return self.send_json(404, '{"ok":false,"why":"not listed"}', origin)
            ct = 'image/png' if fp.lower().endswith('.png') else 'image/jpeg'
            with open(fp, 'rb') as f:
                return self.send(200, ct, f.read(), origin)
        if method == 'GET' and path == '/psds':
            return self.send_json(200, '{"ok":true,"folder":%s,"psdDirOk":%s,"psds":%s}' % (jstr(PDIR), jbool(pdir_ok()), psd_list_json()), origin)
        if method == 'GET' and path == '/report':
            fin = os.path.join(RDIR, 'report.txt')
            pre = os.path.join(RDIR, 'preview', 'report.txt')
            ft, pt = read_text(fin), read_text(pre)
            return self.send_json(200, '{"ok":true,"final":%s,"finalMs":%d,"preview":%s,"previewMs":%d}' % (
                jstr(ft) if ft is not None else 'null', ms_of(fin), jstr(pt) if pt is not None else 'null', ms_of(pre)), origin)
        if method == 'POST' and path == '/open':
            # 정해진 폴더만 열어요 (대표 PSD 폴더, 결과 JPG, 결과 PSD, 미리보기)
            try:
                what = str(json.loads(body).get('what') or '')
            except Exception:
                what = ''
            m = {'folder': PDIR, 'export': os.path.join(RDIR, 'export'), 'psd': os.path.join(RDIR, 'psd'), 'preview': os.path.join(RDIR, 'preview')}
            if what not in m:
                return self.send_json(400, '{"ok":false,"why":"bad folder"}', origin)
            if not os.path.isdir(m[what]):
                return self.send_json(200, '{"ok":false,"why":"none"}', origin)
            subprocess.Popen(['open', m[what]])
            say('폴더 열기: %s' % m[what])
            return self.send_json(200, '{"ok":true}', origin)
        if method == 'POST' and path == '/quit':
            self.send_json(200, '{"ok":true}', origin)
            say('웹 대시보드에서 [도우미 끄기]를 눌러서 꺼요.')
            state['quit'] = True
            return
        if method == 'POST' and path == '/job':
            try:
                o = json.loads(body)
            except Exception:
                o = None
            if not isinstance(o, dict) or not re.match(r'^osmu_(plan|confirm)_[A-Za-z0-9_-]+\.txt$', str(o.get('name') or '')) or not o.get('text'):
                return self.send_json(400, '{"ok":false,"why":"bad job"}', origin)
            fp = os.path.join(JDIR, o['name'])
            write_text(fp, str(o['text']))
            enqueue(fp, '웹 대시보드')
            return self.send_json(200, '{"ok":true,"queued":%d,"busy":%s,"photoshop":%s}' % (len(state['queue']), jbool(state['job']), jbool(PS)), origin)
        return self.send_json(404, '{"ok":false,"why":"no such path"}', origin)


    def upload(self, query, origin):
        # 대시보드 [파일 넣기]: 고른 PSD를 그대로 받아 대표 PSD 폴더에 저장 (같은 이름이면 새 파일로 바꿈)
        name = None
        for kv in query.split('&'):
            if kv.startswith('name='):
                name = urllib.parse.unquote_plus(kv[5:])
        name = safe_psd_name(name)
        n = int(self.headers.get('Content-Length') or 0)
        if not name:
            return self.send_json(400, '{"ok":false,"why":"bad name"}', origin)
        if n <= 0 or n > MAX_UPLOAD:
            return self.send_json(413, '{"ok":false,"why":"too big"}', origin)
        if not pdir_ok():
            return self.send_json(200, '{"ok":false,"why":"nodir"}', origin)
        tmp = os.path.join(PDIR, '.osmu_upload_%d.tmp' % now_ms())
        dst = os.path.join(PDIR, name)
        got = 0
        try:
            self.connection.settimeout(30)
            with open(tmp, 'wb') as f:
                while got < n:
                    b = self.rfile.read(min(1048576, n - got))
                    if not b:
                        break
                    f.write(b)
                    got += len(b)
            z = psd_size(tmp) if got == n else None
            if not z:
                os.remove(tmp)
                return self.send_json(400, '{"ok":false,"why":"%s"}' % ('incomplete' if got < n else 'not psd'), origin)
            os.replace(tmp, dst)
        except Exception as e:
            try:
                os.remove(tmp)
            except Exception:
                pass
            say('  PSD 저장 실패: %s (%s)' % (name, e))
            return self.send_json(500, '{"ok":false,"why":"save"}', origin)
        say('PSD 받음: %s (%dx%d, %.1fMB) → %s' % (name, z[0], z[1], n / 1048576.0, PDIR))
        return self.send_json(200, '{"ok":true,"name":%s,"w":%d,"h":%d,"mb":%s}' % (jstr(name), z[0], z[1], round(n / 1048576.0, 1)), origin)


class Server(ThreadingMixIn, HTTPServer):
    daemon_threads = True    # 요청마다 따로 처리해서, 느린 연결 하나가 다른 요청을 막지 않게
    allow_reuse_address = True   # 막 끈 직후(TIME_WAIT)에도 다시 켜지게. 켜져 있는 도우미가 있으면 macOS 는 여전히 막아요


def scan_downloads(seen, initial=False):
    if NO_DOWNLOADS or not os.path.isdir(DL):
        return
    try:
        names = os.listdir(DL)
    except Exception:
        return      # macOS 가 다운로드 폴더 접근을 막으면 웹 대시보드 길만 써요
    found = []
    for n in names:
        if not JOB_RE.match(n):
            continue
        fp = os.path.join(DL, n)
        key = '%s|%d' % (fp, ms_of(fp))
        if key in seen:
            continue
        seen.add(key)
        if not initial:
            found.append((ms_of(fp), fp))
    for _, fp in sorted(found):
        time.sleep(0.7)
        enqueue(fp, '다운로드 폴더')


def main():
    try:
        srv = Server(('127.0.0.1', PORT), Handler)
    except OSError as e:
        if QUIET:
            say('이미 켜져 있어서 새로 켜지 않았어요 (포트 %d 사용 중).' % PORT)
            sys.exit(0)
        print('포트 %d 를 열 수 없어요. 도우미가 이미 켜져 있는지 확인해 주세요. (%s)' % (PORT, e))
        sys.exit(1)
    srv.timeout = 0.04
    if QUIET:
        say('도우미 v%s 를 창 없이 켰어요. (대표 PSD 폴더: %s)' % (VERSION, PDIR))
    if not pdir_ok():
        say('  대표 PSD 폴더를 못 찾았어요: %s  → osmu_config.txt 의 psd_dir 와 iCloud·구글 드라이브가 켜져 있는지 확인해 주세요.' % PDIR)

    seen = set()
    scan_downloads(seen, initial=True)
    if not QUIET:
        print('')
        print('배너 자동화 도우미 v%s 가 켜졌어요. 이 창은 열어 두세요. (닫거나 Ctrl+C 하면 꺼져요)' % VERSION)
        print('  웹 대시보드  : https://osmu-banner.web.app  (이 Mac 에서 열기)')
        print('  연결 주소    : http://localhost:%d  (이 Mac 안에서만)' % PORT)
        print('  다운로드 폴더: %s  (로컬 b_dashboard.html 용)' % DL)
        print('  대표 PSD 폴더: %s%s' % (PDIR, '  (osmu_config.txt 에서 지정)' if PDIR_SET else ''))
        print('  포토샵       : %s' % (PS or '못 찾았어요 (/Applications/Adobe Photoshop ...). 작업을 받으면 오류로 알려 줘요.'))
        if MISSING:
            print('  빠진 파일    : ' + ', '.join(MISSING))
        print('', flush=True)

    last_beat = last_scan = 0.0
    try:
        while not state['quit']:
            try:
                srv.handle_request()
                t = time.time()
                if t - last_scan >= 2:
                    last_scan = t
                    scan_downloads(seen)
                    check_job()
                    start_next()
                if t - last_beat >= 2:
                    last_beat = t
                    beat()
            except KeyboardInterrupt:
                raise
            except Exception as e:
                say('  오류: %s' % e)
                time.sleep(0.5)
    except KeyboardInterrupt:
        pass
    srv.server_close()
    try:
        os.remove(HB)
    except Exception:
        pass
    say('도우미를 껐어요.')


if __name__ == '__main__':
    main()
