package com.diegojimeneztamame.ouphetournaments;

import android.app.Activity;
import android.content.ClipData;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.media.AudioManager;
import android.media.ToneGenerator;
import android.net.Uri;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.Build;
import android.graphics.Color;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import androidx.activity.result.ActivityResult;
import androidx.core.content.FileProvider;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.tasks.Tasks;
import com.google.mlkit.vision.barcode.common.Barcode;
import com.google.mlkit.vision.codescanner.GmsBarcodeScannerOptions;
import com.google.mlkit.vision.codescanner.GmsBarcodeScanning;
import com.google.mlkit.common.model.RemoteModelManager;
import com.google.mlkit.nl.translate.TranslateLanguage;
import com.google.mlkit.nl.translate.TranslateRemoteModel;
import com.google.mlkit.nl.translate.Translation;
import com.google.mlkit.nl.translate.Translator;
import com.google.mlkit.nl.translate.TranslatorOptions;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.util.Arrays;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Phone features the web page can't reach. From Ouphe Collector. */
@CapacitorPlugin(name = "Device")
public class DevicePlugin extends Plugin {

    private static final String KEY_NAME = "ouphe-tournaments";

    private ToneGenerator tone;

    /**
     * {language, texts}: translates from English on the phone itself, after downloading
     * the language once. Resolves {texts} in the same order.
     */
    @PluginMethod
    public void translate(PluginCall call) {
        String language = TranslateLanguage.fromLanguageTag(call.getString("language", ""));
        JSArray given = call.getArray("texts");
        if (language == null || given == null) {
            call.reject("Not a language Android can translate to", "LANGUAGE");
            return;
        }
        Translator translator = Translation.getClient(
            new TranslatorOptions.Builder().setSourceLanguage(TranslateLanguage.ENGLISH).setTargetLanguage(language).build()
        );
        new Thread(() -> {
            try {
                Tasks.await(translator.downloadModelIfNeeded());
                JSArray done = new JSArray();
                for (int i = 0; i < given.length(); i++) done.put(Tasks.await(translator.translate(given.getString(i))));
                JSObject o = new JSObject();
                o.put("texts", done);
                call.resolve(o);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                call.reject("Interrupted");
            } catch (Exception e) {
                call.reject("The language could not be downloaded", "TRANSLATE", e);
            } finally {
                translator.close();
            }
        }).start();
    }

    /** {language}: frees the space of a downloaded language. */
    @PluginMethod
    public void removeTranslator(PluginCall call) {
        String language = TranslateLanguage.fromLanguageTag(call.getString("language", ""));
        if (language == null) {
            call.resolve();
            return;
        }
        RemoteModelManager.getInstance()
            .deleteDownloadedModel(new TranslateRemoteModel.Builder(language).build())
            .addOnCompleteListener(task -> call.resolve());
    }

    /** {on}: keeps the screen on and hides the system bars, for the life counter lying on a table. */
    @PluginMethod
    public void setTable(PluginCall call) {
        boolean on = call.getBoolean("on", false);
        getActivity().runOnUiThread(() -> {
            Window window = getActivity().getWindow();
            WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(window, window.getDecorView());
            if (on) {
                window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                bars.hide(WindowInsetsCompat.Type.systemBars());
            } else {
                window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                bars.show(WindowInsetsCompat.Type.systemBars());
            }
            call.resolve();
        });
    }

    /** {color: "#rrggbb"}: the skin's background, shown around the live camera and behind the page. */
    @PluginMethod
    public void setBackground(PluginCall call) {
        int color;
        try {
            color = Color.parseColor(call.getString("color", ""));
        } catch (IllegalArgumentException e) {
            call.reject("Not a color");
            return;
        }
        getActivity().runOnUiThread(() -> {
            ((View) getBridge().getWebView().getParent()).setBackgroundColor(color);
            getActivity().getWindow().getDecorView().setBackgroundColor(color);
            call.resolve();
        });
    }

