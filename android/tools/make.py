"""Makes the icons of every palette (the Ouphe with a crown), their start screens and the manifest.
Only needed when one of those changes: python3 android/tools/make.py   (needs playwright and pillow)"""
import io, os, re
from PIL import Image
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); APP = os.path.join(HERE, '../app/src/main'); RES = APP + '/res'; ROOT = os.path.join(HERE, '../..')
def put(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True); open(path, 'w').write(text)

# ---- pictures
feet = re.search(r"FEET = '([^']+)'", open(f'{ROOT}/shared/components/mtg/OupheAct.jsx').read())[1]
cut, crown = re.search(r"  crown: \{.*?cut: (\d+), art: '(.*?)' \}", open(f'{ROOT}/shared/lib/wardrobe.js').read()).groups()
skins = sorted(os.listdir(f'{ROOT}/public/ouphe/skins'))
eyes = ''.join(f'<circle cx="{x}" cy="149.4" r="24" fill="#101735"/><circle cx="{x}" cy="149.4" r="15.4" fill="#91F8F3"/>' for x in (157.4, 237.7))
def data(skin, part): return 'data:image/png;base64,' + __import__('base64').b64encode(open(f'{ROOT}/public/ouphe/skins/{skin}/{part}.png', 'rb').read()).decode()
def drawing(skin, size, scale, y):
    im = lambda part: f'<image href="{data(skin, part)}" width="400" height="355"/>'
    x = (432 - 400 * scale) / 2
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 432 432"><g transform="translate({x} {y}) scale({scale})"><path d="{feet}" fill="#101735"/>{im("sparks")}{im("ear1")}{im("ear2")}<clipPath id="c"><rect x="-50" y="{cut}" width="500" height="400"/></clipPath><g clip-path="url(#c)">{im("body")}</g>{eyes}{crown}</g></svg>'
def webp(im, path): os.makedirs(os.path.dirname(path), exist_ok=True); im.save(path, quality=88, method=6)
with sync_playwright() as p:
    b = p.chromium.launch(); page = b.new_page(viewport={'width': 600, 'height': 600})
    def shoot(skin, size, scale, y):
        page.set_content(f'<body style="margin:0;background:transparent">{drawing(skin, size, scale, y)}</body>'); page.wait_for_timeout(120)
        return Image.open(io.BytesIO(page.screenshot(omit_background=True, clip={'x': 0, 'y': 0, 'width': size, 'height': size}))).convert('RGBA')
    TEAL = (14, 106, 99, 255)
    for skin in skins:
        n = skin.replace('-', '_'); front = shoot(skin, 432, 0.6, 118)
        webp(front, f'{RES}/mipmap-xxxhdpi/ic_ouphe_{n}_front.webp')
        whole = Image.new('RGBA', (432, 432), TEAL); whole.alpha_composite(front); webp(whole.crop((72, 72, 360, 360)).resize((192, 192), Image.LANCZOS), f'{RES}/mipmap-xxxhdpi/ic_ouphe_{n}.webp')
        put(f'{RES}/mipmap-anydpi-v26/ic_ouphe_{n}.xml', f'<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n    <background android:drawable="@color/ic_launcher_background"/>\n    <foreground android:drawable="@mipmap/ic_ouphe_{n}_front"/>\n</adaptive-icon>\n')
    web = Image.new('RGBA', (512, 512), TEAL); web.alpha_composite(shoot('classic', 512, 0.83, 78)); web.convert('RGB').save(os.path.join(HERE, '../../public/icon.png'))
    b.close()
put(f'{RES}/values/splash.xml', '<?xml version="1.0" encoding="utf-8"?>\n<!-- Start screens for the palettes of the Ouphe, made by tools/make.py. -->\n<resources>\n    <style name="Splash" parent="AppTheme.NoActionBarLaunch" />\n' + ''.join(f'    <style name="Splash.{s.replace("-", "_")}" parent="AppTheme.NoActionBarLaunch"><item name="windowSplashScreenAnimatedIcon">@mipmap/ic_ouphe_{s.replace("-", "_")}_front</item></style>\n' for s in skins if s != 'classic') + '</resources>\n')

# ---- manifest
def alias(skin):
    n = skin.replace('-', '_'); name = '.MainActivity' if skin == 'classic' else f'.skin.{n}'; off = '' if skin == 'classic' else ' android:enabled="false"'
    return f'''        <activity-alias android:name="{name}" android:targetActivity=".OupheActivity"{off} android:exported="true" android:icon="@mipmap/ic_ouphe_{n}" android:roundIcon="@mipmap/ic_ouphe_{n}" android:label="@string/app_name">
            <intent-filter><action android:name="android.intent.action.MAIN" /><category android:name="android.intent.category.LAUNCHER" /></intent-filter>
        </activity-alias>
'''
put(f'{APP}/AndroidManifest.xml', f'''<?xml version="1.0" encoding="utf-8"?>
<!-- Made by tools/make.py. -->
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <application
        android:allowBackup="false"
        android:hasFragileUserData="true"
        android:usesCleartextTraffic="false"
        android:icon="@mipmap/ic_ouphe_classic"
        android:label="@string/app_name"
        android:roundIcon="@mipmap/ic_ouphe_classic"
        android:supportsRtl="true"
        android:theme="@style/AppTheme">

        <activity
            android:configChanges="orientation|keyboardHidden|keyboard|screenSize|locale|smallestScreenSize|screenLayout|uiMode|navigation|density"
            android:name=".OupheActivity"
            android:label="@string/app_name"
            android:theme="@style/AppTheme.NoActionBarLaunch"
            android:launchMode="singleTask"
            android:exported="true" />

        <!-- One icon for each palette of the Ouphe; OupheIcon shows one of them. -->
{''.join(alias(s) for s in ['classic'] + [s for s in skins if s != 'classic'])}
        <!-- The QR scanner of Google Play services is fetched when the app is installed. -->
        <meta-data android:name="com.google.mlkit.vision.DEPENDENCIES" android:value="barcode_ui" />

        <!-- Follows a tournament that is going on while the screen is off. -->
        <service android:name=".WatchService" android:exported="false" android:foregroundServiceType="specialUse">
            <property android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE" android:value="Tells players and organizers of a running tournament about pairings, the clock and calls" />
        </service>

        <provider
            android:name="androidx.core.content.FileProvider"
            android:authorities="${{applicationId}}.fileprovider"
            android:exported="false"
            android:grantUriPermissions="true">
            <meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/file_paths" />
        </provider>
    </application>

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.VIBRATE" />
    <!-- Notifications about a tournament that is going on. -->
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_SPECIAL_USE" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />
    <!-- Asked only when somebody taps "Use my location", to fill in the postcode. -->
    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
    <uses-feature android:name="android.hardware.location" android:required="false" />
</manifest>
''')
