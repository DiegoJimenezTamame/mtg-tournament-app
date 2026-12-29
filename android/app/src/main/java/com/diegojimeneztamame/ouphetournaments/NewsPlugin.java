package com.diegojimeneztamame.ouphetournaments;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.webkit.WebView;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.lang.ref.WeakReference;

/** Notifications about a tournament. What to say is decided by the page (src/lib/watch.js); this shows it. */
@CapacitorPlugin(name = "News", permissions = @Permission(alias = "news", strings = { "android.permission.POST_NOTIFICATIONS" }))
public class NewsPlugin extends Plugin {

    static final String LOUD = "loud";
    private static final String CALM = "calm";
    static final String FOLLOWING = "following";
    private static WeakReference<NewsPlugin> running = new WeakReference<>(null);

    @Override
    public void load() {
        running = new WeakReference<>(this);
        opened(getActivity().getIntent());
    }

    /** WatchService asks the page to look for news. False when there is no page any more. */
    static boolean tick() {
        NewsPlugin plugin = running.get();
        if (plugin == null || plugin.getBridge() == null) return false;
        WebView page = plugin.getBridge().getWebView();
        if (page == null) return false;
        page.evaluateJavascript("window.oupheTick && window.oupheTick()", null);
        return true;
    }

    private boolean allowed() {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("news") != PermissionState.GRANTED) return false;
        return NotificationManagerCompat.from(getContext()).areNotificationsEnabled();
    }

    private void answer(PluginCall call) {
        JSObject result = new JSObject();
        result.put("granted", allowed());
        call.resolve(result);
    }

    /** Asks for permission, which Android has wanted since version 13. */
    @PluginMethod
    public void ask(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || getPermissionState("news") == PermissionState.GRANTED) answer(call);
        else requestPermissionForAlias("news", call, "answered");
    }

    @PermissionCallback
    private void answered(PluginCall call) {
        answer(call);
    }

    static void channels(Context context, String loud, String calm, String following) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        NotificationChannel first = new NotificationChannel(LOUD, loud, NotificationManager.IMPORTANCE_HIGH);
        first.enableVibration(true);
        manager.createNotificationChannel(first);
        manager.createNotificationChannel(new NotificationChannel(CALM, calm, NotificationManager.IMPORTANCE_DEFAULT));
        NotificationChannel last = new NotificationChannel(FOLLOWING, following, NotificationManager.IMPORTANCE_LOW);
        last.setShowBadge(false);
        manager.createNotificationChannel(last);
    }

    static PendingIntent open(Context context, String url) {
        Intent intent = new Intent(context, OupheActivity.class).setAction(Intent.ACTION_VIEW).putExtra("news", url).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(context, url.hashCode(), intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** { title, text, tag, url, loud }. A later one with the same tag takes the place of the one before. */
    @PluginMethod
    public void show(PluginCall call) {
        if (!allowed()) {
            call.resolve();
            return;
        }
        boolean loud = Boolean.TRUE.equals(call.getBoolean("loud", false));
        channels(getContext(), "Important", "Other news", "Following a tournament");
        Notification note = new NotificationCompat.Builder(getContext(), loud ? LOUD : CALM)
            .setSmallIcon(R.drawable.ic_news)
            .setColor(0xFFE3A93B)
            .setContentTitle(call.getString("title", ""))
            .setContentText(call.getString("text", ""))
            .setStyle(new NotificationCompat.BigTextStyle().bigText(call.getString("text", "")))
            .setPriority(loud ? NotificationCompat.PRIORITY_HIGH : NotificationCompat.PRIORITY_DEFAULT)
            .setCategory(loud ? NotificationCompat.CATEGORY_EVENT : NotificationCompat.CATEGORY_STATUS)
            .setDefaults(NotificationCompat.DEFAULT_ALL)
            .setAutoCancel(true)
            .setContentIntent(open(getContext(), call.getString("url", "/")))
            .build();
        try {
            getContext().getSystemService(NotificationManager.class).notify(call.getString("tag", "news"), 1, note);
        } catch (SecurityException e) {
            // The permission was taken away a moment ago.
        }
        call.resolve();
    }

    /** Goes on following with the screen off: { title, text, stop }. */
    @PluginMethod
    public void watch(PluginCall call) {
        channels(getContext(), "Important", "Other news", "Following a tournament");
        try {
            WatchService.start(getContext(), call.getString("title", ""), call.getString("text", ""), call.getString("stop", "Stop"));
            call.resolve();
        } catch (RuntimeException e) {
            call.reject(String.valueOf(e.getMessage()));   // Android only allows it while the app is on the screen
        }
    }

    /** Which leagues to look after while the app is closed: see LeagueJob. { config } */
    @PluginMethod
    public void leagues(PluginCall call) {
        LeagueJob.set(getContext(), call.getString("config", "{}"));
        call.resolve();
    }

    @PluginMethod
    public void rest(PluginCall call) {
        WatchService.stop(getContext());
        call.resolve();
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        opened(intent);
    }

    /** The text of a file that was opened with the app, or sent to it. The page asks before it does anything with it. */
    @SuppressWarnings("deprecation")
    private String fileIn(Intent intent) {
        if (intent == null) return null;
        Uri place = Intent.ACTION_SEND.equals(intent.getAction()) ? (Uri) intent.getParcelableExtra(Intent.EXTRA_STREAM)
            : Intent.ACTION_VIEW.equals(intent.getAction()) ? intent.getData() : null;
        if (place == null || !"content".equals(place.getScheme())) return null;
        intent.setData(null).setAction(Intent.ACTION_MAIN).removeExtra(Intent.EXTRA_STREAM);
        try (InputStream in = getContext().getContentResolver().openInputStream(place)) {
            if (in == null) return "?";
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[65536];
            for (int n; (n = in.read(buffer)) > 0; ) {
                out.write(buffer, 0, n);
                if (out.size() > 6000000) return "?";
            }
            return out.size() == 0 ? "?" : out.toString("UTF-8");
        } catch (IOException | SecurityException e) {
            return "?";   // the page says that it can't be opened
        }
    }

    private void opened(Intent intent) {
        String url = intent == null ? null : intent.getStringExtra("news");
        // "Create my account" on the invitation page. A link can only ask for this one page, whatever else it says.
        Uri link = intent == null ? null : intent.getData();
        if (url == null && link != null && "ouphetournaments".equals(link.getScheme()) && "register".equals(link.getHost())) {
            url = "/register";
            intent.setData(null).setAction(Intent.ACTION_MAIN);
        }
        String file = url == null ? fileIn(intent) : null;
        if (url == null && file == null) return;
        intent.removeExtra("news");
        JSObject data = new JSObject();
        if (file != null) data.put("file", file);
        data.put("url", url);
        notifyListeners("open", data, true);
    }

    @Override
    protected void handleOnDestroy() {
        if (running.get() == this) running.clear();
        WatchService.stop(getContext());
    }
}
