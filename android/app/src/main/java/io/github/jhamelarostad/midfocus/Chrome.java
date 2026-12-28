package io.github.jhamelarostad.midfocus;

import android.app.Activity;
import android.app.AlertDialog;
import android.net.Uri;
import android.webkit.JsResult;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;

/** Dialogs and the file picker. */
class Chrome extends WebChromeClient {
    static ValueCallback<Uri[]> picking;

    @Override public boolean onJsConfirm(WebView v, String url, String text, JsResult r) { return ask(text, r, true); }
    @Override public boolean onJsAlert(WebView v, String url, String text, JsResult r) { return ask(text, r, false); }

    private boolean ask(String text, JsResult r, boolean cancel) {
        Activity a = MainActivity.current;
        if (a == null) { r.cancel(); return true; }
        AlertDialog.Builder b = new AlertDialog.Builder(a).setMessage(text).setPositiveButton(android.R.string.ok, (d, w) -> r.confirm()).setOnCancelListener(d -> r.cancel());
        if (cancel) b.setNegativeButton(android.R.string.cancel, (d, w) -> r.cancel());
        b.show();
        return true;
    }

    @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
        if (picking != null) picking.onReceiveValue(null);
        picking = cb;
        if (MainActivity.current == null || !MainActivity.current.pickFile()) { picking = null; return false; }
        return true;
    }

    static void picked(Uri u) {
        if (picking == null) return;
        picking.onReceiveValue(u == null ? null : new Uri[] { u });
        picking = null;
    }
}
