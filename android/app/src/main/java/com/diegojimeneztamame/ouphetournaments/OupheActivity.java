package com.diegojimeneztamame.ouphetournaments;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

/**
 * The app's only screen. The launcher opens it through the aliases in the manifest: one for each
 * icon.
 */
public class OupheActivity extends BridgeActivity {

    /** The user is in another app that was opened from here, like the camera, and will be back. */
    private boolean visiting;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(DevicePlugin.class);
        registerPlugin(NewsPlugin.class);
        registerPlugin(PrintPlugin.class);
        super.onCreate(savedInstanceState);
    }

    @Override
    public void startActivityForResult(Intent intent, int code, Bundle options) {
        visiting = true;
        super.startActivityForResult(intent, code, options);
    }

    @Override
    public void onResume() {
        super.onResume();
        visiting = false;
    }

    @Override
    public void onStop() {
        super.onStop();
        // Android may close the app when its icon changes, so that waits until the user has left.
        if (!visiting && !isChangingConfigurations()) OupheIcon.apply(getApplicationContext());
    }
}
