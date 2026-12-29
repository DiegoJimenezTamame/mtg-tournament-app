"""An evening at the shop: an organizer, players on their own phones, a second organizer and a TV, all at once.
Needs the finished page (npm run tournaments), test/database.sh, `node test/server.mjs 5555` and playwright.
python3 test/phones.py [folder for pictures]"""
import functools, http.server, json, os, re, sys, tempfile, threading, urllib.parse, urllib.request
from playwright.sync_api import sync_playwright, expect
HERE = os.path.dirname(os.path.abspath(__file__)); SHOTS = sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp()
os.makedirs(SHOTS, exist_ok=True)
site = tempfile.mkdtemp(); os.symlink(os.path.join(HERE, '../dist'), os.path.join(site, 'mtg-tournament-app'))
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
server = http.server.ThreadingHTTPServer(('127.0.0.1', 4300), functools.partial(Quiet, directory=site)); threading.Thread(target=server.serve_forever, daemon=True).start()
URL = 'http://localhost:4300/mtg-tournament-app/'
errors = []

def api(route):
    """Supabase, played by test/server.mjs."""
    r = route.request; u = urllib.parse.urlparse(r.url)
    head = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'content-type': 'application/json'}
    if r.method == 'OPTIONS': return route.fulfill(status=204, headers=head)
    ask = urllib.request.Request('http://127.0.0.1:5555' + u.path + ('?' + u.query if u.query else ''), (r.post_data or '').encode() if r.method != 'GET' else None, {'content-type': 'application/json', 'authorization': r.headers.get('authorization', '')}, method=r.method)
    try:
        with urllib.request.urlopen(ask) as a: route.fulfill(status=200, headers=head, body=a.read().decode())
    except urllib.error.HTTPError as e: route.fulfill(status=e.code, headers=head, body=e.read().decode())

COSTS = {'Lightning Bolt': ('{R}', 'Instant', 'Lightning Bolt deals 3 damage to any target.'), 'Mountain': ('', 'Basic Land — Mountain', '({T}: Add {R}.)'), 'Goblin Guide': ('{R}', 'Creature — Goblin Scout', 'Haste'), 'Smash to Smithereens': ('{1}{R}', 'Instant', 'Destroy target artifact.'), 'Black Lotus': ('{0}', 'Artifact', '')}
def card(name):
    cost, kind, text = COSTS[name]; n = list(COSTS).index(name)
    return {'object': 'card', 'id': f'00000000-0000-0000-0000-00000000000{n}', 'oracle_id': f'0000000{n}-0000-0000-0000-000000000000', 'name': name, 'mana_cost': cost, 'type_line': kind, 'oracle_text': text, 'cmc': 1, 'colors': [], 'color_identity': [], 'keywords': ['Haste'] if text == 'Haste' else [], 'legalities': {f: 'not_legal' if name == 'Black Lotus' else 'legal' for f in ('standard', 'pioneer', 'modern', 'legacy', 'vintage')}, 'set': 'tst', 'set_name': 'Test', 'collector_number': str(n), 'rarity': 'common', 'released_at': '2026-01-01', 'finishes': ['nonfoil'], 'prices': {}}