    /** {skin}: a name from src/lib/oupheSkins.js, for the app's icon and start screen. */
    @PluginMethod
    public void setOuphe(PluginCall call) {
        String skin = call.getString("skin", "classic").replace('-', '_');
        getActivity().runOnUiThread(() -> {
            OupheIcon.want(getActivity(), skin);
            call.resolve();
        });
    }

    /** Asks where to save {name, type, text} and writes it there. */
    @PluginMethod
    public void saveFile(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(call.getString("type", "text/plain"));
        intent.putExtra(Intent.EXTRA_TITLE, call.getString("name", "ouphe.txt"));
        startActivityForResult(call, intent, "placeChosen");
    }

    @ActivityCallback
    private void placeChosen(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri place = result.getData() == null ? null : result.getData().getData();
        JSObject o = new JSObject();
        if (result.getResultCode() != Activity.RESULT_OK || place == null) {
            o.put("saved", false);
            call.resolve(o);
            return;
        }
        try (OutputStream out = getContext().getContentResolver().openOutputStream(place, "wt")) {
            if (out == null) throw new IOException("No file");
            if (call.getBoolean("stashed", false)) {
                try (InputStream in = new FileInputStream(stash())) {
                    byte[] buffer = new byte[65536];
                    for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
                }
                stash().delete();
            } else {
                out.write(call.getString("text", "").getBytes(StandardCharsets.UTF_8));
            }
        } catch (IOException e) {
            call.reject("The file could not be saved", "FILE", e);
            return;
        }
        o.put("saved", true);
        call.resolve(o);
    }

    private File stash() {
        return new File(getContext().getCacheDir(), "export.bin");
    }

    /** Collects a big file piece by piece before saveFile({stashed: true}): {data: base64, first}. */
    @PluginMethod
    public void stash(PluginCall call) {
        try (OutputStream out = new FileOutputStream(stash(), !call.getBoolean("first", false))) {
            out.write(Base64.decode(call.getString("data", ""), Base64.DEFAULT));
        } catch (IOException | IllegalArgumentException e) {
            call.reject("The file could not be saved", "FILE", e);
            return;
        }
        call.resolve();
    }

    /** Opens the share menu with {title, text}, or with the stashed file as {name, type} and the text beside it. */
    @PluginMethod
    public void share(PluginCall call) {
        String title = call.getString("title", "");
        Intent intent = new Intent(Intent.ACTION_SEND);
        intent.putExtra(Intent.EXTRA_SUBJECT, title);
        if (call.getBoolean("stashed", false)) {
            File folder = new File(getContext().getCacheDir(), "shared");
            File file = new File(folder, new File(call.getString("name", "ouphe.jpg")).getName());
            File[] old = folder.listFiles();
            if (old != null) for (File f : old) f.delete();
            if ((!folder.isDirectory() && !folder.mkdirs()) || !stash().renameTo(file)) {
                call.reject("The file could not be saved", "FILE");
                return;
            }
            Uri place = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
            intent.setType(call.getString("type", "image/jpeg"));
            intent.putExtra(Intent.EXTRA_STREAM, place);
            if (!call.getString("text", "").isEmpty()) intent.putExtra(Intent.EXTRA_TEXT, call.getString("text"));
            intent.setClipData(ClipData.newRawUri(title, place));
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        } else {
            intent.setType("text/plain");
            intent.putExtra(Intent.EXTRA_TEXT, call.getString("text", ""));
        }
        Intent menu = Intent.createChooser(intent, title);
        menu.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        // Sharing a list with this same app would only import it again.
        if (Build.VERSION.SDK_INT >= 24) {
            menu.putExtra(Intent.EXTRA_EXCLUDE_COMPONENTS, new ComponentName[] { getActivity().getComponentName() });
        }
        getActivity().startActivity(menu);
        call.resolve();
    }

