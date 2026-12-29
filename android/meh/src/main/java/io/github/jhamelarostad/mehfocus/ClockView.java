package io.github.jhamelarostad.mehfocus;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.view.View;

/** The time in the old Holo clock style: bold minutes, thin seconds. One draw call for each part, and no layout work when it changes. */
final class ClockView extends View {
    private final Paint bold = new Paint(Paint.ANTI_ALIAS_FLAG), thin = new Paint(Paint.ANTI_ALIAS_FLAG);
    private String a = "00", b = ":00";
    private float max, wa, wb;

    ClockView(Context c, int strong, int light, int maxDp) {
        super(c);
        max = maxDp * getResources().getDisplayMetrics().density;
        bold.setTypeface(Typeface.create("sans-serif", Typeface.BOLD)); thin.setTypeface(Typeface.create("sans-serif-thin", Typeface.NORMAL));
        bold.setColor(strong); thin.setColor(light);
    }

    void set(String t) {
        int i = t.indexOf(':'); String x = t.substring(0, i), y = t.substring(i);
        if (x.equals(a) && y.equals(b)) return;
        boolean size = x.length() != a.length() || y.length() != b.length();
        a = x; b = y; if (size) fit(getWidth()); invalidate();
    }
    private void fit(int w) {
        String za = a.replaceAll("\\d", "0"), zb = b.replaceAll("\\d", "0");
        bold.setTextSize(100); thin.setTextSize(100);
        float s = Math.min(max, 94f * w / (bold.measureText(za) + thin.measureText(zb)));
        bold.setTextSize(s); thin.setTextSize(s); wa = bold.measureText(za); wb = thin.measureText(zb);
    }
    @Override protected void onMeasure(int w, int h) {
        int width = MeasureSpec.getSize(w);
        /* the height for mm:ss, so the page doesn't jump when hours appear */
        setMeasuredDimension(width, Math.round(Math.min(max, width / 2.7f) * .95f));
    }
    @Override protected void onSizeChanged(int w, int h, int ow, int oh) { fit(w); }
    @Override protected void onDraw(Canvas c) {
        float x = (getWidth() - wa - wb) / 2, y = getHeight() / 2f + bold.getTextSize() * .356f;
        c.drawText(a, x, y, bold); c.drawText(b, x + wa, y, thin);
    }
}
