"""فحص شامل: python run.py mobile <html>  |  python run.py exe <Master-Leader.exe> <name>"""
import os, sys, time, json, glob, subprocess, tempfile, traceback, urllib.request, pathlib
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__))
MODE=sys.argv[1]; TARGET=os.path.abspath(sys.argv[2]); NAME=sys.argv[3] if len(sys.argv)>3 else MODE
OUT=os.path.join(os.environ.get('E2E_OUT') or os.path.join(HERE,'out'), NAME); os.makedirs(OUT, exist_ok=True)
PW=sync_playwright().start(); ERRORS=[]; DIALOGS=[]; R=[]; PROC=None; BR=None; page=None

def hook(pg):
    pg.on('pageerror', lambda e: ERRORS.append(str(e)[:400]))
    def d(dl):
        DIALOGS.append(dl.message[:200])
        try: dl.accept()
        except Exception: pass
    pg.on('dialog', d)

def start():
    global PROC, BR, page
    if MODE=='mobile':
        if BR is None:
            BR=PW.chromium.launch()
            ctx=BR.new_context(viewport={'width':412,'height':915}, is_mobile=True, has_touch=True)
            page=ctx.new_page(); hook(page); page.goto(pathlib.Path(TARGET).as_uri()); time.sleep(4)
        return
    t=time.time(); PROC=subprocess.Popen([TARGET,'--remote-debugging-port=9222'])
    last=None
    while time.time()-t<150:
        try:
            urllib.request.urlopen('http://127.0.0.1:9222/json/version', timeout=2).read()
            BR=PW.chromium.connect_over_cdp('http://127.0.0.1:9222')
            for pg in BR.contexts[0].pages:
                if pg.query_selector('#loginUsername'):
                    page=pg; hook(page); time.sleep(3)
                    ck('app starts and shows login (%.0f s)'%(time.time()-t-3), True); return
            BR.close()
        except Exception as e: last=e
        time.sleep(2)
    raise RuntimeError('app did not start: %s'%last)

def stop():
    """إغلاق عادي من داخل البرنامج، ويجب أن تنتهي العملية وحدها"""
    global BR
    time.sleep(4)
    try: page.evaluate("setTimeout(()=>window.close(),100)")
    except Exception: pass
    end=time.time()+45
    while time.time()<end:
        out=subprocess.run(['tasklist'],capture_output=True,text=True,errors='ignore').stdout
        if 'Master-Leader' not in out: break
        time.sleep(1)
    alive='Master-Leader' in subprocess.run(['tasklist'],capture_output=True,text=True,errors='ignore').stdout
    ck('app closes completely', not alive)
    if alive: subprocess.run('taskkill /F /T /IM Master-Leader*',shell=True); time.sleep(3)
    try: BR.close()
    except Exception: pass

def section(file):
    print('=== '+file, flush=True)
    try: exec(compile(open(os.path.join(HERE,file),encoding='utf-8').read(), file, 'exec'), globals())
    except Exception:
        ck('section %s completed'%file, False, traceback.format_exc()[-700:]); shot('crash_'+file[:-3])
        try: closeAll()
        except Exception: pass

exec(open(os.path.join(HERE,'helpers.py'),encoding='utf-8').read())
try:
    start(); login()
    for f in ['s1_core.py','s2_suppliers.py','s3_years.py','s4_dates.py','s5_sweep.py','s7_round.py']: section(f)
    if MODE=='exe': section('s6_desktop.py')
except Exception:
    ck('run completed', False, traceback.format_exc()[-900:])
ck('no JavaScript errors', not ERRORS, ERRORS[:5])
print('dialogs seen:', len(DIALOGS))
total=len(R); bad=[x for x in R if x.startswith('FAIL')]
summary='%s: %d checks, %d failed'%(NAME,total,len(bad))
print('\n'.join([summary]+bad))
open(os.path.join(OUT,'report.txt'),'w',encoding='utf-8').write('\n'.join([summary]+R+['','errors:']+ERRORS+['','dialogs:']+DIALOGS))
sys.stdout.flush(); os._exit(1 if bad else 0)
