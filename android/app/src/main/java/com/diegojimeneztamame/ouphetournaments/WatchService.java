package com.diegojimeneztamame.ouphetournaments;

import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;

/**
 * Keeps the app awake while a tournament is going on, so that its news also arrive in a pocket.
 * It only wakes the page every few seconds; the page does the looking. Android shows a line for it.
 */
public class WatchService extends Service {

    private static final int ID = 7;
    private static final long EVERY = 15000;
    private static final long LONGEST = 12 * 60 * 60 * 1000L;
    private static final String STOP = "stop";

    private final Handler handler = new Handler(Looper.getMainLooper());
    private PowerManager.WakeLock awake;
    private final Runnable beat = new Runnable() {
        @Override
        public void run() {
            if (NewsPlugin.tick()) handler.postDelayed(this, EVERY);
            else stopSelf();
        }
    };

    static void start(Context context, String title, String text, String stop) {
        Intent intent = new Intent(context, WatchService.class).putExtra("title", title).putExtra("text", text).putExtra("stop", stop);
        ContextCompat.startForegroundService(context, intent);
    }

    static void stop(Context context) {
        context.stopService(new Intent(context, WatchService.class));
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || STOP.equals(intent.getAction())) {
            stopSelf();
            return START_NOT_STICKY;
        }
        PendingIntent stop = PendingIntent.getService(this, 0, new Intent(this, WatchService.class).setAction(STOP), PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder line = new NotificationCompat.Builder(this, NewsPlugin.FOLLOWING)
            .setSmallIcon(R.drawable.ic_news)
            .setColor(0xFFE3A93B)
            .setContentTitle(intent.getStringExtra("title"))
            .setContentText(intent.getStringExtra("text"))
            .setOngoing(true)
            .setSilent(true)
            .setContentIntent(NewsPlugin.open(this, "/"))
            .addAction(0, intent.getStringExtra("stop"), stop);
        ServiceCompat.startForeground(this, ID, line.build(), Build.VERSION.SDK_INT >= 34 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE : 0);
        if (awake == null) {
            awake = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "ouphe:tournament");
            awake.acquire(LONGEST);
        }
        handler.removeCallbacks(beat);
        handler.postDelayed(beat, EVERY);
        return START_NOT_STICKY;
    }

    @Override
    public void onDestroy() {
        handler.removeCallbacks(beat);
        if (awake != null && awake.isHeld()) awake.release();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
