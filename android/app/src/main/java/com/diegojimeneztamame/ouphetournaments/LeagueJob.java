package com.diegojimeneztamame.ouphetournaments;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import androidx.core.app.NotificationCompat;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.text.DateFormat;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Iterator;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Looks every few hours whether a date of a league has changed, also while the app is closed. The page
 * (src/lib/leagueNews.js) says which leagues, which dates are known, and the words in the user's language:
 * { url, key, off, language, words: { moved, off, back, added }, leagues: [{ code, name, plan: { id: [time, off] } }] }.
 */
public class LeagueJob extends JobService {

    private static final int ID = 4101;
    private static final String STORE = "leagues";

    static void set(Context context, String config) {
        context.getSharedPreferences(STORE, MODE_PRIVATE).edit().putString("config", config).apply();
        JobScheduler jobs = context.getSystemService(JobScheduler.class);
        boolean any;
        try {
            any = new JSONObject(config).getJSONArray("leagues").length() > 0;
        } catch (JSONException e) {
            any = false;
        }
        if (!any) jobs.cancel(ID);
        else if (jobs.getPendingJob(ID) == null) {
            jobs.schedule(new JobInfo.Builder(ID, new ComponentName(context, LeagueJob.class)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPeriodic(3 * 60 * 60 * 1000L).setPersisted(true).build());
        }
    }

    @Override
    public boolean onStartJob(JobParameters job) {
        new Thread(() -> {
            try {
                look();
            } catch (Exception e) {
                // No connection or an odd answer: the next look is in a few hours.
            }
            jobFinished(job, false);
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters job) {
        return false;
    }

    private void look() throws Exception {
        SharedPreferences store = getSharedPreferences(STORE, MODE_PRIVATE);
        String before = store.getString("config", null);
        if (before == null) return;
        JSONObject config = new JSONObject(before);
        JSONArray leagues = config.getJSONArray("leagues");
        for (int i = 0; i < leagues.length(); i++) {
            JSONObject league = leagues.getJSONObject(i);
            JSONObject answer;
            try {
                answer = ask(config, league.getString("code"));
            } catch (Exception e) {
                continue;
            }
            JSONObject state = answer.optJSONObject("state");
            JSONArray dates = state == null ? null : state.optJSONArray("plan");
            if (dates == null) continue;
            JSONObject known = league.getJSONObject("plan");
            JSONObject now = new JSONObject();
            StringBuilder text = new StringBuilder();
            int lines = 0;
            for (int k = 0; k < dates.length(); k++) {
                JSONObject date = dates.getJSONObject(k);
                if (date.optBoolean("gone")) continue;
                String id = date.getString("id");
                long at = date.getLong("at");
                boolean off = date.optBoolean("off");
                now.put(id, new JSONArray().put(at).put(off));
                if (at < System.currentTimeMillis()) continue;
                JSONArray old = known.optJSONArray(id);
                String kind = old == null ? "added" : off && !old.getBoolean(1) ? "off" : !off && old.getBoolean(1) ? "back" : !off && old.getLong(0) != at ? "moved" : null;
                if (kind == null || (old == null && off)) continue;
                String line = config.getJSONObject("words").getString(kind).replace("{0}", when(config, old == null || "back".equals(kind) ? at : old.getLong(0))).replace("{1}", when(config, at));
                if (++lines > 5) continue;
                if (text.length() > 0) text.append('\n');
                text.append(line);
            }
            league.put("plan", now);
            if (text.length() > 0) tell(league.getString("name"), text.toString(), league.getString("code"));
        }
        // The page may have written something newer meanwhile.
        if (before.equals(store.getString("config", null))) store.edit().putString("config", config.toString()).apply();
    }

    private String when(JSONObject config, long at) {
        Locale locale = Locale.forLanguageTag(config.optString("language", "en"));
        return new SimpleDateFormat("EEE", locale).format(new Date(at)) + ", " + DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT, locale).format(new Date(at));
    }

    private JSONObject ask(JSONObject config, String code) throws Exception {
        HttpURLConnection line = (HttpURLConnection) new URL(config.getString("url") + "/rest/v1/rpc/tour_get").openConnection();
        try {
            line.setConnectTimeout(15000);
            line.setReadTimeout(20000);
            line.setRequestMethod("POST");
            line.setDoOutput(true);
            line.setRequestProperty("apikey", config.getString("key"));
            line.setRequestProperty("content-type", "application/json");
            line.getOutputStream().write(new JSONObject().put("p_code", code).toString().getBytes(StandardCharsets.UTF_8));
            try (InputStream in = line.getInputStream()) {
                ByteArrayOutputStream all = new ByteArrayOutputStream();
                byte[] part = new byte[16384];
                for (int n = in.read(part); n > 0; n = in.read(part)) all.write(part, 0, n);
                return new JSONObject(all.toString("UTF-8"));
            }
        } finally {
            line.disconnect();
        }
    }

    private void tell(String title, String text, String code) {
        NewsPlugin.channels(this, "Important", "Other news", "Following a tournament");
        Notification note = new NotificationCompat.Builder(this, NewsPlugin.LOUD)
            .setSmallIcon(R.drawable.ic_news)
            .setColor(0xFFE3A93B)
            .setContentTitle(title)
            .setContentText(text)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_EVENT)
            .setAutoCancel(true)
            .setContentIntent(NewsPlugin.open(this, "/l/" + code))
            .build();
        try {
            getSystemService(NotificationManager.class).notify("league-" + code, 1, note);
        } catch (SecurityException e) {
            // Notifications aren't allowed any more.
        }
    }
}
