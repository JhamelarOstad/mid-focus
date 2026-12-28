package io.github.jhamelarostad.midfocus;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.KeyEvent;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

/** The TV screen: the same page, always 960 wide, with the remote's play button. The remote itself is handled in tv.js. */
public class TvActivity extends MainActivity {
    /** The oldest Android System WebView that draws the page properly. TVs get newer ones from the Play Store. */
    private static final int OLDEST = 105;
    private LinearLayout old;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        WebSettings s = Web.get().getSettings();
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
    }

    @Override protected void onStart() {
        super.onStart();
        if (old != null) { box.removeView(old); old = null; }
        PackageInfo p = WebView.getCurrentWebViewPackage();
        int v = 999;
        try { if (p != null) v = Integer.parseInt(p.versionName.split("\\.")[0]); } catch (NumberFormatException e) { /* an unusual build: let it try */ }
        if (v < OLDEST) tooOld(p.packageName);
    }

    private void tooOld(String pkg) {
        float d = getResources().getDisplayMetrics().density;
        old = new LinearLayout(this);
        old.setOrientation(LinearLayout.VERTICAL);
        old.setGravity(Gravity.CENTER);
        old.setPadding((int) (120 * d), 0, (int) (120 * d), 0);
        old.setBackgroundColor(getColor(R.color.page));
        TextView t = new TextView(this);
        t.setText(R.string.old_webview);
        t.setTextColor(Color.BLACK);
        t.setTextSize(20);
        t.setGravity(Gravity.CENTER);
        old.addView(t);
        Button b = new Button(this);
        b.setText(R.string.old_webview_button);
        b.setOnClickListener(x -> {
            try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + pkg))); }
            catch (ActivityNotFoundException e) { t.setText(R.string.old_webview_no_store); }
        });
        LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
        l.topMargin = (int) (24 * d);
        old.addView(b, l);
        box.addView(old, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        b.requestFocus();
    }

    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        switch (e.getKeyCode()) {
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE, KeyEvent.KEYCODE_MEDIA_PLAY, KeyEvent.KEYCODE_MEDIA_PAUSE -> {
                if (e.getAction() == KeyEvent.ACTION_DOWN && e.getRepeatCount() == 0) Web.js("tvPlay()");
                return true;
            }
            default -> { return super.dispatchKeyEvent(e); }
        }
    }
}