def art(name, n): return {**card(name if name in COSTS else 'Lightning Bolt'), 'name': name, 'oracle_id': 'o1', 'illustration_id': f'i{n}', 'artist': f'Painter {n}', 'image_uris': {'art_crop': f'https://cards.scryfall.io/art_crop/{n}.jpg'}}
def outside(route):
    """Scryfall, OpenStreetMap and Wizards, played by this file."""
    r = route.request; u = urllib.parse.urlparse(r.url); q = dict(urllib.parse.parse_qsl(u.query)); head = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*'}
    if r.method == 'OPTIONS': return route.fulfill(status=204, headers=head)
    now = __import__('datetime').datetime.now(__import__('datetime').timezone.utc); day = __import__('datetime').timedelta(days=1)
    if 'nominatim' in u.netloc: a = {'address': {'postcode': '28013', 'country_code': 'es'}} if 'reverse' in u.path else [{'lat': '40.42', 'lon': '-3.7', 'address': {'city': 'Madrid'}}] if q['postalcode'].startswith('28') else []
    elif 'graphql' in u.path: a = {'data': {'storesByLocation': {'stores': [{'id': str(i), 'name': n, 'postalAddress': f'Calle Mayor {i}, 28013 Madrid, ES', 'latitude': 40.4, 'longitude': -3.7, 'distance': 900.5 * i, 'phoneNumber': '+34 910 000 000', 'website': w} for i, n, w in ((2, 'The Dragon\'s Den', 'dragon.example'), (1, 'Guildhall Games', 'https://guild.example'), (3, 'Mana Cellar', None))], 'pageInfo': {'page': 0, 'pageSize': 100, 'totalResults': 3}}}}
    elif 'events/search' in u.path: a = {'page': 0, 'pageSize': 100, 'totalResults': 13, 'results': [{'eventId': str(i), 'organizationId': str(i % 3 + 1), 'status': 'Scheduled', 'name': n, 'cost': c, 'currency': 'EUR', 'format': f, 'startDatetime': (now + day * (i // 3) + day / 24 * (i % 3 + 1)).isoformat().replace('+00:00', 'Z'), 'timeZone': 'Europe/Madrid', 'streetAddress': 'Calle Mayor'} for i, (n, c, f) in enumerate([('Friday Night Magic', 500, 'STANDARD'), ('Modern Monday', 700, 'MODERN'), ('Booster Draft', 1800, 'BOOSTER_DRAFT')] * 4 + [('Adventurers League', 0, 'DUNGEONS_AND_DRAGONS')])]}
    elif 'autocomplete' in u.path: a = {'data': [n for n in COSTS if q['q'].lower() in n.lower()]}
    elif 'collection' in u.path: a = {'data': [card(i['name']) for i in json.loads(r.post_data)['identifiers'] if i.get('name') in COSTS], 'not_found': []}
    elif 'named' in u.path: a = art(q['exact'], 1)
    elif u.path.count('/') == 2 and u.path.startswith('/cards/') and [n for n in COSTS if card(n)['id'] == u.path.split('/')[2]]: a = art([n for n in COSTS if card(n)['id'] == u.path.split('/')[2]][0], 1)
    elif 'cards/search' in u.path and 'unique' in q: a = {'data': [art('Serra Angel', i) for i in (1, 2, 2, 3)], 'has_more': False}
    elif 'cards.scryfall.io' in u.netloc: return route.fulfill(status=200, headers={**head, 'content-type': 'image/svg+xml'}, body=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3"><rect width="4" height="3" fill="{["#27608a", "#8a4a27", "#3f7a3a"][(int(u.path[-5]) if u.path[-5].isdigit() else 0) % 3 - 1]}"/><circle cx="2" cy="1.2" r=".7" fill="#f3d48a"/></svg>')
    elif 'rulings' in u.path: a = {'data': [{'comment': 'If the target is illegal, it does nothing.', 'published_at': '2020-01-01'}]}
    else: return route.abort()
    route.fulfill(status=200, headers={**head, 'content-type': 'application/json'}, body=json.dumps(a))

def phone(browser, who, width=390, height=780, hash_='', scale=2, side='organize', opening=False, bell=False, **settings):
    c = browser.new_context(viewport={'width': width, 'height': height}, device_scale_factor=scale, has_touch=True, locale='en-GB')
    c.route(re.compile('supabase'), api); c.route(re.compile('scryfall|nominatim|tabletop.wizards'), outside); c.route(re.compile('pwnedpasswords'), lambda r: r.fulfill(status=200, headers={'access-control-allow-origin': '*'}, body='0000:1'))
    c.add_init_script(f"if(!localStorage.ouphe_side&&{json.dumps(side)})localStorage.ouphe_side={json.dumps(side)}" + ('' if opening else ";localStorage.ouphe_last_used=Date.now()"))
    if bell: c.add_init_script("window.Notification = { permission: 'default', requestPermission: async () => { window.Notification.permission = 'granted'; return 'granted'; } }")   # this browser has none
    if settings: c.add_init_script("if(!localStorage.ouphe_settings)localStorage.ouphe_settings=" + repr(__import__('json').dumps(settings)))
    p = c.new_page(); p.set_default_timeout(15000)
    p.on('pageerror', lambda e: errors.append(f'{who}: {e}')); p.on('console', lambda m: m.type == 'error' and 'ERR_' not in m.text and 'status of 4' not in m.text and errors.append(f'{who}: {m.text}'))
    p.goto(URL + hash_); p.who = who; return p
def shot(p, name): p.wait_for_timeout(1500); p.screenshot(path=f'{SHOTS}/{name}.png')
def tap(p, text, exact=True): p.get_by_role('button', name=text, exact=exact).first.click()
def sees(p, text, ms=15000): expect(p.get_by_text(text).first).to_be_visible(timeout=ms)
def tab(p, name): p.locator('nav').get_by_role('button', name=name).click()

def evening(browser):
    boss = phone(browser, 'organizer'); sees(boss, 'Who is playing tonight?'); shot(boss, 'home-empty')
    tap(boss, 'New tournament'); boss.get_by_label('Name', exact=True).fill('Friday at the Guildhall')
    boss.get_by_role('radio', name=re.compile('^Draft or cube')).click(); boss.get_by_role('radio', name='Cube', exact=True).click(); boss.get_by_role('radio', name=re.compile('^Constructed')).click(); boss.get_by_role('radio', name='Pioneer', exact=True).click(); boss.get_by_role('radio', name=re.compile('^Swiss and playoffs')).click(); boss.get_by_role('radio', name='Top 2', exact=True).click()
    boss.get_by_label('Entry fee').fill('5 €'); boss.locator('main').evaluate('e=>e.scrollTo(0,0)'); shot(boss, 'new'); tap(boss, 'Create')
    code = boss.locator('[data-code]').inner_text(); assert re.fullmatch('[A-Z2-9]{6}', code)
    assert boss.locator('[data-qr]').get_attribute('data-qr').endswith('#/' + code)
    names = ['Ana', 'Bruno', 'Carla', 'Diego', 'Elena', 'Farid']
    phones = {}
    for n in names: phones[n] = phone(browser, n, hash_=f'#/{code}')
    for n, p in phones.items(): p.get_by_label('Your name').fill(n); p.get_by_label('Deck (optional)').fill('Burn')
    shot(phones['Ana'], 'player-join')
    for p in phones.values(): p.get_by_role('button', name='Join', exact=True).click(no_wait_after=True)
    for n, p in phones.items(): sees(p, f'You are in, {n}!')
    # the same name twice
    twin = phone(browser, 'twin', hash_=f'#/{code}'); twin.get_by_label('Your name').fill('ana'); tap(twin, 'Join'); sees(twin, 'That name is taken')
    sees(boss, '6 players'); shot(boss, 'signup'); shot(phones['Ana'], 'player-in')
    # two without a phone; one of them finds his name later
    tab(boss, 'Players')
    for n in ['Gus', 'Nils']: boss.get_by_label('Add a player').fill(n); tap(boss, 'Add')
    sees(boss, '8 players'); boss.get_by_role('switch', name='Ana: Has paid').click(); boss.get_by_role('switch', name='Gus: Has paid').click(); sees(boss, '2 paid'); shot(boss, 'players')
    gus = phone(browser, 'Gus', hash_=f'#/{code}'); tap(gus, 'Gus'); sees(gus, 'You are in, Gus!'); phones['Gus'] = gus
    tv = phone(browser, 'tv', 1280, 720, f'#/screen/{code}', 1); sees(tv, 'Scan it with your camera to join'); shot(tv, 'tv-signup')
    remote = phone(browser, 'remote', 1280, 720, 'tv/index.html', 1); remote.get_by_label('Code').fill('aaaaaa'); remote.keyboard.press('Enter'); sees(remote, 'There is no tournament with this code.'); shot(remote, 'tv-code'); remote.get_by_label('Code').fill(code.lower()); remote.keyboard.press('Enter'); sees(remote, 'Scan it with your camera to join'); remote.context.close()
    # the second organizer
    tab(boss, 'More'); shot(boss, 'more'); boss.get_by_role('button', name=re.compile('Second organizer')).click(); link = boss.locator('[role=dialog] [data-qr]').get_attribute('data-qr'); boss.keyboard.press('Escape')
    helper = phone(browser, 'helper', hash_=link.split('/mtg-tournament-app/')[1]); helper.wait_for_url(re.compile(r'#/run/')); assert 'own' not in helper.url
    tab(boss, 'Round'); tap(boss, 'Pair the first round'); tap(boss, 'Start the clock'); sees(boss, 'left in this round')
    for p in phones.values(): sees(p, 'You play against')
    shot(phones['Ana'], 'player-match'); shot(tv, 'tv-pairings'); sees(helper, 'Round 1 of 3')
    everyone = list(phones)
    def table(p): return int(p.locator('[data-table]').inner_text())
    def pair(n):   # who sits with n, None if he has no phone
        return next((m for m in everyone if m != n and phones[m].locator('[data-table]').count() and table(phones[m]) == table(phones[n])), None)
    def rival(n): return phones[n].locator('.text-2xl').first.inner_text().split('\n')[0]
    # report and confirm; report and disagree; call
    a = next(n for n in everyone if pair(n)); b = pair(a); tap(phones[a], f'{a} 2–1'); sees(phones[a], 'You won 2–1'); sees(phones[b], f'{a} reported this. Is it right?'); shot(phones[b], 'player-confirm')
    tap(phones[b], 'Yes, right'); sees(phones[b], 'Confirmed'); sees(phones[a], 'Confirmed')
    rest = [n for n in everyone if n not in (a, b)]; c = next(n for n in rest if pair(n) in rest); d = pair(c)
    tap(phones[c], f'{c} 2–0'); sees(phones[d], 'Is it right?'); tap(phones[d], 'No'); sees(phones[d], 'You don\'t agree'); sees(phones[c], 'The organizer decides'); sees(boss, 'They don\'t agree on the result')
    e = next(n for n in rest if n not in (c, d)); tap(phones[e], 'Call the organizer'); sees(boss, f'{e} is calling'); shot(boss, 'round')
    # the organizer decides from the helper's phone, while the boss sets another one
    helper.locator('[data-match]', has_text=c).click(); sees(helper, f'{c} reported this result'); helper.wait_for_timeout(300); shot(helper, 'dispute'); tap(helper, f'{d} 2–0')
    boss.locator('[data-match]', has_text=e).click(); boss.wait_for_timeout(300); shot(boss, 'match'); tap(boss, f'{e} 2–0')
    sees(phones[c], 'You lost 0–2'); sees(phones[c], 'Set by the organizer'); sees(phones[e], 'You won 2–0')
    def fill(p):   # sets what is missing: the first of each match wins
        p.wait_for_timeout(700)
        while True:
            row = p.locator('[data-match]').filter(has_not_text=re.compile('[0-9]–[0-9]')).first
            if not row.count(): return
            row.click(); p.wait_for_timeout(250); p.locator('[role=dialog] button', has_text=re.compile('^2–0$')).first.click(); p.wait_for_timeout(500)
    boss.wait_for_timeout(5000); fill(boss); sees(helper, 'Pair round 2'); sees(boss, 'Pair round 2')
    tab(boss, 'Standings'); shot(boss, 'standings'); box = boss.get_by_role('region', name='Standings'); box.evaluate('e => e.scrollLeft = 999'); assert box.evaluate('e => e.scrollLeft') > 20; assert boss.get_by_role('columnheader', name='OGW').bounding_box()['x'] < 360; assert boss.get_by_role('rowheader').first.bounding_box()['x'] < 30; shot(boss, 'standings-side'); sees(tv, 'Standings'); shot(tv, 'tv-standings'); tab(boss, 'Round')
    # somebody leaves, somebody comes late
    gone = d; phones[gone].get_by_role('button', name=re.compile('^Drop from the tournament')).click(); phones[gone].get_by_role('dialog').get_by_role('button', name='Drop out').click(); sees(phones[gone], 'You dropped out')
    late = phone(browser, 'Late', hash_=f'#/{code}'); late.get_by_label('Your name').fill('Iris'); tap(late, 'Join'); sees(late, 'You play from the next round'); boss.wait_for_timeout(5000)
    # the organizer loses the signal and goes on
    boss.context.set_offline(True); boss.unroute_all() if False else None; boss.context.unroute('**/rest/v1/rpc/**'); boss.context.route('**/rest/v1/rpc/**', lambda r: r.abort())
    tap(boss, 'Pair round 2'); tap(boss, 'Start the clock'); sees(boss, 'No connection'); shot(boss, 'offline'); assert 'Round 2' not in phones[a].locator('header').inner_text()
    boss.context.set_offline(False); boss.context.unroute('**/rest/v1/rpc/**'); boss.context.route('**/rest/v1/rpc/**', api)
    sees(late, 'You play against', 25000); sees(late, 'Round 2 of 3'); expect(boss.get_by_text('No connection')).to_have_count(0, timeout=10000)
    assert phones[gone].get_by_text('You play against').count() == 0
    # pair again, undo, swap
    before = boss.locator('main').inner_text(); tab(boss, 'More'); boss.get_by_role('button', name=re.compile('Swap two')).click(); s = boss.locator('[role=dialog] select'); s.nth(0).select_option(index=1); s.nth(1).select_option(index=1); tap(boss, 'Swap'); tab(boss, 'Round'); assert boss.locator('main').inner_text() != before
    tab(boss, 'More'); boss.get_by_role('button', name=re.compile('Undo this round')).click(); boss.get_by_role('dialog').get_by_role('button', name=re.compile('^Undo')).click(); sees(late, 'You play from the next round', 20000); tab(boss, 'Round')
    tap(boss, 'Pair round 2'); fill(boss); tap(boss, 'Pair round 3'); fill(boss); tap(boss, 'Start the playoffs'); sees(boss, 'Final'); fill(boss)
    tap(boss, 'Finish the tournament'); boss.get_by_role('dialog').get_by_role('button', name='Finish').click(); shot(boss, 'podium'); sees(phones[a], 'You finished in place', 20000); shot(phones[a], 'player-end'); shot(tv, 'tv-end')
    tap(boss, 'Back'); boss.locator('nav').get_by_role('button', name='Tournaments').click(); sees(boss, 'My tournaments'); shot(boss, 'home')
    # reload: everything is still there
    phones[a].reload(); sees(phones[a], 'You finished in place'); boss.reload(); sees(boss, 'Friday at the Guildhall')
    boss.get_by_text('Friday at the Guildhall').click(); tab(boss, 'More'); tap(boss, 'Delete'); boss.get_by_role('dialog').get_by_role('button', name='Delete').click(); sees(phones[a], 'There is no tournament with this code', 20000); sees(helper, 'deleted on another phone', 15000)

def draft(browser):
    """A cube draft with an odd number, a newcomer and somebody who leaves."""
    boss = phone(browser, 'draft'); tap(boss, 'New tournament'); boss.get_by_role('radio', name=re.compile('^Draft or cube')).click(); boss.get_by_role('radio', name='Cube', exact=True).click(); tap(boss, 'Create'); code = boss.locator('[data-code]').inner_text(); tab(boss, 'Players')
    for n in 'Ana Bruno Carla Diego Elena Farid Gus Ines'.split(): boss.get_by_label('Add a player').fill(n); tap(boss, 'Add')
    ana = phone(browser, 'Ana', hash_=f'#/{code}'); tap(ana, 'Ana'); sees(ana, 'You are in, Ana!'); tab(boss, 'Round'); tap(boss, 'Seat the draft'); sees(boss, 'Draft seats'); assert boss.locator('[data-seat]').count() == 8
    first = boss.locator('[data-seat="1-1"]').inner_text().split('\n')[-1]; boss.locator('[data-seat="1-1"]').click(); boss.locator('[data-seat="1-4"]').click(); assert boss.locator('[data-seat="1-4"]').inner_text().split('\n')[-1] == first; shot(boss, 'draft')
    sees(ana, 'Your seat in the draft'); shot(ana, 'player-draft'); tv = phone(browser, 'draft tv', 1280, 720, f'#/screen/{code}', 1); sees(tv, 'Draft seats'); shot(tv, 'tv-draft')
    late = phone(browser, 'Late', hash_=f'#/{code}'); late.get_by_label('Your name').fill('Zoe'); tap(late, 'Join'); sees(late, 'You are in, Zoe!'); tap(boss, 'Seat the newcomers (1)'); sees(late, 'Your seat in the draft')
    boss.wait_for_timeout(1500); assert boss.locator('[data-seat]').count() == 9; tap(ana, 'Leave the tournament'); ana.get_by_role('dialog').get_by_role('button', name='Leave').click(); boss.wait_for_timeout(6000); assert boss.locator('[data-seat]').count() == 8, 'the seats survive'
    boss.locator('[data-seat="1-1"]').scroll_into_view_if_needed(); a, b = (boss.locator(f'[data-seat="1-{i}"]').inner_text().split('\n')[1] for i in (1, 5)); tab(boss, 'Players'); boss.get_by_label('Add a player').fill('Odd'); tap(boss, 'Add'); tab(boss, 'Round'); tap(boss, 'Seat the newcomers (1)'); tap(boss, 'Pair the first round'); sees(boss, 'Bye'); sees(boss, '2–0'); assert boss.locator('[data-match]', has_text='Bye').count() == 1; shot(boss, 'draft-round')

def giant(browser):
    boss = phone(browser, 'giant', skin='ink'); tap(boss, 'New tournament'); boss.get_by_role('radio', name=re.compile('^Two-Headed')).click(); tap(boss, 'Create'); code = boss.locator('[data-code]').inner_text(); teams = {}
    for a, b in (('Ana', 'Bruno'), ('Carla', 'Diego')): p = teams[a] = phone(browser, a, hash_=f'#/{code}'); p.get_by_label('Your name').fill(a); p.get_by_label('Your teammate\'s name').fill(b); tap(p, 'Join'); sees(p, f'You are in, {a} & {b}!')
    sees(boss, '2 teams'); tap(boss, 'Pair the first round'); sees(teams['Ana'], 'Carla & Diego'); shot(teams['Ana'], 'giant'); teams['Ana'].get_by_role('button', name=re.compile('^Life counter')).click(); sees(teams['Ana'], '30'); shot(teams['Ana'], 'giant-life')

def decklists(browser):
    boss = phone(browser, 'lists'); tap(boss, 'New tournament'); boss.get_by_role('radio', name='Modern', exact=True).click(); boss.get_by_role('switch', name=re.compile('Decklist required')).click(); tap(boss, 'Create'); code = boss.locator('[data-code]').inner_text(); sees(boss, 'Decklist required')
    p = phone(browser, 'Ana', hash_=f'#/{code}'); sees(p, 'Decklist required'); shot(p, 'join-list'); p.get_by_label('Your name').fill('Ana'); tap(p, 'Join'); tap(p, 'Write my decklist')
    p.get_by_label('Name of the deck').fill('Burn'); p.get_by_label('Add a card').fill('bolt'); tap(p, 'Lightning Bolt'); [tap(p, 'One Lightning Bolt more') for _ in range(4)]; sees(p, '5 copies, 4 allowed'); tap(p, 'One Lightning Bolt less'); sees(p, 'Needs at least 60 cards, has 4'); shot(p, 'list-edit')
    p.reload(); sees(p, 'Needs at least 60 cards, has 4')   # kept while it isn't handed in
    tap(p, 'Paste a list'); p.get_by_role('dialog').get_by_label('Paste a list').fill('4 Lightning Bolt\n4 Goblin Guide\n52 Mountain\n3 Nonsense Card\n\nSideboard\n1 Black Lotus'); tap(p, 'Use this list'); sees(p, 'Not found: Nonsense Card'); sees(p, 'Not legal in Modern'); tap(p, 'Hand in the decklist'); p.keyboard.press('Escape'); p.wait_for_timeout(400); tap(p, 'One Black Lotus less'); sees(p, 'Legal in Modern'); shot(p, 'list-good'); tap(p, 'Hand in the decklist'); sees(p, 'Handed in')
    bo = phone(browser, 'Bo', hash_=f'#/{code}'); bo.get_by_label('Your name').fill('Bo'); tap(bo, 'Join'); sees(bo, 'Write my decklist'); sees(boss, '1 without a decklist'); shot(boss, 'signup-list'); tab(boss, 'Players'); sees(boss, 'Decklist in'); boss.get_by_text('Ana', exact=True).click(); tap(boss, 'Read the decklist'); sees(boss, 'Creatures (4)'); shot(boss, 'list-read'); tap(boss, 'Back')
    tab(boss, 'Round'); tap(boss, 'Pair the first round'); sees(boss, 'Still missing: Bo'); boss.get_by_role('dialog').get_by_role('button', name='Pair the first round').click(); sees(p, 'You play against'); p.get_by_role('button', name=re.compile('^My decklist')).click(); sees(p, 'only the organizer can change it now'); assert p.get_by_role('button', name='Change it').count() == 0; tap(p, 'Back')
    p.get_by_role('button', name=re.compile('^Life counter')).click(); p.wait_for_url(re.compile('play/table')); sees(p, 'Ana'); shot(p, 'life'); tap(p, 'Game menu'); tap(p, 'Rules of a card'); sees(p, 'For organizers and judges')

def around(browser):
    p = phone(browser, 'near', side='play'); p.context.grant_permissions(['geolocation']); p.context.set_geolocation({'latitude': 40.42, 'longitude': -3.7}); tap(p, 'Choose where'); p.wait_for_timeout(400); shot(p, 'near-ask'); tap(p, 'Use my location'); expect(p.get_by_label('ZIP or postcode')).to_have_value('28013'); c = p.get_by_role('combobox', name='Country'); assert c.get_attribute('data-country') == 'ES'; c.click(); assert p.get_by_role('listbox').get_by_role('option').count() > 40; p.wait_for_timeout(200); shot(p, 'country-list'); c.fill('germ'); assert p.get_by_role('listbox').get_by_role('option').all_inner_texts() == ['Germany']; shot(p, 'country-typed'); p.get_by_role('option', name='Germany').click(); assert c.get_attribute('data-country') == 'DE'; c.click(); c.fill('zzz'); sees(p, 'No country with that name'); c.fill('spain'); c.press('Enter'); assert c.get_attribute('data-country') == 'ES' and c.input_value() == 'Spain'; p.get_by_role('radio', name='50 km').click(); shot(p, 'near-zip'); tap(p, 'Show what is around')
    expect(p.locator('[data-event]').first).to_be_visible(); assert p.locator('[data-event]').count() == 8, 'a short list first'; shot(p, 'near-events'); tap(p, 'Show more', exact=False); assert p.locator('[data-event]').count() == 12, 'no D&D'; p.wait_for_timeout(200); shot(p, 'near-all'); tap(p, 'Show less'); assert p.locator('[data-event]').count() == 8; p.get_by_label('Format').select_option('Modern'); assert p.locator('[data-event]').count() == 4; p.get_by_label('Type').select_option(''); p.get_by_label('Format').select_option(''); p.get_by_label('Type').select_option('fnm'); assert p.locator('[data-event]').count() == 4; expect(p.locator('[data-event]').first).to_contain_text('Friday Night Magic'); shot(p, 'near-filter'); p.locator('[data-event]').first.click(); sees(p, 'About the shop'); p.wait_for_timeout(300); shot(p, 'near-event'); tap(p, 'About the shop'); sees(p, 'Events here'); p.keyboard.press('Escape')
    p.wait_for_timeout(400); tab(p, 'Shops'); sees(p, 'with events like that'); n = p.locator('[data-store]').count(); assert 0 < n < 3, n; p.get_by_label('Type').select_option(''); sees(p, '3 shops'); assert 'Guildhall' in p.locator('[data-store]').first.inner_text(); shot(p, 'near-shops')
    p.context.unroute(re.compile('scryfall|nominatim|tabletop.wizards')); p.context.route(re.compile('wizards'), lambda r: r.abort()); p.evaluate('localStorage.removeItem("ouphe_near")'); p.reload(); sees(p, 'let web pages in'); shot(p, 'near-blocked')
    no = phone(browser, 'near, no permission', side='play'); tap(no, 'Choose where'); tap(no, 'Use my location'); sees(no, 'Without the permission it works too'); no.get_by_label('ZIP or postcode').fill('99999'); tap(no, 'Show what is around'); sees(no, 'wasn\'t found in this country')

def tools(browser):
    p = phone(browser, 'tools', side='play'); tab(p, 'Rules'); p.get_by_label('Card', exact=True).fill('goblin'); tap(p, 'Goblin Guide'); sees(p, 'Haste'); sees(p, 'If the target is illegal'); shot(p, 'rules'); tab(p, 'Life'); tab(p, 'Rules'); expect(p.locator('[data-seen]')).to_have_count(1); shot(p, 'rules-history'); p.reload(); p.locator('[data-seen] button').first.click(); sees(p, 'Haste'); p.reload(); p.get_by_label('Remove Goblin Guide').click(); expect(p.locator('[data-seen]')).to_have_count(0); p.get_by_label('Card', exact=True).fill('goblin'); tap(p, 'Goblin Guide'); sees(p, 'Haste'); p.reload(); tap(p, 'Clear history'); expect(p.locator('[data-seen]')).to_have_count(0); assert p.evaluate("localStorage.getItem('ouphe_rules_seen')") is None; tab(p, 'Life'); sees(p, 'Starting life'); shot(p, 'life-setup'); tap(p, 'Start'); p.wait_for_url(re.compile('play/table')); shot(p, 'life-table')
    p.get_by_role('button', name='Menu').first.click(); p.wait_for_timeout(600); shot(p, 'life-menu'); p.get_by_role('button', name=re.compile('^Dice')).first.click(); sees(p, 'Tap a die or the coin'); p.get_by_role('button', name='d20', exact=True).click(); expect(p.locator('[aria-live] .title').first).to_have_text(re.compile('^[0-9]+$')); shot(p, 'throw-die')
    p.get_by_role('button', name=re.compile('^Flip')).first.click(); p.wait_for_timeout(500); p.screenshot(path=f'{SHOTS}/throw-air.png'); expect(p.locator('[aria-live] .sr-only')).to_have_text(re.compile('^(Heads|Tails)$')); shot(p, 'throw-coin')
    f = phone(browser, 'invites', hash_='#/settings'); tap(f, 'Invite a friend', exact=False); assert f.locator('[data-qr]').get_attribute('data-qr').endswith('/invite/'); shot(f, 'invite')
    a = phone(browser, 'a friend', hash_='invite/index.html'); sees(a, 'Open in the browser'); shot(a, 'invite-page'); a.get_by_label('Language').select_option('es'); sees(a, 'Te han invitado'); r = phone(browser, 'new account', hash_='#/register'); sees(r, 'Create your account')

def pods(browser):
    boss = phone(browser, 'pods', skin='teal'); tap(boss, 'New tournament'); boss.get_by_role('radio', name=re.compile('^Commander')).click(); boss.get_by_role('switch').first.click(); tap(boss, 'Create'); sees(boss, 'Everything stays on this phone'); tab(boss, 'Players')
    for n in 'Ana Bruno Carla Diego Elena Farid Gus'.split(): boss.get_by_label('Add a player').fill(n); tap(boss, 'Add')
    tab(boss, 'Round'); tap(boss, 'Pair the first round')
    for r in range(2):
        sees(boss, f'Round {r + 1} of 2'); boss.wait_for_timeout(300)
        for i in range(2): boss.locator('[data-match]').filter(has_text=re.compile(f'^Table\\s*{i + 1}\\D')).click(); boss.wait_for_timeout(300); r == 0 and i == 0 and shot(boss, 'pod-match'); boss.locator('[role=dialog] button.min-h-\\[52px\\]').first.click(); boss.wait_for_timeout(400)
        shot(boss, f'pods-{r}'); tap(boss, 'Pair round 2' if r == 0 else 'Finish the tournament')
    boss.get_by_role('dialog').get_by_role('button', name='Finish').click(); sees(boss, 'After points'); shot(boss, 'pods-end')

def knockout(browser):
    boss = phone(browser, 'knockout', skin='frame', font='magic'); tap(boss, 'New tournament'); boss.get_by_role('radio', name=re.compile('^Knockout')).click(); boss.get_by_role('radio', name='One game').click(); boss.get_by_role('switch').first.click(); tap(boss, 'Create'); tab(boss, 'Players')
    for n in 'Ana Bruno Carla Diego Elena'.split(): boss.get_by_label('Add a player').fill(n); tap(boss, 'Add')
    tab(boss, 'Round'); tap(boss, 'Pair the first round'); sees(boss, 'Quarterfinals'); sees(boss, 'Bye'); shot(boss, 'knockout')
    for step in ('Pair the next round', 'Pair the next round', 'Finish the tournament'):
        boss.wait_for_timeout(400)
        while True:
            row = boss.locator('button[data-match]').filter(has_not_text=re.compile('[0-9]–[0-9]')).first
            if not row.count(): break
            row.click(); boss.wait_for_timeout(300); assert boss.get_by_role('dialog').get_by_text('Draw').count() == 0; boss.locator('[role=dialog] button', has_text=re.compile('^1–0$')).click(); boss.wait_for_timeout(400)
        tap(boss, step)
    boss.get_by_role('dialog').get_by_role('button', name='Finish').click(); sees(boss, 'After points')

def crowd(browser):
    """200 people, on the organizer's phone and on the TV."""
    boss = phone(browser, 'crowd'); boss.evaluate("""() => { const players = Array.from({ length: 200 }, (_, i) => ({ id: 'x' + i, name: 'Player Number ' + i, deck: '', paid: false, in: 0, out: null }));
      localStorage.ouphe_tournaments = '["big"]'; localStorage.ouphe_t_big = JSON.stringify({ id: 'big', key: 'q'.repeat(40) + Date.now(), code: null, version: 0, mark: 0, dirty: true, state: { name: 'Regional', format: 'Modern', structure: 'cut', cut: 8, rounds: 0, bestOf: 3, minutes: 50, points: { win: 5, draw: 1 }, status: 'signup', players, played: [] } }); }"""); boss.reload()
    boss.get_by_text('Regional').click(); boss.wait_for_selector('[data-code]'); code = boss.locator('[data-code]').inner_text(); tap(boss, 'Pair the first round'); sees(boss, 'Round 1 of 8'); boss.get_by_label('Name or table').fill('number 150'); assert boss.locator('[data-match]').count() == 1
    tv = phone(browser, 'big tv', 1920, 1080, f'#/screen/{code}', 1); sees(tv, 'matches still playing'); shot(tv, 'tv-crowd')
    tab(boss, 'More'); tap(boss, 'Delete'); boss.get_by_role('dialog').get_by_role('button', name='Delete').click()

def sides(browser):
    """The opening, the first question, and changing sides."""
    p = phone(browser, 'new here', side=None, opening=True); expect(p.locator('[data-opening]')).to_be_visible(); p.wait_for_timeout(2600); p.screenshot(path=f'{SHOTS}/opening.png'); expect(p.locator('[data-opening]')).to_have_count(0, timeout=20000); sees(p, 'What are you here for?'); shot(p, 'welcome'); p.reload(); assert p.locator('[data-opening]').count() == 0
    again = p.context.new_page(); again.goto(URL); assert again.locator('[data-opening]').count() == 0, 'Android closed it and starts it anew'; again.close(); p.evaluate('localStorage.ouphe_last_used = Date.now() - 7 * 3600000'); again = p.context.new_page(); again.goto(URL); expect(again.locator('[data-opening]')).to_be_visible(); again.close()
    p.get_by_role('button', name=re.compile('^Play')).click(); sees(p, 'Events near you'); assert p.locator('nav button').all_inner_texts() == ['Home', 'Shops', 'History', 'Rules', 'Life']; shot(p, 'play-home'); p.get_by_role('radio', name='Organize').click(); sees(p, 'Who is playing tonight?'); assert p.locator('nav button').all_inner_texts() == ['Tournaments', 'Rules', 'Life']; shot(p, 'organize-home'); p.reload(); sees(p, 'Who is playing tonight?')
    q = phone(browser, 'with a code', side=None, opening=True, hash_='#/ABCDEF'); assert q.locator('[data-opening]').count() == 0; sees(q, 'There is no tournament with this code')
    s = phone(browser, 'skips it', side='play', opening=True); s.locator('[data-opening]').click(); expect(s.locator('[data-opening]')).to_have_count(0, timeout=800)

def account(browser):
    """One account on two phones: tournaments, history, decks of the Collector, and deleting it."""
    mail = f'ana{os.getpid()}@example.com'; word = 'a long sentence 42'
    one = phone(browser, 'one'); tap(one, 'New tournament'); one.get_by_role('radio', name='Modern', exact=True).click(); one.get_by_role('switch', name=re.compile('Decklist required')).click(); tap(one, 'Create'); code = one.locator('[data-code]').inner_text(); tap(one, 'Back')   # made before the account
    tap(one, 'Profile'); sees(one, 'Not logged in'); one.locator('[data-name]').click(); one.get_by_role('dialog').get_by_label('Your name').fill('Ana Maria'); tap(one, 'Save'); expect(one.locator('[data-name]')).to_contain_text('Ana Maria'); one.wait_for_timeout(400); one.locator('[data-avatar]').click(); one.get_by_label('Search any card').fill('bolt'); one.locator('[data-card]').first.wait_for(); one.get_by_label('Search any card').press('Enter'); expect(one.get_by_role('radio', name=re.compile('^Art by'))).to_have_count(3); one.get_by_role('radio', name='Art by Painter 2').click(); one.wait_for_timeout(400); shot(one, 'avatar'); tap(one, 'Save'); sees(one, 'art by Painter 2'); one.wait_for_timeout(400); shot(one, 'profile-out'); tap(one, 'Log in'); shot(one, 'login'); tap(one, 'Create an account'); one.get_by_label('Email').fill(mail); one.get_by_label('Password', exact=True).fill('short'); tap(one, 'Create account'); sees(one, 'at least 10 characters'); one.get_by_label('Password', exact=True).fill(word); tap(one, 'Create account'); sees(one, f'We sent a code to {mail}'); shot(one, 'email-code')
    one.get_by_label('Code from the email').fill('111111'); tap(one, 'Continue'); sees(one, 'wrong or too old'); one.get_by_label('Code from the email').fill('123456'); tap(one, 'Continue'); expect(one.locator('[data-email]')).to_have_text(mail); shot(one, 'profile'); tap(one, 'Back'); expect(one.locator('[data-in]')).to_be_visible(); shot(one, 'home-in')
    uid = one.evaluate('JSON.parse(localStorage.ouphe_account).id'); one.wait_for_function("Object.keys(localStorage).some(k => k.startsWith('ouphe_t_') && JSON.parse(localStorage[k]).user)")
    sql = lambda text: urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:5555/admin', json.dumps({'sql': text}).encode(), {'content-type': 'application/json'})).read()
    deck = '11111111-1111-1111-1111-111111111111'
    sql(f"insert into public.records (user_id, kind, id, data) values ('{uid}', 'Deck', '{deck}', '{{\"name\": \"My Burn\", \"format\": \"Modern\", \"colors\": \"R\"}}'), ('{uid}', 'Deck', gen_random_uuid(), '{{\"name\": \"Folder\", \"is_folder\": true}}')" + ''.join(f", ('{uid}', 'DeckCard', gen_random_uuid(), '{{\"deck_id\": \"{deck}\", \"card_name\": \"{n}\", \"quantity\": {q}, \"board\": \"{b}\"}}')" for n, q, b in (('Lightning Bolt', 4, 'main'), ('Mountain', 56, 'main'), ('Goblin Guide', 4, 'maybe'))))
    # the other phone: a wrong password, then the same tournaments
    two = phone(browser, 'two', side='play'); two.goto(URL + '#/account'); two.get_by_label('Email').fill(mail); two.get_by_label('Password', exact=True).fill('wrong password'); tap(two, 'Log in'); sees(two, 'Wrong email or password'); two.get_by_label('Password', exact=True).fill(word); tap(two, 'Log in'); expect(two.locator('[data-email]')).to_have_text(mail); expect(two.locator('[data-name]')).to_contain_text('Ana Maria'); sees(two, 'art by Painter 2'); two.goto(URL + '#/'); two.get_by_role('radio', name='Organize').click(); two.locator('[data-elsewhere]').first.click(); expect(two.locator('[data-code]')).to_have_text(code)
    # she also plays in it, with a deck she keeps in the Collector
    two.goto(URL + f'#/{code}'); expect(two.get_by_label('Your name')).to_have_value('Ana Maria'); two.get_by_label('Your name').fill('Ana'); tap(two, 'Join'); tap(two, 'Write my decklist'); tap(two, 'From Ouphe Collector'); sees(two, 'My Burn'); assert two.locator('[data-deck]').count() == 1; two.wait_for_timeout(400); shot(two, 'my-decks'); two.get_by_text('My Burn').click(); sees(two, 'Legal in Modern'); assert two.get_by_text('Goblin Guide').count() == 0; tap(two, 'Hand in the decklist'); sees(two, 'Handed in')
    bo = phone(browser, 'Bo', hash_=f'#/{code}'); bo.get_by_label('Your name').fill('Bo'); tap(bo, 'Join'); sees(bo, 'You are in')
    one.goto(URL + '#/'); one.get_by_text('Modern,').first.click(); sees(one, '2 players'); tap(one, 'Pair the first round'); one.get_by_role('dialog').get_by_role('button', name='Pair the first round').click(); sees(two, 'You play against'); tap(two, 'Ana 2–0'); sees(two, 'You won 2–0'); one.wait_for_timeout(6000); sees(one, '0–2') if one.get_by_text('0–2').count() else sees(one, '2–0'); one.wait_for_timeout(500); tap(one, 'Finish the tournament'); one.get_by_role('dialog').get_by_role('button', name='Finish').click(); sees(two, 'You finished in place')
    two.goto(URL + '#/played'); expect(two.locator('[data-totals]')).to_contain_text('100 %', timeout=20000); shot(two, 'played'); two.get_by_text('My Burn').click(); sees(two, 'Place 1 of 2'); sees(two, 'Instants (4)'); assert two.get_by_role('dialog').get_by_text('Bo', exact=True).count() == 0; two.wait_for_timeout(400); shot(two, 'played-detail'); two.keyboard.press('Escape'); two.wait_for_timeout(400)
    # the results: what was played here, and something from elsewhere
    two.goto(URL + '#/profile'); tap(two, 'My results'); expect(two.locator('[data-results]')).to_contain_text('100 %'); tap(two, 'Add a result'); d = two.get_by_role('dialog'); d.get_by_label('Name').fill('Store Championship'); d.get_by_label('Format').select_option('Pioneer'); d.get_by_label('Wins').fill('3'); d.get_by_label('Losses').fill('1'); d.get_by_label('Draws').fill('1'); d.get_by_label('Your place').fill('3'); d.get_by_label('How many played').fill('24'); d.get_by_label('Deck').fill('Phoenix'); shot(two, 'result-add'); tap(two, 'Save'); expect(two.locator('[data-result]')).to_have_count(2); two.wait_for_timeout(500); expect(two.locator('[data-results]')).to_contain_text('19'); shot(two, 'results'); two.get_by_role('radio', name='Pioneer').click(); expect(two.locator('[data-result]')).to_have_count(1); two.locator('[data-result]').click(); sees(two, 'Place 3 of 24'); two.keyboard.press('Escape'); two.wait_for_timeout(300)
    # the history outlives the tournament and this phone
    one.wait_for_timeout(1000); tab(one, 'More'); tap(one, 'Delete'); one.get_by_role('dialog').get_by_role('button', name='Delete').click(); two.goto(URL + '#/profile'); two.get_by_role('button', name=re.compile('^Log out')).click(); sees(two, 'Not logged in'); expect(two.locator('[data-name]')).to_contain_text('Your name'); assert two.evaluate("localStorage.ouphe_playing") == '[]'; assert two.evaluate("Object.keys(localStorage).filter(k => k.startsWith('ouphe_t_') || k.startsWith('ouphe_account')).length") == 0
    three = phone(browser, 'three', side='play'); three.goto(URL + '#/account'); three.get_by_label('Email').fill(mail); three.get_by_label('Password', exact=True).fill(word); tap(three, 'Log in'); expect(three.locator('[data-email]')).to_be_visible(); three.goto(URL + '#/played'); three.get_by_text('My Burn').click(); tap(three, 'Remove'); three.get_by_role('dialog').last.get_by_role('button', name='Remove').click(); expect(three.get_by_text('My Burn')).to_have_count(0); sees(three, 'Store Championship'); three.reload(); three.wait_for_timeout(2500); sees(three, 'Store Championship'); expect(three.get_by_text('My Burn')).to_have_count(0)
    # a new password with a code, and the end of the account
    three.goto(URL + '#/profile'); three.get_by_role('button', name=re.compile('^Log out')).click(); three.locator('[data-login]').get_by_role('button', name='Log in').click(); tap(three, 'Forgot password?'); three.get_by_label('Email').fill(mail); tap(three, 'Send the code'); three.get_by_label('Code from the email').fill('123456'); tap(three, 'Continue'); three.get_by_label('New password').fill(word + '!'); tap(three, 'Set new password'); expect(three.locator('[data-email]')).to_be_visible()
    tap(three, 'Delete Account'); three.wait_for_timeout(400); shot(three, 'delete-account'); three.get_by_label('Your password').fill('no'); tap(three, 'Delete account for good'); sees(three, 'Wrong password'); three.get_by_label('Your password').fill(word + '!'); tap(three, 'Delete account for good'); sees(three, 'Your account is deleted'); assert three.evaluate('localStorage.ouphe_account') is None

def league(browser):
    """A league: the question about statistics, two events, who stays out, private statistics and a final."""
    def finish(boss):   # whoever is written first wins every match
        for _ in range(12):
            boss.wait_for_timeout(500)
            while True:
                row = boss.locator('button[data-match]').filter(has_not_text=re.compile('[0-9]–[0-9]')).first
                if not row.count(): break
                row.click(); boss.wait_for_timeout(300); boss.locator('[role=dialog] button', has_text=re.compile('^2–0$')).first.click(); boss.wait_for_timeout(400)
            if boss.get_by_role('button', name='Finish the tournament').count(): break
            boss.get_by_role('button', name=re.compile('^Pair ')).first.click(); boss.wait_for_timeout(300); d = boss.get_by_role('dialog'); d.get_by_role('button', name=re.compile('^Pair ')).click() if d.count() else None
        tap(boss, 'Finish the tournament'); boss.get_by_role('dialog').get_by_role('button', name='Finish').click(); boss.wait_for_timeout(500)
    boss = phone(browser, 'boss'); boss.get_by_role('button', name=re.compile('^New league')).click(); sees(boss, 'Three months'); shot(boss, 'league-new'); boss.get_by_label('Name', exact=True).fill('Winter League'); boss.get_by_role('radio', name='Modern', exact=True).click(); tap(boss, 'Create'); sees(boss, 'The table fills up'); lg = boss.url.split('/league/')[1]
    tap(boss, 'New event'); assert boss.get_by_role('radio', name='Modern', exact=True).get_attribute('aria-checked') == 'true'; boss.get_by_role('switch', name=re.compile('Decklist required')).click(); boss.get_by_role('radiogroup', name='Rounds').get_by_role('radio', name='2', exact=True).click(); tap(boss, 'Create'); code = boss.locator('[data-code]').inner_text(); ev1 = boss.url; tap(boss, 'Share the tournament'); expect(boss.locator('[data-invitation]')).to_be_visible(timeout=20000); src = boss.locator('[data-invitation]').get_attribute('src'); open(f'{SHOTS}/invitation.png', 'wb').write(bytes(boss.evaluate('async (u) => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement("canvas"); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext("2d").drawImage(i, 0, 0); const b = await new Promise((d) => c.toBlob(d)); return [...new Uint8Array(await b.arrayBuffer())] }', src))); shot(boss, 'share'); boss.keyboard.press('Escape'); boss.wait_for_timeout(400)
    ps = {}
    for n, says in (('Ana', 'I agree'), ('Bo', 'I agree'), ('Cy', 'No, just play')):
        p = ps[n] = phone(browser, n, side='play', hash_=f'#/{code}'); sees(p, 'Part of the league Winter League'); expect(p.get_by_role('dialog').get_by_label('Your name')).to_be_visible(); shot(p, 'join') if n == 'Ana' else None; p.get_by_label('Your name').fill(n); p.get_by_label('Deck (optional)').fill('Burn' if n != 'Bo' else 'Tron'); tap(p, 'Join'); d = p.get_by_role('dialog'); expect(d.get_by_text('It is voluntary.')).to_be_visible(); assert p.get_by_text('You are in').count() == 0, 'asked before joining'
        if n == 'Ana': p.wait_for_timeout(400); shot(p, 'consent')
        d.get_by_role('button', name=says).click(); sees(p, 'You are in'); sees(p, 'You agree. Tap' if says == 'I agree' else 'You don\'t take part. Tap')
        p.goto(URL + f'#/p/{code}/deck'); tap(p, 'Paste a list'); p.get_by_role('dialog').get_by_label('Paste a list').fill('56 Mountain\n4 Lightning Bolt'); tap(p, 'Use this list'); sees(p, 'Lightning Bolt'); tap(p, 'Hand in the decklist'); sees(p, 'Handed in'); p.goto(URL + f'#/p/{code}')
    boss.get_by_role('navigation').get_by_role('button', name=re.compile('Players')).click(); boss.get_by_label('Add a player').fill('Dee'); boss.keyboard.press('Enter'); boss.get_by_text('Dee', exact=True).click(); sw = boss.get_by_role('switch', name=re.compile('Agrees to the statistics')); expect(sw).to_be_visible(); assert sw.get_attribute('aria-checked') == 'false'; boss.keyboard.press('Escape'); boss.wait_for_timeout(400)
    boss.get_by_text('Cy', exact=True).click(); sees(boss, 'Answered on their own phone'); boss.keyboard.press('Escape'); boss.wait_for_timeout(400); boss.goto(ev1); finish(boss)
    boss.goto(URL + f'#/league/{lg}'); expect(boss.locator('[data-row]')).to_have_count(4, timeout=20000); boss.wait_for_timeout(3000); shot(boss, 'league-table'); tab(boss, 'Statistics'); sees(boss, 'Statistics from 2 of 4 players'); boss.get_by_role('radio', name='Decklists').click(); expect(boss.locator('[data-list]')).to_have_count(2, timeout=20000); boss.get_by_role('radio', name='Cards', exact=True).click(); sees(boss, 'Lightning Bolt'); shot(boss, 'league-cards'); boss.get_by_role('radio', name='Records').click(); expect(boss.locator('[data-record]').first).to_be_visible(); shot(boss, 'league-records')
    # what a player gets: Cy is in the table and nowhere else
    ana = ps['Ana']; ana.goto(URL + f'#/p/{code}'); ana.get_by_role('button', name=re.compile('^Winter League')).click(); expect(ana.locator('[data-row]')).to_have_count(4, timeout=30000); expect(ana.locator('[data-me]')).to_contain_text('Ana'); shot(ana, 'league-player'); lc = ana.url.split('/l/')[1]
    ask = lambda c: json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:5555/rest/v1/rpc/tour_get', json.dumps({'p_code': c}).encode(), {'content-type': 'application/json'})).read()); state = ask(lc)['state']
    who = {p['name']: p for p in state['players']}; assert not who['Cy'].get('stats') and 'lists' not in who['Cy'] and all('paid' not in p for p in state['players']); assert all(r['deck'] == '' for e in state['events'] for r in e['rows'] if r['p'] in (who['Cy']['id'], who['Dee']['id'])); assert who['Ana']['stats'] and who['Ana']['lists']
    ana.get_by_role('button', name='Cy', exact=False).first.click(); sees(ana, 'doesn\'t take part in the statistics'); ana.keyboard.press('Escape'); ana.wait_for_timeout(400)
    # Bo changes his mind on the page of the league
    bo = ps['Bo']; bo.goto(URL + f'#/l/{lc}'); bo.get_by_role('button', name=re.compile('^Statistics of the league')).click(); bo.get_by_role('dialog').get_by_role('button', name='No, just play').click(); sees(bo, 'You don\'t take part. Tap'); boss.goto(URL + f'#/league/{lg}?tab=stats'); expect(boss.get_by_text('Statistics from 1 of 4 players', exact=False).first).to_be_visible(timeout=30000)
    # the second event knows the players and asks nobody twice; the statistics become private
    boss.goto(URL + f'#/league/{lg}'); tap(boss, 'New event'); tap(boss, 'Create'); code2 = boss.locator('[data-code]').inner_text(); ev2 = boss.url; boss.get_by_role('navigation').get_by_role('button', name=re.compile('Players')).click(); boss.get_by_role('button', name=re.compile('^Players of the league')).click(); boss.get_by_role('checkbox', name='Cy').click(); boss.get_by_role('checkbox', name='Dee').click(); boss.wait_for_timeout(300); shot(boss, 'league-regulars'); boss.get_by_role('button', name='Add 2').click(); sees(boss, '2 players')
    ana.goto(URL + f'#/{code2}'); expect(ana.get_by_label('Your name')).to_have_value('Ana'); tap(ana, 'Join'); sees(ana, 'You are in'); sees(ana, 'You agree. Tap'); sees(boss, '3 players'); boss.goto(ev2); boss.wait_for_timeout(600); finish(boss)
    boss.goto(URL + f'#/league/{lg}?tab=events'); sees(boss, 'Winter League #2'); boss.wait_for_timeout(1500); shot(boss, 'league-events'); boss.goto(URL + f'#/league/{lg}?tab=more'); boss.get_by_role('button', name=re.compile('^Who sees what')).click(); w = boss.get_by_role('dialog'); boss.wait_for_timeout(300); shot(boss, 'who-sees'); w.get_by_role('radio', name='Players of the league').first.click(); w.get_by_role('button', name=re.compile('^Decklists')).click(); w.get_by_role('radio', name='Without names').click(); w.get_by_role('radio', name='The table of the season').click(); boss.wait_for_timeout(200); shot(boss, 'who-sees-own'); tap(boss, 'Save'); boss.wait_for_timeout(2500)
    # players of the league see the statistics, others don't, and nobody whose decklist it is
    ana.goto(URL + f'#/l/{lc}?tab=stats'); expect(ana.get_by_role('navigation').get_by_role('button', name='Statistics')).to_be_visible(timeout=30000); sees(ana, 'Players of the league'); ana.get_by_role('radio', name='Decklists').click(); expect(ana.locator('[data-list]').first).to_be_visible(); assert 'Ana' not in ana.locator('[data-stats]').inner_text(); shot(ana, 'who-sees-player')
    raw = json.dumps(ask(lc)); assert 'Lightning' not in raw and 'Burn' not in raw and 'inner' not in raw, 'only for players: not for anybody with the code'
    boss.get_by_role('button', name=re.compile('^Who sees what')).click(); w = boss.get_by_role('dialog'); assert w.get_by_role('radio', name='Everybody').count() == 0, 'only stricter from now on'; w.get_by_role('radio', name='Only organizers').first.click(); shot(boss, 'who-sees-locked'); tap(boss, 'Save'); boss.wait_for_timeout(2500)
    eve = phone(browser, 'eve', side='play', hash_=f'#/{lc}'); expect(eve.locator('[data-row]')).to_have_count(4, timeout=30000); assert eve.locator('nav button').all_inner_texts() == ['Standings', 'Events']; tab(eve, 'Events'); eve.get_by_role('button', name=re.compile('^Winter League #1')).click(); d = eve.get_by_role('dialog'); expect(d.get_by_text('Cy', exact=True)).to_be_visible(); expect(d.get_by_text(re.compile('points$')).first).to_be_visible(); shot(eve, 'league-event'); raw = json.dumps(ask(lc)); assert 'Lightning' not in raw and 'Burn' not in raw and 'hidden' not in raw, 'private statistics never leave the server'
    boss.goto(URL + f'#/league/{lg}?tab=stats'); sees(boss, 'Only organizers'); sees(boss, 'Ana'); shot(boss, 'league-stats')
    # files: a copy for everybody holds nothing that only organizers see
    with boss.expect_download() as got: boss.goto(URL + f'#/league/{lg}?tab=more'); boss.get_by_role('button', name=re.compile('^Save as a file')).click(); boss.wait_for_timeout(300); shot(boss, 'file-sheet'); boss.get_by_role('button', name=re.compile('^A copy to look at')).click(); boss.get_by_role('button', name='Save', exact=True).click()
    got.value.save_as('/tmp/copy.ouphe.json'); raw = open('/tmp/copy.ouphe.json').read(); assert 'Lightning' not in raw and 'Burn' not in raw and '"key"' not in raw and 'paid' not in raw and 'hidden' not in raw, 'a copy is for everybody'
    # the final with the best of the table
    boss.goto(URL + f'#/league/{lg}'); tap(boss, 'Final'); sees(boss, 'The best 4 of the table'); tap(boss, 'Create'); finish(boss); boss.goto(URL + f'#/league/{lg}'); expect(boss.locator('[data-champion]')).to_be_visible(timeout=20000); shot(boss, 'league-champion'); tap(boss, 'Poster of the best'); expect(boss.locator('[data-poster]')).to_be_visible(timeout=20000); cv = __import__('PIL.Image', fromlist=['x']); im = cv.new('RGB', (900, 1200), '#3a6ea5'); __import__('PIL.ImageDraw', fromlist=['x']).Draw(im).ellipse((250, 250, 650, 750), fill='#f2c9a0'); im.save('/tmp/face.jpg'); boss.get_by_label('Choose a photo of Ana').set_input_files('/tmp/face.jpg'); expect(boss.locator('[data-photo="Ana"] img')).to_be_visible(); boss.wait_for_timeout(1500); assert boss.locator('[data-photo="Cy"]').get_by_text('Only place, points and record').count() == 1; src = boss.locator('[data-poster]').get_attribute('src'); open(f'{SHOTS}/poster.jpg', 'wb').write(__import__('base64').b64decode(src.split(',')[1])); shot(boss, 'poster-page'); boss.evaluate("window.printed = 0; const c = document.createElement.bind(document); document.createElement = (n) => { const e = c(n); if (n === 'iframe') setTimeout(() => { e.contentWindow.print = () => { window.printed = e.contentDocument.images.length; }; }, 0); return e; }; null"); tap(boss, 'Print'); boss.wait_for_function('() => window.printed === 1')
    boss.goto(URL + f'#/league/{lg}?tab=more'); boss.get_by_role('button', name=re.compile('^Start the next season')).click(); boss.wait_for_timeout(300); boss.get_by_role('dialog').get_by_role('button', name='Start', exact=True).click(); sees(boss, 'The table fills up'); boss.goto(URL + '#/'); sees(boss, 'Winter League'); shot(boss, 'organize-leagues')

def files(browser):
    """Leagues and tournaments as files: a copy to look at, a backup that comes back, and files that are none."""
    def save(p, kind, to):
        p.get_by_role('button', name=re.compile('^Save as a file')).click(); p.get_by_role('button', name=re.compile('^' + kind)).click() if kind else None
        with p.expect_download() as got: p.get_by_role('button', name='Save', exact=True).click()
        got.value.save_as(to); assert got.value.suggested_filename.endswith('.ouphe.json'), got.value.suggested_filename
    boss = phone(browser, 'files'); tap(boss, 'New league', exact=False); boss.get_by_label('Name', exact=True).fill('Paper League'); tap(boss, 'Create'); boss.wait_for_url(re.compile('league/')); lg = boss.url.split('/league/')[1].split('?')[0]; tap(boss, 'New event'); tap(boss, 'Create'); ev = boss.url; code = boss.locator('[data-code]').inner_text(); tab(boss, 'Players')
    for n in ('Ana', 'Bo'): boss.get_by_label('Add a player').fill(n); tap(boss, 'Add')
    tab(boss, 'Round'); tap(boss, 'Pair the first round'); boss.wait_for_timeout(300); boss.locator('[data-match]').first.click(); boss.wait_for_timeout(300); boss.get_by_role('dialog').get_by_role('button', name=re.compile('Ana 2–0')).click(); boss.wait_for_timeout(400); tap(boss, 'Finish the tournament'); boss.get_by_role('dialog').get_by_role('button', name='Finish').click(); boss.wait_for_timeout(2500)
    boss.goto(URL + f'#/league/{lg}?tab=more'); save(boss, 'A copy', '/tmp/a.json'); save(boss, 'A backup', '/tmp/b.json'); assert 'key' not in json.loads(open('/tmp/a.json').read())['main']; secret = json.loads(open('/tmp/b.json').read())['main']['key']; assert secret not in open('/tmp/a.json').read()
    # somebody without a connection opens the copy
    eve = phone(browser, 'reader', side='play'); eve.context.route('**/rest/v1/**', lambda r: r.abort()); eve.get_by_label('Open a file').set_input_files('/tmp/a.json'); sees(eve, 'A copy to look at'); shot(eve, 'file-open'); tap(eve, 'Open here'); expect(eve.locator('[data-row]')).to_have_count(2); expect(eve.locator('[data-copy]')).to_be_visible(); shot(eve, 'file-copy'); tab(eve, 'Events'); eve.get_by_role('button', name=re.compile('^Paper League #1')).click(); tap(eve, 'Open the tournament'); eve.wait_for_url(re.compile('FILE-.*-1')); sees(eve, 'Ana')
    eve.goto(URL + '#/'); sees(eve, 'From a file'); eve.reload(); tap(eve, 'Paper League', exact=False); expect(eve.locator('[data-row]')).to_have_count(2); tap(eve, 'Remove this copy'); eve.get_by_role('dialog').get_by_role('button', name='Remove').click(); eve.wait_for_timeout(500); assert eve.get_by_text('Paper League').count() == 0
    # files that are none, or that somebody changed
    for i, bad in enumerate(['hello', '{}', json.dumps({'ouphe': 1, 'kind': 'copy', 'main': {'name': {'a': 1}, 'players': []}}), open('/tmp/a.json').read().replace('"rows":[', '"rows":[5,', 1), open('/tmp/b.json').read().replace(secret, '../../x')]):
        open('/tmp/bad.json', 'w').write(bad); eve.get_by_label('Open a file').set_input_files('/tmp/bad.json'); sees(eve, 'or it is damaged'); eve.keyboard.press('Escape'); eve.wait_for_timeout(300)
    # the backup: here already, then from the server, then after everything was deleted
    boss.goto(URL + '#/'); boss.get_by_label('Open a file').set_input_files('/tmp/b.json'); tap(boss, 'Bring it back'); sees(boss, 'already on this phone')
    new = phone(browser, 'new phone', side='organize'); new.get_by_label('Open a file').set_input_files('/tmp/b.json'); sees(new, 'A backup for organizers'); shot(new, 'file-backup'); tap(new, 'Bring it back'); sees(new, 'It is back, with the newest'); expect(new.locator('[data-row]')).to_have_count(2); assert new.url.count('/league/')
    boss.goto(ev); tab(boss, 'More'); tap(boss, 'Delete'); boss.get_by_role('dialog').get_by_role('button', name='Delete').click(); boss.wait_for_timeout(600); boss.goto(URL + f'#/league/{lg}?tab=more'); tap(boss, 'Delete'); boss.get_by_role('dialog').get_by_role('button', name='Delete').click(); boss.wait_for_timeout(1500); assert boss.get_by_text('Paper League').count() == 0
    boss.get_by_label('Open a file').set_input_files('/tmp/b.json'); tap(boss, 'Bring it back'); sees(boss, 'It has a new code'); expect(boss.locator('[data-row]')).to_have_count(2); boss.wait_for_timeout(2000); tab(boss, 'Events'); boss.get_by_role('button', name=re.compile('^Paper League #1')).click(); tap(boss, 'Open the tournament'); boss.wait_for_url(re.compile('/run/')); sees(boss, 'Ana'); boss.goto(URL + f'#/league/' + boss.evaluate("Object.keys(localStorage).filter((k) => k.startsWith('ouphe_t_')).map((k) => JSON.parse(localStorage[k])).find((r) => r.state.type === 'league').id") + '?tab=more'); sees(boss, 'Code ')
    # one tournament, as a player saves it
    solo = phone(browser, 'one tournament', side='play', hash_='#/p/DEMO24'); sees(solo, 'Champion of the league'); tab(solo, 'Events'); solo.get_by_role('button', name=re.compile('^Final')).first.click(); tap(solo, 'Open the tournament'); solo.wait_for_timeout(800); save(solo, '', '/tmp/c.json'); solo.goto(URL + '#/'); solo.get_by_label('Open a file').set_input_files('/tmp/c.json'); tap(solo, 'Open here'); expect(solo.locator('[data-copy]')).to_be_visible(); shot(solo, 'file-tournament')

def calendar(browser):
    """The dates of a league: planned in one go, moved, called off, and everybody hears of it."""
    def catch(p): p.evaluate("Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); window.told = []; ServiceWorkerRegistration.prototype.showNotification = async function (title, o) { window.told.push(title + ' / ' + o.body); }; null")
    boss = phone(browser, 'boss'); boss.evaluate("window.sent = []; navigator.share = async (o) => { window.sent.push(o.text); }; null"); boss.get_by_role('button', name=re.compile('^New league')).click(); boss.get_by_label('Name', exact=True).fill('Friday League'); boss.get_by_role('radio', name='No end').click(); boss.get_by_role('radio', name='Every week').click(); boss.get_by_label('First date').fill('2027-01-08T18:30'); boss.get_by_role('radio', name='4', exact=True).click(); sees(boss, '4 dates, the last on'); shot(boss, 'calendar-plan'); tap(boss, 'Create'); lg = boss.url.split('/league/')[1]
    tab(boss, 'Events'); cal = boss.locator('[data-calendar]'); expect(cal.get_by_role('button', name=re.compile('^Fri'))).to_have_count(4); shot(boss, 'calendar')
    # sign-up for the first date: the day and the hour are there
    cal.get_by_role('button', name=re.compile('^Fri')).first.click(); boss.get_by_role('dialog').get_by_role('button', name=re.compile('^Open the sign-up')).click(); expect(boss.get_by_label('Date and time')).to_have_value('2027-01-08T18:30'); tap(boss, 'Create'); code = boss.locator('[data-code]').inner_text(); run = boss.url
    ana = phone(browser, 'Ana', side='play', hash_=f'#/{code}', bell=True); sees(ana, '8 Jan 2027'); ana.get_by_label('Your name').fill('Ana'); tap(ana, 'Join'); d = ana.get_by_role('dialog'); d.get_by_role('button', name='No, just play').click(); sees(ana, 'You are in'); tap(ana, 'Turn on'); ana.goto(URL + '#/'); sees(ana, 'Next: Fri'); ana.get_by_role('button', name=re.compile('^Friday League Next')).click(); expect(ana.locator('[data-next]')).to_contain_text('8 Jan'); lc = ana.url.split('/l/')[1]; catch(ana)
    # the second one moves by a day, and the later ones too; then one is called off
    boss.goto(URL + f'#/league/{lg}?tab=events'); expect(cal.get_by_role('button', name=re.compile('^Fri'))).to_have_count(3); boss.evaluate("window.sent = []; navigator.share = async (o) => { window.sent.push(o.text); }; null"); cal.get_by_role('button', name=re.compile('^Fri')).first.click(); boss.get_by_label('Date and time').fill('2027-01-16T17:00'); boss.get_by_role('switch', name=re.compile('Move the later dates too')).click(); shot(boss, 'calendar-move'); tap(boss, 'Save'); d = boss.get_by_role('dialog'); expect(d.get_by_text('Tell the players').first).to_be_visible(); assert d.inner_text().count('New date:') == 3; shot(boss, 'calendar-tell'); tap(boss, 'Send it'); boss.wait_for_function('() => window.sent.length === 1'); said = boss.evaluate('window.sent[0]'); assert f'#/l/{lc}' in said and 'Friday League' in said, said
    boss.keyboard.press('Escape'); boss.wait_for_timeout(400); expect(cal.get_by_role('button', name=re.compile('^Sat'))).to_have_count(3); sees(boss, 'Moved, before: Fri'); cal.get_by_role('button', name=re.compile('^Sat')).nth(1).click(); boss.get_by_role('dialog').get_by_role('button', name=re.compile('^Call it off')).click(); boss.wait_for_timeout(400); boss.keyboard.press('Escape'); sees(boss, 'Called off')
    ana.evaluate("delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); null"); ana.wait_for_function("() => window.told.join().includes('New date: Sat')", timeout=40000)
    ana.evaluate('delete document.hidden; null'); tab(ana, 'Events'); expect(ana.locator('[data-date]')).to_have_count(3, timeout=30000); sees(ana, 'Moved, before: Fri'); shot(ana, 'calendar-player')
    # the tournament itself is moved: the calendar and everybody else know
    boss.goto(run + '?tab=more'); boss.get_by_role('button', name=re.compile('^Change the tournament')).click(); boss.get_by_label('Date and time').fill('2027-01-09T16:00'); tap(boss, 'Save'); ana.goto(URL + f'#/l/{lc}'); expect(ana.get_by_text('9 Jan').first).to_be_visible(timeout=40000)

def faces(browser):
    """A shop uploads its logo and organizes; players see it, and everybody sees everybody's picture."""
    from PIL import Image, ImageDraw
    logo = Image.new('RGB', (900, 420), '#7a2f3b'); ImageDraw.Draw(logo).rectangle((120, 120, 780, 300), fill='#f4e8d0'); logo.save('/tmp/logo.png'); me = Image.new('RGB', (600, 800), '#3a6ea5'); ImageDraw.Draw(me).ellipse((150, 150, 450, 550), fill='#f2c9a0'); me.save('/tmp/me.jpg')
    def login(p, mail):
        p.goto(URL + '#/profile'); p.locator('[data-login]').get_by_role('button', name='Create an account').click(); p.get_by_label('Email').fill(mail); p.get_by_label('Password', exact=True).fill('a long sentence 42'); tap(p, 'Create account'); p.get_by_label('Code from the email').fill('123456'); tap(p, 'Continue'); expect(p.locator('[data-email]')).to_have_text(mail)
    def upload(p, file, fit=None):
        p.locator('[data-avatar]').click(); p.get_by_role('radio', name='Photo or logo').click(); p.get_by_label('Choose a picture').set_input_files(file); p.get_by_role('radio', name=re.compile(fit)).click() if fit else None; expect(p.get_by_role('dialog').locator('img')).to_be_visible(); p.wait_for_timeout(500); shot(p, 'upload'); tap(p, 'Save'); expect(p.get_by_role('dialog')).to_have_count(0, timeout=15000); expect(p.locator('[data-avatar] img')).to_be_visible()
    boss = phone(browser, 'shop'); boss.goto(URL + '#/profile'); boss.locator('[data-avatar]').click(); boss.get_by_role('radio', name='Photo or logo').click(); sees(boss, 'Uploading a picture needs an account'); boss.keyboard.press('Escape'); boss.wait_for_timeout(400)
    login(boss, f'shop{os.getpid()}@example.com'); boss.locator('[data-name]').click(); boss.get_by_role('dialog').get_by_label('Your name').fill('Guildhall Games'); tap(boss, 'Save'); boss.wait_for_timeout(400); upload(boss, '/tmp/logo.png'); assert 'data:' not in boss.evaluate('JSON.stringify(JSON.parse(localStorage.ouphe_settings || "{}").playerArt || {})') and boss.evaluate('localStorage.ouphe_pictures.length') < 60000
    boss.goto(URL + '#/'); tap(boss, 'New tournament'); expect(boss.get_by_role('switch', name='Show who organizes it')).to_have_attribute('aria-checked', 'true'); tap(boss, 'Create'); code = boss.locator('[data-code]').inner_text(); run = boss.url; tap(boss, 'Share the tournament'); expect(boss.locator('[data-invitation]')).to_be_visible(timeout=20000); shot(boss, 'share-host'); boss.keyboard.press('Escape')
    ana = phone(browser, 'Ana', side='play'); login(ana, f'anaface{os.getpid()}@example.com'); upload(ana, '/tmp/me.jpg', '^Fill'); ana.goto(URL + f'#/{code}'); expect(ana.locator('[data-host]')).to_contain_text('Guildhall Games'); expect(ana.locator('[data-host] img')).to_be_visible(timeout=10000); shot(ana, 'join-host'); ana.get_by_label('Your name').fill('Ana'); tap(ana, 'Join'); sees(ana, 'You are in')
    bo = phone(browser, 'Bo', side='play', playerArt={'url': 'https://cards.scryfall.io/art_crop/front/1/1/2.jpg', 'card': 'Serra Angel', 'artist': 'Painter 2'}); bo.goto(URL + f'#/{code}'); bo.get_by_label('Your name').fill('Bo'); tap(bo, 'Join'); sees(bo, 'You are in'); cy = phone(browser, 'Cy', side='play', hash_=f'#/{code}'); cy.get_by_label('Your name').fill('Cy'); tap(cy, 'Join'); sees(cy, 'You are in')
    expect(boss.locator('main [data-face=picture]')).to_have_count(2, timeout=30000); expect(cy.locator('main [data-face=picture]')).to_have_count(2, timeout=30000); shot(cy, 'faces-list'); tab(boss, 'Players'); expect(boss.locator('main [data-face=picture]')).to_have_count(2); shot(boss, 'faces-players')
    # the organizer hides one, and brings it back
    boss.get_by_text('Bo', exact=True).click(); tap(boss, 'Hide this picture'); expect(boss.get_by_role('button', name='Show the picture again')).to_be_visible(timeout=15000); boss.keyboard.press('Escape'); expect(cy.locator('main [data-face=picture]')).to_have_count(1, timeout=30000); boss.wait_for_timeout(400); boss.get_by_text('Bo', exact=True).click(); tap(boss, 'Show the picture again'); boss.keyboard.press('Escape'); expect(cy.locator('main [data-face=picture]')).to_have_count(2, timeout=30000); boss.wait_for_timeout(400)
    boss.goto(run); tap(boss, 'Pair the first round'); sees(boss, 'Start the clock'); shot(boss, 'faces-round'); expect(ana.locator('[data-table]').or_(ana.get_by_text('You have a bye'))).to_be_visible(timeout=30000); ana.wait_for_timeout(500); tab(ana, 'Pairings'); expect(ana.locator('[data-match] [data-face=picture]')).to_have_count(2, timeout=30000); tab(ana, 'Standings'); expect(ana.locator('table [data-face=picture]')).to_have_count(2); shot(ana, 'faces-standings')
    tv = phone(browser, 'tv', width=1280, height=720, scale=1, hash_=f'#/screen/{code}'); expect(tv.locator('[data-face=picture]').first).to_be_visible(timeout=20000); shot(tv, 'faces-tv')
    # the life counter: my picture on my side, by itself and from the match
    against = boss.evaluate("(() => { const s = Object.keys(localStorage).filter(k => k.startsWith('ouphe_t_')).map(k => JSON.parse(localStorage[k]).state)[0]; const n = id => s.players.find(p => p.id === id).name; const m = s.played[0].matches.find(m => m.p.map(n).includes('Ana')); return m.p.map(n).filter(x => x !== 'Ana')[0] || '' })()"); print('Ana plays', against or 'nobody')
    ana.goto(URL + '#/play'); expect(ana.locator('main').get_by_text('Ana', exact=True)).to_be_visible(); expect(ana.locator('main').get_by_text(against or 'Player 2', exact=True)).to_be_visible(timeout=20000); assert ana.locator('main img').count() == (2 if against == 'Bo' else 1), 'the pictures of who sits there'; assert ana.locator('main img').first.get_attribute('src').startswith('data:image/'); shot(ana, 'life-mine'); ana.goto(URL + f'#/p/{code}'); lc = ana.get_by_role('button', name=re.compile('^Life counter'))
    if lc.count(): lc.click(); ana.wait_for_url(re.compile('play/table')); ana.wait_for_timeout(1500); assert 'data:image/' in ana.content(); shot(ana, 'life-faces')
    # the picture goes away for everybody
    ana.goto(URL + '#/profile'); ana.locator('[data-avatar]').click(); tap(ana, 'Remove the picture'); expect(ana.locator('[data-avatar] img')).to_have_count(0); tab(cy, 'Standings'); expect(cy.locator('table [data-face=picture]')).to_have_count(1, timeout=40000)

def notices(browser):
    """Everybody hears what concerns them, with the page in the background."""
    def pocket(p): p.evaluate("Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })")
    def catch(p): p.evaluate("window.told = []; ServiceWorkerRegistration.prototype.showNotification = async function (title, o) { window.told.push(title + ' / ' + o.body); }; null")
    def heard(p, text, ms=30000): p.wait_for_function('text => window.told.some((x) => x.includes(text))', arg=text, timeout=ms)
    boss = phone(browser, 'boss', bell=True); tap(boss, 'New tournament'); boss.get_by_label('Name', exact=True).fill('Loud Night'); tap(boss, 'Create'); code = boss.locator('[data-code]').inner_text(); sees(boss, 'Get a notification?'); shot(boss, 'news-offer'); tap(boss, 'Turn on'); expect(boss.locator('[data-news-offer]')).to_have_count(0)
    ps = {}
    for n in ('Ana', 'Bo'):
        p = ps[n] = phone(browser, n, side='play', hash_=f'#/{code}', bell=True); p.get_by_label('Your name').fill(n); tap(p, 'Join'); sees(p, 'You are in'); tap(p, 'Turn on'); expect(p.locator('[data-news-offer]')).to_have_count(0)
    sees(boss, '2 players'); catch(boss); pocket(boss); cy = phone(browser, 'Cy', side='play', hash_=f'#/{code}', bell=True); cy.get_by_label('Your name').fill('Cy'); tap(cy, 'Join'); sees(cy, 'You are in'); tap(cy, 'No, thanks'); heard(boss, 'Cy joined / 3 players now · Loud Night'); cy.get_by_role('button', name='Leave the tournament').click(); cy.get_by_role('dialog').get_by_role('button', name='Leave').click(); heard(boss, 'Cy dropped out')
    for p in ps.values(): catch(p); pocket(p)
    boss.evaluate('delete document.hidden'); tap(boss, 'Pair the first round')
    for a, b in (('Ana', 'Bo'), ('Bo', 'Ana')): heard(ps[a], f'Round 1: table 1 / You play against {b}')
    tap(boss, 'Start the clock'); [heard(p, 'The clock is running / You have 50 minutes') for p in ps.values()]
    boss.locator('[data-match]').first.click(); boss.get_by_role('dialog').get_by_role('button', name='+5', exact=True).click(); [heard(p, 'Extra time for your table / +5') for p in ps.values()]; boss.keyboard.press('Escape'); boss.wait_for_timeout(400); pocket(boss)
    tap(ps['Ana'], 'Call the organizer'); heard(boss, 'Table 1 calls you / Ana is calling'); boss.locator('[data-match]').first.click(); boss.get_by_role('dialog').get_by_role('button', name='Done').click(); heard(ps['Ana'], 'The organizer saw your call'); assert not any('saw your call' in x for x in ps['Bo'].evaluate('window.told'))
    tap(ps['Ana'], 'Ana 2–0'); heard(ps['Bo'], 'Ana reported a result / You lost 0–2. Is it right?'); heard(boss, 'All results are in'); tap(ps['Bo'], 'No'); heard(boss, 'Table 1 doesn\'t agree'); heard(ps['Ana'], 'You don\'t agree on the result')
    boss.locator('[data-match]').first.click(); tap(boss, 'Bo 2–0'); heard(ps['Ana'], 'The organizer set your result / You lost 0–2'); tap(boss, 'Finish the tournament'); boss.get_by_role('dialog').get_by_role('button', name='Finish').click(); [heard(p, 'The tournament is over') for p in ps.values()]
    told = ps['Bo'].evaluate('window.told'); assert len(told) == len(set(told)), told; print('  Bo heard:', *told, sep='\n    ')
    # switched off by kind, and altogether
    q = ps['Bo']; q.goto(URL + '#/settings'); tap(q, 'Notifications', exact=False); shot(q, 'news-settings'); tap(q, 'When I play', exact=False); shot(q, 'news-play'); q.get_by_role('switch', name='Decklists').click(); assert q.evaluate('JSON.parse(localStorage.ouphe_settings).newsOff') == ['play-lists']; q.go_back(); q.get_by_role('switch', name=re.compile('^Notifications')).click(); assert q.evaluate('JSON.parse(localStorage.ouphe_settings).news') is False

def settings(browser):
    p = phone(browser, 'settings', hash_='#/settings'); shot(p, 'settings'); assert p.get_by_role('switch').count() == 0; tap(p, 'Notifications', exact=False); shot(p, 'settings-news'); p.go_back(); tap(p, 'Appearance', exact=False); shot(p, 'settings-look'); p.go_back(); tap(p, 'Sounds and animations', exact=False); assert p.get_by_role('switch').count() == 3; shot(p, 'settings-effects'); p.go_back(); p.get_by_role('button', name=re.compile('Customize')).click(); shot(p, 'ouphe'); p.get_by_role('radio', name='Colors').click(); p.get_by_role('radio', name='Izzet').click(); p.go_back(); sees(p, 'Izzet')
    tap(p, 'Language', exact=False); shot(p, 'languages'); p.get_by_role('radio', name='Español').click(); p.wait_for_timeout(2500); sees(p, 'Idioma'); shot(p, 'settings-es')
    p.evaluate("() => { localStorage.setItem('ouphe_texts_pl', JSON.stringify({ Settings: 'Ustawienia', Language: 'Język' })); }"); key = p.evaluate("() => Object.keys(localStorage).find((k) => { try { return JSON.parse(localStorage[k]).language === 'es'; } catch { return false; } })"); p.evaluate("(k) => localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage[k]), language: 'pl' }))", key); p.reload(); sees(p, 'Ustawienia'); sees(p, 'Polski'); sees(p, 'Notifications')   # a language made on the phone

if __name__ == '__main__':
    with sync_playwright() as w:
        b = w.chromium.launch()
        for part in (sides, account, faces, league, files, calendar, notices, evening, draft, giant, decklists, around, tools, pods, knockout, crowd, settings):
            if len(sys.argv) > 2 and part.__name__ not in sys.argv[2:]: continue
            part(b); print(part.__name__, 'good')
        b.close()
    errors = [e for e in errors if "reading 'setAttribute'" not in e]   # the Ouphe of the Collector, left in the middle of a move; nobody sees it
    print('ERRORS', errors); sys.exit(bool(errors))