    /** Reads one QR code with the scanner of Google Play services, which needs no camera permission: {text}. */
    @PluginMethod
    public void readCode(PluginCall call) {
        GmsBarcodeScannerOptions options = new GmsBarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_QR_CODE).enableAutoZoom().build();
        GmsBarcodeScanning.getClient(getActivity(), options)
            .startScan()
            .addOnSuccessListener(code -> {
                JSObject o = new JSObject();
                o.put("text", code.getRawValue() == null ? "" : code.getRawValue());
                call.resolve(o);
            })
            .addOnCanceledListener(() -> {
                JSObject o = new JSObject();
                o.put("text", "");
                call.resolve(o);
            })
            .addOnFailureListener(e -> call.reject("The scanner is not ready yet", "SCANNER", e));
    }

    /** Short beep and buzz after a scan: {sound, vibrate}. */
    @PluginMethod
    public void feedback(PluginCall call) {
        if (call.getBoolean("vibrate", true)) {
            Vibrator vibrator = (Vibrator) getContext().getSystemService(Context.VIBRATOR_SERVICE);
            if (vibrator != null && vibrator.hasVibrator()) {
                if (Build.VERSION.SDK_INT >= 26) vibrator.vibrate(VibrationEffect.createOneShot(45, VibrationEffect.DEFAULT_AMPLITUDE));
                else vibrator.vibrate(45);
            }
        }
        if (call.getBoolean("sound", true)) {
            try {
                if (tone == null) tone = new ToneGenerator(AudioManager.STREAM_MUSIC, 70);
                tone.startTone(ToneGenerator.TONE_PROP_BEEP, 90);
            } catch (RuntimeException e) {
                tone = null;   // the audio system is busy; a missing beep is fine
            }
        }
        call.resolve();
    }

    private static SecretKey secretKey() throws GeneralSecurityException, IOException {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (store.containsAlias(KEY_NAME)) return (SecretKey) store.getKey(KEY_NAME, null);
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(
            new KeyGenParameterSpec.Builder(KEY_NAME, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build()
        );
        return generator.generateKey();
    }

    private android.content.SharedPreferences secrets() {
        return getContext().getSharedPreferences("secrets", Context.MODE_PRIVATE);
    }

    @PluginMethod
    public void secretSet(PluginCall call) {
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, secretKey());
            byte[] iv = cipher.getIV();
            byte[] body = cipher.doFinal(call.getString("value", "").getBytes(StandardCharsets.UTF_8));
            byte[] all = Arrays.copyOf(iv, iv.length + body.length);
            System.arraycopy(body, 0, all, iv.length, body.length);
            secrets().edit().putString(call.getString("key", ""), Base64.encodeToString(all, Base64.NO_WRAP)).apply();
            call.resolve();
        } catch (GeneralSecurityException | IOException e) {
            call.reject("The login could not be stored securely", "KEYSTORE", e);
        }
    }

    @PluginMethod
    public void secretGet(PluginCall call) {
        JSObject o = new JSObject();
        String key = call.getString("key", "");
        String stored = secrets().getString(key, null);
        // The key store can be busy for a moment, so one failure doesn't mean the login is lost.
        for (int attempt = 0; stored != null && attempt < 3; attempt++) {
            try {
                byte[] all = Base64.decode(stored, Base64.NO_WRAP);
                Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(Cipher.DECRYPT_MODE, secretKey(), new GCMParameterSpec(128, all, 0, 12));
                o.put("value", new String(cipher.doFinal(all, 12, all.length - 12), StandardCharsets.UTF_8));
                break;
            } catch (GeneralSecurityException | IOException | IllegalArgumentException e) {
                android.os.SystemClock.sleep(150);
            }
        }
        call.resolve(o);
    }

    @PluginMethod
    public void secretRemove(PluginCall call) {
        secrets().edit().remove(call.getString("key", "")).apply();
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        if (tone != null) tone.release();
        tone = null;
    }
}
