"""Uses the finished app on an emulator like a person would, with the real server: makes a tournament and deletes it again.
python3 test/emulator.py app.apk folder"""
import os, re, subprocess, sys, time
APP = 'com.diegojimeneztamame.ouphetournaments'
apk, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True); log = open(f'{out}/log.txt', 'w'); failed = []
T0 = time.time()
def say(*a): a = (f'{time.time() - T0:4.0f}s', *a); print(*a, flush=True); print(*a, file=log, flush=True)
def adb(*a): return subprocess.run(['adb', *a], capture_output=True, text=True, timeout=180).stdout
def sh(c): return adb('shell', c)
def why(): say('running:', sh(f'pidof {APP}').strip() or 'no'); say('CRASHES', adb('logcat', '-d', '-b', 'crash')[-5000:]); say(adb('logcat', '-d', '-s', 'AndroidRuntime', 'Capacitor/Console', 'OupheIcon', 'ActivityManager:W')[-4000:])
def shot(name): open(f'{out}/{name}.png', 'wb').write(subprocess.run(['adb', 'exec-out', 'screencap', '-p'], capture_output=True, timeout=60).stdout)
def nodes():
    if len(failed) > 3: say('FAIL stuck', failed); why(); sys.exit(1)
    if time.time() - T0 > 1100: shot('too-late'); say('FAIL took too long'); why(); sys.exit(1)
    sh('rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml')
    found = re.findall(r'<node[^>]*>', sh('cat /sdcard/ui.xml'))
    # A slow emulator complains about itself: let it go on.
    for n in found:
        if 'text="Wait"' in n and any("isn't responding" in m or "isn&apos;t responding" in m for m in found):
            say('the emulator is slow:', [t for m in found for t in re.findall(r'text="([^"]+responding)"', m)])
            b = list(map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', n).groups())); sh(f'input tap {(b[0] + b[2]) // 2} {(b[1] + b[3]) // 2}'); time.sleep(6)
    return found
def texts(): return [t for n in nodes() for t in re.findall(r'(?:text|content-desc)="([^"]+)"', n)]
def find(pattern):
    for n in nodes():
        if re.search(rf'(text|content-desc)="({pattern.removeprefix("(?i)")})"', n, re.I if pattern.startswith('(?i)') else 0):
            b = list(map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', n).groups()))
            if b[3] > b[1]: return (b[0] + b[2]) // 2, (b[1] + b[3]) // 2
    return None
def tap(pattern, tries=10):
    for _ in range(tries):
        p = find(pattern)
        if p: sh(f'input tap {p[0]} {p[1]}'); time.sleep(2); return True
        time.sleep(2)
    failed.append(f'not found: {pattern}'); say('FAIL not found', pattern, texts()[:40]); return False
def sees(pattern, tries=12):
    for _ in range(tries):
        got = [t for t in texts() if re.fullmatch(pattern, t)]
        if got: say('ok  ', pattern, got[0]); return got[0]
        time.sleep(2)
    failed.append(f'not seen: {pattern}'); shot(f'problem-{len(failed)}'); say('FAIL not seen', pattern, texts()[:40]); return None
def icons(): return re.findall(rf'{APP}/(\S+)', sh(f'cmd package query-activities --brief -a android.intent.action.MAIN -c android.intent.category.LAUNCHER {APP}'))

say(adb('install', '-r', apk)); say(re.findall(r'version(?:Code|Name)=\S+', sh(f'dumpsys package {APP}'))[:2]); say('icon', icons())
sh('settings put global hide_error_dialogs 1'); time.sleep(20); sh(f'monkey -p {APP} -c android.intent.category.LAUNCHER 1'); time.sleep(3); shot('opening'); time.sleep(15); shot('opened'); why(); sees('What are you here for\\?', 20); shot('welcome')
# Android's own bars may not cover anything: the page has to be between them.
tap('Play( .*)?'); sees('Events near you'); shot('home')
def edges():
    web = [list(map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', n).groups())) for n in nodes() if 'class="android.webkit.WebView"' in n]
    w, h = map(int, re.search(r'(\d+)x(\d+)', sh('wm size')).groups()); say('page', web[:1], 'screen', w, h)
    if not (web and web[0][1] >= 40 and web[0][3] <= h - 20): failed.append('the page lies under the bars')
edges()
# What is around: the only place where Wizards' real answer can be seen. Their server may refuse, so this is only noted.
def write(text):
    box = next((n for n in nodes() if 'class="android.widget.EditText"' in n), None)
    if box: b = list(map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', box).groups())); sh(f'input tap {(b[0] + b[2]) // 2} {(b[1] + b[3]) // 2}'); time.sleep(3)
    if text: sh(f'input text {text}'); time.sleep(1)
def no_keyboard():
    if 'mInputShown=true' in sh('dumpsys input_method'): sh('input keyevent BACK'); time.sleep(1)
tap('Choose where'); tap('Use my location'); time.sleep(3); shot('permission'); got = texts(); say('asks for the location:', [t for t in got if 'location' in t.lower()])
tap("(?i)don.*t allow", 3); time.sleep(3); shot('near-zip'); sees('ZIP or postcode'); write('10001'); no_keyboard(); tap('Show what is around'); time.sleep(12); shot('near')
say('EVENTS', texts()[:60]); tap('Shops'); time.sleep(6); shot('shops'); say('SHOPS', texts()[:60]); say(adb('logcat', '-d', '-s', 'Capacitor/Console')[-1500:])
tap('Rules'); sees('For organizers and judges'); shot('rules'); tap('Life'); sees('Starting life'); shot('life'); tap('Home')
tap('Organize'); sees('Who is playing tonight\\?'); shot('organize'); tap('New tournament'); sees('What is played'); shot('new'); tap('Create')
code = sees('[A-HJ-KM-NP-Z2-9]{6}', 20); shot('signup')   # this comes from the real server
# Notifications: with the app in the background and the screen off, somebody joins from somewhere else.
import json, urllib.request
CLOUD = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../shared/lib/cloudConfig.js')).read()
URL, KEY = re.search(r"url: '([^']+)'", CLOUD)[1], re.search(r"key: '([^']+)'", CLOUD)[1]
def rpc(name, args): return json.load(urllib.request.urlopen(urllib.request.Request(f'{URL}/rest/v1/rpc/{name}', json.dumps(args).encode(), {'apikey': KEY, 'content-type': 'application/json'}), timeout=30))
def posted(): return re.findall(r'android\.(?:title|text)=String \(([^)]*)\)', sh(f'dumpsys notification --noredact | grep -A60 "pkg={APP}"'))
sees('Get a notification\\?'); tap('Turn on'); time.sleep(3); shot('ask-news'); tap('(?i)allow', 4); time.sleep(4); say('service', 'WatchService' in sh(f'dumpsys activity services {APP}'), posted())
def hears(what, tries=12):
    for _ in range(tries):
        got = posted()
        if any(what in x for x in got): say('ok   notification:', [x for x in got if what in x][0]); return
        time.sleep(5)
    failed.append(f'no notification: {what}'); say('FAIL no notification', what, posted())
sh('input keyevent HOME'); time.sleep(2); sh('input keyevent 223'); time.sleep(20)   # the screen is off
import secrets
token = secrets.token_hex(20)
if code: say('joins', rpc('tour_join', {'p_code': code, 'p_token': token, 'p_name': 'Zoe'})); hears('Zoe joined')
if code: rpc('tour_act', {'p_code': code, 'p_token': token, 'p_do': 'drop'}); hears('Zoe dropped out')
sh('input keyevent 224'); time.sleep(2); sh('wm dismiss-keyguard'); time.sleep(1); sh('cmd statusbar expand-notifications'); time.sleep(3); shot('notifications'); sh('cmd statusbar collapse'); time.sleep(1); sh(f'monkey -p {APP} -c android.intent.category.LAUNCHER 1'); time.sleep(5); shot('back-again')
tap('Players')
write('')
for n in ('Ana', 'Bruno'): sh(f'input text {n}'); time.sleep(1); sh('input keyevent ENTER'); time.sleep(2)
no_keyboard()
time.sleep(1); shot('players'); sees('2 players')
tap('Round'); tap('Pair the first round'); sees('Start the clock'); shot('round')   # not started: the screen can't be read while something on it changes every second
tap('.*Ana.*Bruno.*|.*Bruno.*Ana.*', 3) or tap('Ana'); sees('Extra time'); shot('match'); tap('Ana 2–0'); tap('Finish the tournament'); tap('Finish'); time.sleep(2); shot('end'); sees('Podium|Result')
tap('More'); sh('input swipe 500 1600 500 600'); tap('Delete'); time.sleep(1); shot('delete'); p = [n for n in nodes() if 'text="Delete"' in n]; b = list(map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', p[-1]).groups())) if p else None
if b: sh(f'input tap {(b[0] + b[2]) // 2} {(b[1] + b[3]) // 2}')
time.sleep(2); sees('Who is playing tonight\\?')
sh('input keyevent BACK'); time.sleep(2); say('back leaves the app', APP not in sh('dumpsys activity activities | grep ResumedActivity'))
say('FAILED', failed); why(); sys.exit(bool(failed))
