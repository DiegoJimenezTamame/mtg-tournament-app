package com.diegojimeneztamame.ouphetournaments;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Context;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Log;
import java.util.ArrayList;
import java.util.List;

/** The app's icon and Android's start screen in the colors the user chose for the Ouphe. */
final class OupheIcon {

    private static final String STORE = "ouphe_icon";
    private static final String SKIN = "skin";
    private static final String CLASSIC = "classic";

    private OupheIcon() {}

    /** Remembers the skin. The start screen changes now, the icon with apply(). */
    static void want(Activity activity, String skin) {
        activity.getSharedPreferences(STORE, Context.MODE_PRIVATE).edit().putString(SKIN, skin).apply();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return;
        int theme = 0;
        if (!CLASSIC.equals(skin)) theme = activity.getResources().getIdentifier("Splash." + skin, "style", activity.getPackageName());
        activity.getSplashScreen().setSplashScreenTheme(theme == 0 ? R.style.AppTheme_NoActionBarLaunch : theme);
    }

    /** Shows the icon of the remembered skin in the launcher and hides the others. */
    static void apply(Context context) {
        String skin = context.getSharedPreferences(STORE, Context.MODE_PRIVATE).getString(SKIN, null);
        if (skin == null) return;
        try {
            PackageManager packages = context.getPackageManager();
            String name = context.getPackageName();
            String classic = name + ".MainActivity";
            PackageInfo info = packages.getPackageInfo(name, PackageManager.GET_ACTIVITIES | PackageManager.MATCH_DISABLED_COMPONENTS);
            List<String> icons = new ArrayList<>();
            for (ActivityInfo activity : info.activities) if (activity.name.equals(classic) || activity.name.startsWith(name + ".skin.")) icons.add(activity.name);
            String wanted = CLASSIC.equals(skin) ? classic : name + ".skin." + skin;
            if (!icons.contains(wanted)) wanted = classic;
            // The new one first: without any the app would be gone from the launcher.
            show(packages, new ComponentName(name, wanted), true, wanted.equals(classic));
            for (String icon : icons) if (!icon.equals(wanted)) show(packages, new ComponentName(name, icon), false, icon.equals(classic));
        } catch (PackageManager.NameNotFoundException | RuntimeException e) {
            Log.w("OupheIcon", "The icon could not be changed", e);
        }
    }

    private static void show(PackageManager packages, ComponentName icon, boolean on, boolean byDefault) {
        int now = packages.getComponentEnabledSetting(icon);
        boolean shown = now == PackageManager.COMPONENT_ENABLED_STATE_ENABLED || (now == PackageManager.COMPONENT_ENABLED_STATE_DEFAULT && byDefault);
        if (shown == on) return;
        packages.setComponentEnabledSetting(icon, on ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
    }
}
