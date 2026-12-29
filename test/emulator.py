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
    if time.time() - T0 > 1500: shot('too-late'); say('FAIL took too long'); why(); sys.exit(1)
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
sh(f"am start -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d ouphetournaments://register {APP}"); sees('Create your account'); shot('invited'); sh('input keyevent BACK'); time.sleep(2)
tap('Organize'); sees('Who is playing tonight\\?'); shot('organize'); tap('New tournament'); sees('What is played'); shot('new'); tap('Create')
code = sees('[A-HJ-KM-NP-Z2-9]{6}', 20); shot('signup')   # this comes from the real server
# Notifications: with the app in the background and the screen off, somebody joins from somewhere else.
import json, urllib.request
CLOUD = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../shared/lib/cloudConfig.js')).read()
URL, KEY = re.search(r"url: '([^']+)'", CLOUD)[1], re.search(r"key: '([^']+)'", CLOUD)[1]
def rpc(name, args): return json.loads(urllib.request.urlopen(urllib.request.Request(f'{URL}/rest/v1/rpc/{name}', json.dumps(args).encode(), {'apikey': KEY, 'content-type': 'application/json'}), timeout=30).read() or 'null')   # some answer nothing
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
# A league: two people, one event, the invitation, the poster and Android's print screen and camera.
def down(n=1): [(sh('input swipe 500 1700 500 500'), time.sleep(1)) for _ in range(n)]
def look_for(pattern, times=6):   # further down on the page
    for _ in range(times):
        if find(pattern): return True
        down()
    return False
