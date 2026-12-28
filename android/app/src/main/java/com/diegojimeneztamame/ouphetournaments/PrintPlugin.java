package com.diegojimeneztamame.ouphetournaments;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;
import androidx.print.PrintHelper;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Opens Android's print screen with one picture on a page: { name, data } in base64. There one can also save it as a PDF. */
@CapacitorPlugin(name = "Print")
public class PrintPlugin extends Plugin {

    @PluginMethod
    public void picture(PluginCall call) {
        try {
            byte[] bytes = Base64.decode(call.getString("data", ""), Base64.DEFAULT);
            Bitmap bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
            if (bitmap == null) {
                call.reject("no picture");
                return;
            }
            getActivity().runOnUiThread(() -> {
                try {
                    PrintHelper helper = new PrintHelper(getActivity());
                    helper.setScaleMode(PrintHelper.SCALE_MODE_FIT);
                    helper.setOrientation(PrintHelper.ORIENTATION_PORTRAIT);
                    helper.setColorMode(PrintHelper.COLOR_MODE_COLOR);
                    helper.printBitmap(call.getString("name", "Ouphe Tournaments"), bitmap);
                    call.resolve();
                } catch (Exception e) {
                    call.reject(e.getMessage());
                }
            });
        } catch (IllegalArgumentException e) {
            call.reject("no picture");
        }
    }
}
