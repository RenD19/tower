package id.jejak.lentera;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebView;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;

/** Satu layar berisi game, ditambah jembatan kecil untuk simpanan, papan klip, dan layar tetap menyala. */
public class MainActivity extends Activity {
    private WebView web;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.setBackgroundColor(0xff2b2350);
        web.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "Android");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    @Override protected void onPause() { web.evaluateJavascript("window.saveNow && saveNow()", null); super.onPause(); web.onPause(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }

    @Override public void onBackPressed() {
        web.evaluateJavascript("window.goBack ? goBack() : false", new ValueCallback<String>() {
            @Override public void onReceiveValue(String handled) { if (!"true".equals(handled)) moveTaskToBack(true); }
        });
    }

    private class Bridge {
        /** Ditulis ke berkas sementara lebih dulu, supaya simpanan lama tidak rusak kalau HP mati di tengah jalan. */
        @JavascriptInterface public synchronized void save(String text) {
            File tmp = new File(getFilesDir(), "save.tmp");
            try {
                FileOutputStream out = new FileOutputStream(tmp);
                try { out.write(text.getBytes("UTF-8")); out.getFD().sync(); } finally { out.close(); }
                tmp.renameTo(new File(getFilesDir(), "save.json"));
            } catch (Exception e) { tmp.delete(); }
        }

        @JavascriptInterface public synchronized String load() {
            try {
                FileInputStream in = new FileInputStream(new File(getFilesDir(), "save.json"));
                try {
                    ByteArrayOutputStream all = new ByteArrayOutputStream(); byte[] part = new byte[8192]; int n;
                    while ((n = in.read(part)) > 0) all.write(part, 0, n);
                    return all.toString("UTF-8");
                } finally { in.close(); }
            } catch (Exception e) { return ""; }
        }

        @JavascriptInterface public void copy(String text) {
            final String t = text;
            runOnUiThread(new Runnable() { @Override public void run() { ((ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("Jejak Lentera", t)); } });
        }

        @JavascriptInterface public void awake(final boolean on) {
            runOnUiThread(new Runnable() { @Override public void run() { if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); } });
        }
    }
}
