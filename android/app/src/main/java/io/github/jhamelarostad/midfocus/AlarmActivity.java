package io.github.jhamelarostad.midfocus;

import android.app.Activity;
import android.content.res.ColorStateList;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextClock;
import android.widget.TextView;

/** The screen of a ringing alarm, also over the lock screen. It shows only the time and the alarm's name. */
public class AlarmActivity extends Activity {
    static AlarmActivity current;

    @SuppressWarnings("deprecation")
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true); }
        else getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (!AlarmService.ringing()) { finish(); return; }
        current = this;
        build();
    }

    @Override protected void onNewIntent(android.content.Intent i) { super.onNewIntent(i); if (AlarmService.ringing()) build(); }

    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }

    private void build() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setPadding(dp(28), dp(48), dp(28), dp(48));
        TextClock time = new TextClock(this);
        time.setTextSize(76);
        time.setTextColor(Color.WHITE);
        time.setGravity(Gravity.CENTER);
        TextView name = new TextView(this);
        name.setText(AlarmService.names());
        name.setTextSize(22);
        name.setTextColor(0xFFC9AEFF);
        name.setGravity(Gravity.CENTER);
        name.setMaxLines(4);
        name.setPadding(0, dp(8), 0, dp(56));
        box.addView(time);
        box.addView(name);
        box.addView(button("Stop", 0xFF7C3AED, v -> AlarmService.stop()));
        box.addView(button("Snooze 5 min", 0xFF262B4D, v -> AlarmService.snooze()));
        setContentView(box);
    }

    private View button(String text, int colour, View.OnClickListener go) {
        Button v = new Button(this);
        v.setText(text);
        v.setAllCaps(false);
        v.setTextSize(19);
        v.setTextColor(Color.WHITE);
        GradientDrawable pill = new GradientDrawable();
        pill.setColor(colour);
        pill.setCornerRadius(dp(36));
        v.setBackground(new RippleDrawable(ColorStateList.valueOf(0x40FFFFFF), pill, null));
        v.setStateListAnimator(null);
        v.setOnClickListener(go);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(dp(260), dp(72));
        p.topMargin = dp(10);
        v.setLayoutParams(p);
        return v;
    }

    /* Back only leaves the screen. The alarm goes on ringing until it is stopped. */

    @Override protected void onDestroy() { if (current == this) current = null; super.onDestroy(); }
}
