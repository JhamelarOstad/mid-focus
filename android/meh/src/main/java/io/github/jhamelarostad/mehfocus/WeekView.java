package io.github.jhamelarostad.mehfocus;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.view.MotionEvent;
import android.view.View;

/** Seven flat bars. Tapping one picks that day, if somebody listens. */
final class WeekView extends View {
    private static final String[] LETTER = { "S", "M", "T", "W", "T", "F", "S" };
    interface Pick { void day(int i); }
    private final Paint p = new Paint(), text = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final float dp;
    private long[] v = new long[7];
    private int first, today = -1, chosen = -1;
    Pick pick;

    WeekView(Context c) {
        super(c); dp = getResources().getDisplayMetrics().density;
        text.setTextSize(12 * getResources().getDisplayMetrics().scaledDensity); text.setTextAlign(Paint.Align.CENTER);
    }
    void set(long[] values, int firstDay, int todayIndex, int chosenIndex) { v = values; first = firstDay; today = todayIndex; chosen = chosenIndex; invalidate(); }

    @Override protected void onMeasure(int w, int h) { setMeasuredDimension(MeasureSpec.getSize(w), Math.round(100 * dp)); }
    @Override protected void onDraw(Canvas c) {
        float slot = getWidth() / 7f, foot = getHeight() - 20 * dp, top = 4 * dp; long max = 30 * Core.MIN;
        for (long x : v) max = Math.max(max, x);
        p.setColor(0xFF444444); c.drawRect(0, foot, getWidth(), foot + dp, p);
        for (int i = 0; i < 7; i++) {
            boolean on = chosen < 0 ? i == today : i == chosen;
            p.setColor(on ? 0xFF33B5E5 : 0xFF1F6F8D);
            if (v[i] > 0) c.drawRect(slot * i + slot * .2f, Math.min(foot - 2 * dp, foot - (foot - top) * v[i] / max), slot * (i + 1) - slot * .2f, foot, p);
            text.setColor(on ? 0xFF33B5E5 : 0xFFAAAAAA); c.drawText(LETTER[(first + i) % 7], slot * (i + .5f), getHeight() - 4 * dp, text);
        }
    }
    @SuppressWarnings("ClickableViewAccessibility")
    @Override public boolean onTouchEvent(MotionEvent e) {
        if (pick == null) return super.onTouchEvent(e);
        if (e.getAction() == MotionEvent.ACTION_UP) { playSoundEffect(android.view.SoundEffectConstants.CLICK); pick.day(Math.max(0, Math.min(6, (int) (e.getX() * 7 / getWidth())))); }
        return true;
    }
}
