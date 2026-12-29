package io.github.jhamelarostad.mehfocus;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.view.View;

/** A QR code for a link of up to 106 characters: always version 5 (37 squares a side), error level L, byte mode. That is all the sign-in needs. */
final class QrView extends View {
    private static final int N = 37, DATA = 108, EC = 26;
    private final boolean[][] on;
    private final Paint p = new Paint();

    QrView(Context c, String link) { super(c); on = make(link); setContentDescription("QR code for signing in"); }

    static boolean[][] make(String link) {
        byte[] s = link.getBytes(Engine.UTF8); if (s.length > DATA - 2) throw new IllegalArgumentException("too long");
        int[] w = new int[DATA + EC]; int n = 0; /* 4 bits "bytes", 8 bits length, the text, 4 bits end */
        w[n++] = 0x40 | s.length >> 4; int carry = s.length & 15; for (byte b : s) { w[n++] = carry << 4 | (b & 255) >> 4; carry = b & 15; } w[n++] = carry << 4;
        for (boolean a = true; n < DATA; a = !a) w[n++] = a ? 0xEC : 0x11;
        /* Reed-Solomon */
        int[] g = new int[EC]; g[EC - 1] = 1; int root = 1;
        for (int i = 0; i < EC; i++) { for (int j = 0; j < EC; j++) { g[j] = mul(g[j], root); if (j + 1 < EC) g[j] ^= g[j + 1]; } root = mul(root, 2); }
        int[] r = new int[EC]; for (int i = 0; i < DATA; i++) { int f = w[i] ^ r[0]; System.arraycopy(r, 1, r, 0, EC - 1); r[EC - 1] = 0; for (int j = 0; j < EC; j++) r[j] ^= mul(g[j], f); }
        System.arraycopy(r, 0, w, DATA, EC);

        boolean[][] m = new boolean[N][N], fixed = new boolean[N][N]; /* [row][column] */
        for (int i = 0; i < N; i++) { m[6][i] = m[i][6] = i % 2 == 0; fixed[6][i] = fixed[i][6] = true; }
        for (int[] q : new int[][] { { 3, 3 }, { 3, N - 4 }, { N - 4, 3 } }) for (int y = -4; y <= 4; y++) for (int x = -4; x <= 4; x++) { int a = q[0] + y, b = q[1] + x, d = Math.max(Math.abs(y), Math.abs(x)); if (a >= 0 && a < N && b >= 0 && b < N) { m[a][b] = d != 2 && d != 4; fixed[a][b] = true; } }
        for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { m[30 + y][30 + x] = Math.max(Math.abs(y), Math.abs(x)) != 1; fixed[30 + y][30 + x] = true; }
        /* format: level L with mask 0 */
        int f = 1 << 3, rem = f; for (int i = 0; i < 10; i++) rem = rem << 1 ^ (rem >> 9) * 0x537; f = (f << 10 | rem) ^ 0x5412;
        for (int i = 0; i < 15; i++) {
            boolean v = (f >> i & 1) == 1; int a = i < 6 ? i : i < 8 ? i + 1 : N - 15 + i, b = i < 8 ? N - 1 - i : i == 8 ? 7 : 14 - i;
            m[a][8] = v; fixed[a][8] = true; m[8][b] = v; fixed[8][b] = true;
        }
        m[N - 8][8] = true; fixed[N - 8][8] = true;
        int bit = 0;
        for (int right = N - 1; right > 0; right -= 2) { if (right == 6) right = 5; for (int k = 0; k < N; k++) for (int j = 0; j < 2; j++) { int x = right - j, y = (right + 1 & 2) == 0 ? N - 1 - k : k; if (fixed[y][x]) continue; boolean v = bit < w.length * 8 && (w[bit >> 3] >> 7 - (bit & 7) & 1) == 1; bit++; m[y][x] = v ^ (x + y) % 2 == 0; } }
        return m;
    }
    private static int mul(int a, int b) { int z = 0; for (int i = 7; i >= 0; i--) { z = z << 1 ^ (z >> 7) * 0x11D; z ^= (b >> i & 1) * a; } return z; }

    @Override protected void onMeasure(int w, int h) { int s = Math.min(MeasureSpec.getSize(w), Math.round(260 * getResources().getDisplayMetrics().density)); setMeasuredDimension(s, s); }
    @Override protected void onDraw(Canvas c) {
        c.drawColor(Color.WHITE); p.setColor(Color.BLACK); int q = getWidth() / (N + 8), o = (getWidth() - q * N) / 2;
        for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) if (on[y][x]) c.drawRect(o + x * q, o + y * q, o + (x + 1) * q, o + (y + 1) * q, p);
    }
}
