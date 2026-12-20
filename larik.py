"""Larik. Spotify Desktop on macOS or Windows and an optional read-only LAN display."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
from http.cookies import SimpleCookie
from threading import Thread, RLock, Event
import hmac, ipaddress, json, math, secrets, socket, subprocess, sys, time, webbrowser
from collections import deque
from functools import lru_cache
BASE=Path(__file__).resolve().parent
WEB=BASE
stop=Event()
lock=RLock()
clock=time.monotonic
PIN='%06d'%secrets.randbelow(1000000)
COOKIE=secrets.token_hex(24)
TRIES=deque(maxlen=12)
HOSTS=[]
LAN=[]
PORT=8765
viewer_bottom=True
ASSETS={'index.html':'text/html; charset=utf-8','app.css':'text/css','app.js':'text/javascript','lyrics.js':'text/javascript','effects.js':'text/javascript','cover.png':'image/png','studio.png':'image/png','wanted.mp3':'audio/mpeg','fonts.txt':'text/plain','Display.ttf':'font/ttf','Text.ttf':'font/ttf','Bold.ttf':'font/ttf','logo.svg':'image/svg+xml'}
networks=list(map(ipaddress.ip_network,['192.168.0.0/16','172.16.0.0/12','10.0.0.0/8','169.254.0.0/16']))
def local_ip(s):
    try:return any(ipaddress.ip_address(s) in n for n in networks)
    except ValueError:return False
def interfaces():
    found=[]
    if sys.platform=='darwin':
        for n in range(10):
            try:
                val=subprocess.run(['/usr/sbin/ipconfig','getifaddr','en'+str(n)],capture_output=True,timeout=1,text=True).stdout.strip()
                if local_ip(val):found.append(val)
            except (OSError,subprocess.TimeoutExpired):pass
    if sys.platform=='win32':
        # Resolve only local, active adapter addresses. Windows host name
        # resolution alone can omit Wi-Fi if multiple adapters are present.
        try:
            data=subprocess.run(['ipconfig.exe'],capture_output=True,timeout=4).stdout
            for raw in data.splitlines():
                if b'IPv4' in raw and b':' in raw:
                    address=raw.split(b':',1)[1].strip().split(b'(')[0].strip().decode('ascii','ignore')
                    if local_ip(address):found.append(address)
        except (OSError,subprocess.TimeoutExpired):pass
    if not found:
        try:found.extend(ip for ip in socket.gethostbyname_ex(socket.gethostname())[2] if local_ip(ip))
        except OSError:pass
    return list(dict.fromkeys(found))
def snapshot(name='',artist='',duration=0.,pos=0.,playing=False,status='off'):
    return dict(title=name,artist=artist,duration=duration,pos=pos,playing=playing,status=status,at=clock())
def parse_spotify(text):
    text=text.strip()
    if text in ('off','idle'):return snapshot(status=text)
    state,dur,pos,artist,name=text.split('\n',4)
    dur=float(dur)/1000
    pos=float(pos.replace(',','.'))
    if not 0<dur<86400 or not math.isfinite(pos):raise ValueError()
    return snapshot(name[:300],artist[:200],dur,max(0,min(dur,pos)),state=='playing','ready')
def current(s):
    return min(s['duration'],s['pos']+(max(0,clock()-s['at']) if s['playing'] else 0))
def identity(s):return (s['title'],s['artist'],s['duration'])
demo=snapshot('Wanted','Larik',43.2,0,False,'ready')
live=snapshot(status='waiting')
mode='spotify' if sys.platform in ('darwin','win32') and '--demo' not in sys.argv else 'demo'
rev=1; track=1; effect=0; shift=0; lyrics=''; last_pc=-100.; cache={}
def changed():
    global track,rev,lyrics,shift
    track+=1;rev+=1
    lyrics,shift=cache.get(identity(live),('',0)) if mode=='spotify' else ('',0)
def set_live(s):
    global live
    with lock:
        prev=live;live=s
        if mode=='spotify' and identity(s)!=identity(prev): changed()
def poll_spotify():
    if sys.platform=='win32':
        from spotify_windows import run
        run(stop,lambda:mode=='spotify',lambda data:set_live(snapshot(**data)))
        return
    first=True;errors=0
    while not stop.is_set():
        if mode!='spotify':stop.wait(.3);continue
        try:
            proc=subprocess.run(['/usr/bin/osascript',str(BASE/'Spotify.applescript')],text=True,capture_output=True,timeout=90 if first else 5)
            first=False
            if proc.returncode:
                if '-1743' in proc.stderr:
                    set_live(snapshot(status='denied'));stop.wait(4);continue
                raise ValueError()
            new=parse_spotify(proc.stdout)
            errors=0;set_live(new)
        except (ValueError, OSError,subprocess.TimeoutExpired):
            errors+=1
            if errors>=3:set_live(snapshot(status='error'))
            stop.wait(1.5)
        stop.wait(.23 if live['status']=='ready' else 1.4)
def get_state(ver,host):
    global last_pc
    with lock:
        if not host:last_pc=clock()
        s=demo if mode=='demo' else live
        pos=current(s)
        payload={k:v for k,v in s.items() if k!='at'}
        payload.update(pos=pos,playing=s['playing'] and pos<s['duration'],mode=mode,rev=rev,track=track,shift=shift,effect=effect,viewerBottom=viewer_bottom)
        if str(rev)!=ver:payload['lyrics']=lyrics
        if host:payload['online']=clock()-last_pc<4
        return payload
def control(d):
    global mode,rev,effect,shift,lyrics,demo,viewer_bottom
    with lock:
        if 'mode' in d:
            if d['mode'] not in ('demo','spotify'):raise ValueError()
            if mode!=d['mode']:
                mode=d['mode'];demo=snapshot('Wanted','Larik',43.2,0,False,'ready');changed()
        if 'viewerBottom' in d:
            if not isinstance(d['viewerBottom'],bool):raise ValueError()
            viewer_bottom=d['viewerBottom']
        if 'effect' in d:
            v=int(d['effect'])
            if not 0<=v<=6:raise ValueError()
            effect=v
        if 'shift' in d or 'adjust' in d or 'lyrics' in d:
            if d.get('track')!=track:return False
            if 'shift' in d or 'adjust' in d:
                # Apply consecutive key taps to the latest server offset, not
                # the last value the browser had time to display.
                target=float(d['shift']) if 'shift' in d else shift+float(d['adjust'])
                if not math.isfinite(target):raise ValueError()
                shift=max(-30,min(30,round(target,2)))
            if 'lyrics' in d:
                if mode!='spotify' or not live['title']:return False
                if not isinstance(d['lyrics'],str) or len(d['lyrics'])>65000:raise ValueError()
                lyrics=d['lyrics'];shift=0;rev+=1
            if mode=='spotify':
                if len(cache)>100:cache.pop(next(iter(cache)))
                cache[identity(live)]=(lyrics,shift)
        if 'pos' in d and mode=='demo':
            demo.update(pos=max(0,min(43.2,float(d['pos']))),playing=d.get('playing') is True,at=clock())
    return True
@lru_cache(maxsize=20)
def asset(name):return (WEB/name).read_bytes()
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def allowed(self):
        host=self.headers.get('Host','')
        self.host=self.client_address[0]=='127.0.0.1' and host in ('127.0.0.1:'+str(PORT),'localhost:'+str(PORT))
        return self.host or (local_ip(self.client_address[0]) and host in HOSTS)
    def paired(self):
        try:
            key=SimpleCookie(self.headers.get('Cookie','')).get('larik_pc')
            return bool(key and hmac.compare_digest(key.value,COOKIE))
        except Exception:return False
    def send_bytes(self,data,typ='application/json; charset=utf-8',code=200,headers=None):
        self.send_response(code)
        self.send_header('Content-Type',typ)
        self.send_header('Content-Length',str(len(data)))
        self.send_header('Cache-Control','no-store' if 'json' in typ or 'html' in typ else 'private, max-age=3600')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('Referrer-Policy','no-referrer')
        self.send_header('Content-Security-Policy',"default-src 'self'; connect-src 'self' https://lrclib.net; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'")
        for key,val in (headers or {}).items():self.send_header(key,val)
        self.end_headers()
        try:self.wfile.write(data)
        except (BrokenPipeError,ConnectionResetError):pass
    def respond(self,obj,code=200,headers=None):
        self.send_bytes(json.dumps(obj,ensure_ascii=False).encode(),code=code,headers=headers)
    def do_GET(self):
        if not self.allowed():return self.respond({},403)
        parsed=urlsplit(self.path);path=parsed.path
        if path=='/api/config':
            obj={'role':'host' if self.host else 'viewer','paired':self.host or self.paired(),
                 'platform':sys.platform,'canSync':sys.platform in ('darwin','win32')}
            if self.host:obj.update(pin=PIN,addresses=['http://'+h for h in HOSTS])
            return self.respond(obj)
        if path=='/api/state':
            if not self.host and not self.paired():return self.respond({},401)
            return self.respond(get_state(parse_qs(parsed.query).get('v',[''])[0],self.host))
        name='index.html' if path=='/' else path[1:]
        if name not in ASSETS or not (WEB/name).is_file():return self.respond({},404)
        data=asset(name)
        if name=='index.html':data=data.replace(b'data-build="preview"',b'data-build="local"')
        if name=='wanted.mp3':
            if not self.host:return self.respond({},403)
            h={'Accept-Ranges':'bytes'}
            r=self.headers.get('Range','')
            if r.startswith('bytes='):
                try:
                    a,b=r[6:].split('-');a=int(a or 0);b=min(int(b or len(data)-1),len(data)-1)
                    if not 0<=a<=b:raise ValueError()
                except ValueError:return self.respond({},416)
                h['Content-Range']='bytes %s-%s/%s'%(a,b,len(data))
                return self.send_bytes(data[a:b+1],ASSETS[name],206,h)
            return self.send_bytes(data,ASSETS[name],headers=h)
        return self.send_bytes(data,ASSETS[name])
    def do_POST(self):
        if not self.allowed() or self.headers.get('Origin')!='http://'+self.headers.get('Host','') or self.headers.get_content_type()!='application/json':
            return self.respond({},403)
        try:
            size=int(self.headers.get('Content-Length',0))
            if not 0<size<=350000:raise ValueError()
            d=json.loads(self.rfile.read(size))
            if not isinstance(d,dict):raise ValueError()
            if self.path=='/api/pair' and not self.host:
                with lock:
                    if len(TRIES)>=12 and clock()-TRIES[0]<60:return self.respond({},429)
                    if not hmac.compare_digest(str(d.get('pin','')),PIN):
                        TRIES.append(clock());return self.respond({},401)
                    return self.respond({'ok':True},headers={'Set-Cookie':'larik_pc='+COOKIE+'; Path=/; HttpOnly; SameSite=Strict'})
            if self.path=='/api/control' and self.host:
                if not control(d):return self.respond({},409)
                return self.respond(get_state(str(d.get('v','')),True))
            return self.respond({},403)
        except (TypeError,ValueError,OverflowError):return self.respond({},400)
class Server(ThreadingHTTPServer):
    def verify_request(self,request,client_address):
        request.settimeout(8)
        return client_address[0]=='127.0.0.1' or local_ip(client_address[0])
def main():
    global LAN,HOSTS,PORT,viewer_bottom
    viewer_bottom='--pc' not in sys.argv
    share=any(flag in sys.argv for flag in ('--pc','--share'))
    if '--menu' in sys.argv and not share:
        print('\n  LARIK   /   Spotify Desktop\n')
        print('  1    Komputer ini atau monitor berkabel')
        print('  2    HP, tablet, atau komputer lain di Wi-Fi yang sama')
        print('       Pilih 2 hanya di jaringan pribadi. Koneksi lokal memakai HTTP.')
        try:
            choice=input('\n  Pilih 1 atau 2 [1]  ').strip()
        except (EOFError,KeyboardInterrupt):
            return
        share=choice=='2'
    LAN=interfaces() if share else []
    if share and not LAN:
        print('  Alamat jaringan belum ditemukan. Mode lokal aktif. Sambungkan Wi-Fi lalu jalankan ulang.')
        share=False
    addr='0.0.0.0' if share else '127.0.0.1'
    try:server=Server((addr,PORT),Handler)
    except OSError:server=Server((addr,0),Handler)
    PORT=server.server_port
    HOSTS=[ip+':'+str(PORT) for ip in LAN]
    url='http://127.0.0.1:'+str(PORT)
    print('\n  LARIK   /   '+('Wi-Fi' if share else 'Lokal')+'\n')
    print('  Komputer utama   '+url)
    for host in HOSTS:print('  Layar kedua      http://'+host)
    if share:print('  PIN layar kedua  '+PIN)
    print('\n  Biarkan Terminal terbuka. Tekan Control+C untuk berhenti.\n',flush=True)
    if sys.platform in ('darwin','win32'):Thread(target=poll_spotify,daemon=True).start()
    if '--no-open' not in sys.argv:webbrowser.open(url)
    try:server.serve_forever()
    except KeyboardInterrupt:print('\n  Larik berhenti.')
    finally:stop.set();server.server_close()
if __name__=='__main__': main()
