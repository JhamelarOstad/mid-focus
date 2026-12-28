package io.github.jhamelarostad.midfocus;

import android.os.Bundle;
import android.view.KeyEvent;
import android.webkit.WebSettings;

/** The TV screen: the same page, always 960 wide, with the remote's play button. The remote itself is handled in tv.js. */
public class TvActivity extends MainActivity {
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        WebSettings s = Web.get().getSettings();
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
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