def bigger(name):   # the last button of that name: the one in the panel in front
    p = [n for n in nodes() if f'text="{name}"' in n]; b = list(map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', p[-1]).groups())) if p else None
    if b: sh(f'input tap {(b[0] + b[2]) // 2} {(b[1] + b[3]) // 2}'); time.sleep(2)
def home():
    for _ in range(7):
        if find('Organize'): return
        sh('input keyevent BACK'); time.sleep(2)
look_for('New league.*'); tap('New league.*'); sees('How long'); shot('league-new'); tap('Create'); sees('The table fills up.*'); tap('New event'); sees('What is played'); tap('Create'); sees('[A-HJ-KM-NP-Z2-9]{6}', 20)
look_for('Share the tournament', 2); tap('Share the tournament'); time.sleep(5); shot('invitation'); tap('Send it'); time.sleep(6); shot('send'); say('share menu', texts()[:14]); APP in sh('dumpsys activity activities | grep ResumedActivity') and failed.append('no share menu'); sh('input keyevent BACK'); time.sleep(2)
if find('Send it'): sh('input keyevent BACK'); time.sleep(2)
tap('Players'); write('')
for n in ('Ana', 'Bruno'): sh(f'input text {n}'); time.sleep(1); sh('input keyevent ENTER'); time.sleep(2)
no_keyboard(); tap('Round'); tap('Pair the first round'); sees('Start the clock'); tap('.*Ana.*Bruno.*|.*Bruno.*Ana.*', 3) or tap('Ana'); sees('Extra time'); tap('Ana 2–0'); tap('Finish the tournament'); tap('Finish'); time.sleep(3)
tap('More'); look_for('.*Table, events and statistics.*', 3); tap('.*Table, events and statistics.*'); sees('Standings'); time.sleep(2); shot('league'); tap('More'); look_for('Poster of the best.*', 3); tap('Poster of the best.*'); time.sleep(8); shot('poster'); tap('Print'); time.sleep(12); shot('print'); front = sh('dumpsys activity activities | grep ResumedActivity'); say('print screen', 'printspooler' in front, front.strip()[:160]); 'printspooler' in front or failed.append('print')
sh('input keyevent BACK'); time.sleep(3); look_for('Photograph Ana.*', 4); tap('Photograph Ana.*'); time.sleep(8); shot('camera'); front = sh('dumpsys activity activities | grep ResumedActivity'); say('camera', front.strip()[:160]); APP in front and failed.append('no camera'); sh('input keyevent BACK'); time.sleep(3); home()
# Somebody else's league moves a date while this phone sleeps.
soon = int(time.time() * 1000) + 9 * 86400000; KL, KE = secrets.token_hex(20), secrets.token_hex(20)
league = {'type': 'league', 'status': 'league', 'lid': 'emulatorlid', 'name': 'Moving League', 'made': 1, 'points': {'play': 3, 'win': 3, 'draw': 1}, 'best': 0, 'finalists': 8, 'period': 'none', 'players': [], 'played': [], 'events': [], 'same': {}, 'removed': [], 'plan': [{'id': 'one', 'at': soon, 'stamp': 1}]}
lc = rpc('tour_create', {'p_key': KL, 'p_state': league})['code']
ec = rpc('tour_create', {'p_key': KE, 'p_state': {'name': 'Moving One', 'status': 'signup', 'kind': 'constructed', 'format': 'Modern', 'structure': 'swiss', 'cut': 0, 'rounds': 3, 'bestOf': 3, 'minutes': 50, 'points': {'win': 5, 'draw': 1}, 'made': soon, 'players': [], 'played': [], 'eid': 'e1', 'league': {'lid': 'emulatorlid', 'name': 'Moving League', 'code': lc, 'private': False}}})['code']
try:
    tap('Play'); tap('Join a tournament'); write(ec); no_keyboard(); tap('Join'); sees('Your name', 20); shot('join'); write('Ana'); no_keyboard(); bigger('Join'); time.sleep(3)
    if find('No, just play'): shot('consent'); tap('No, just play')
    sees('You are in.*'); look_for('Moving League.*Table.*', 3); tap('Moving League.*Table.*'); sees('Next: .*', 15); shot('league-player'); time.sleep(4)
    league['plan'][0].update(at=soon + 86400000, was=soon, stamp=2); rpc('tour_save', {'p_code': lc, 'p_key': KL, 'p_version': 1, 'p_state': league})
    sh('input keyevent HOME'); time.sleep(2); sh('input keyevent 223'); time.sleep(3); say('job', sh(f'cmd jobscheduler run -f {APP} 4101').strip()); hears('New date'); sh('input keyevent 224'); time.sleep(2); sh('wm dismiss-keyguard'); sh('cmd statusbar expand-notifications'); time.sleep(3); shot('league-news'); sh('cmd statusbar collapse')
finally:
    for c, k in ((lc, KL), (ec, KE)): rpc('tour_delete', {'p_code': c, 'p_key': k})
# What this phone made goes from the server too.
def delete(): tap('More'); look_for('Delete', 5); tap('Delete'); time.sleep(1); bigger('Delete')
sh(f'monkey -p {APP} -c android.intent.category.LAUNCHER 1'); time.sleep(4); home(); tap('Organize'); tap('League.*#1.*'); delete(); look_for('League · .*', 3); tap('League · .*'); delete(); sees('Who is playing tonight\\?')
sh('input keyevent BACK'); time.sleep(2); say('back leaves the app', APP not in sh('dumpsys activity activities | grep ResumedActivity'))
# A file given to the app, as from WhatsApp or the phone's files.
sh(f'monkey -p {APP} -c android.intent.category.LAUNCHER 1'); time.sleep(4)
import json as _j; open('/tmp/x.json', 'w').write(_j.dumps({'ouphe': 1, 'kind': 'copy', 'made': 1798500000000, 'main': {'name': 'Paper Cup', 'status': 'done', 'kind': 'constructed', 'format': 'Modern', 'structure': 'swiss', 'cut': 0, 'rounds': 1, 'bestOf': 3, 'minutes': 0, 'points': {'win': 5, 'draw': 1}, 'made': 1798400000000, 'players': [{'id': 'a', 'name': 'Ana', 'in': 0, 'out': None}, {'id': 'b', 'name': 'Bo', 'in': 0, 'out': None}], 'played': [{'kind': 'swiss', 'matches': [{'id': '1-1', 'table': 1, 'p': ['a', 'b'], 'res': {'g': [2, 0], 'd': 0}}]}]}}))
subprocess.run(['adb', 'push', '/tmp/x.json', '/sdcard/Download/paper.ouphe.json'], capture_output=True); sh('am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/paper.ouphe.json'); time.sleep(3)
ids = re.findall(r'_id=(\d+)', sh("content query --uri content://media/external/file --projection _id --where \"_display_name='paper.ouphe.json'\"")); say('file', ids)
before = list(failed)   # the emulator may refuse to hand over the file: this only says what happened
if ids: sh(f'am start -a android.intent.action.VIEW -t application/json -d content://media/external/file/{ids[-1]} --grant-read-uri-permission -n {APP}/.OupheActivity'); sees('A copy to look at.*|.*A copy to look at', 15); shot('file'); tap('Open here'); sees('Ana.*|.*Ana', 15); shot('file-open'); say('FILE', failed == before, texts()[:12]); failed[:] = before; home()
# A language that the phone translates itself: Google's download can fail for reasons of its own, so this only says what happened.
sh(f'monkey -p {APP} -c android.intent.category.LAUNCHER 1'); time.sleep(5); before = list(failed); tap('Settings'); time.sleep(2); shot('settings'); tap('Language.*'); time.sleep(2); shot('languages'); tap('Search'); write('polish'); time.sleep(1); no_keyboard(); tap('Polski'); T1 = time.time()
while time.time() - T1 < 480 and not find('Ustawienia'): time.sleep(8)
shot('polish'); say('POLISH', bool(find('Ustawienia')), f'{time.time() - T1:.0f} s', texts()[:24]); failed[:] = before
say('FAILED', failed); why(); sys.exit(bool(failed))
