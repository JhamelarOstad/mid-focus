package io.github.jhamelarostad.midfocus;

import android.app.Activity;
import android.app.AlertDialog;
import android.Manifest;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.webkit.PermissionRequest;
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

    /** Voice notes and calls: only the microphone, and only after Android itself has asked. */
    static PermissionRequest wanting;
    @Override public void onPermissionRequest(PermissionRequest r) {
        if (!java.util.Arrays.equals(r.getResources(), new String[] { PermissionRequest.RESOURCE_AUDIO_CAPTURE }) || !Web.HOME.startsWith(r.getOrigin().toString())) { r.deny(); return; }
        if (App.it.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) { r.grant(r.getResources()); return; }
        if (MainActivity.current == null) { r.deny(); return; }
        if (wanting != null) wanting.deny();
        wanting = r;
        MainActivity.current.requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO }, MainActivity.MIC);
    }
    static void heard(boolean ok) {
        PermissionRequest r = wanting;
        wanting = null;
        if (r != null) { if (ok) r.grant(r.getResources()); else r.deny(); }
    }

    @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
        if (picking != null) picking.onReceiveValue(null);
        picking = cb;
        if (MainActivity.current == null || !MainActivity.current.pickFile(p.getAcceptTypes().length == 1 && "image/*".equals(p.getAcceptTypes()[0]) ? "image/*" : "*/*")) { picking = null; return false; }
        return true;
    }

    static void picked(Uri u) {
        if (picking == null) return;
        picking.onReceiveValue(u == null ? null : new Uri[] { u });
        picking = null;
    }
}
