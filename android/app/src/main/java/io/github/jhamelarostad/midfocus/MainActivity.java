package io.github.jhamelarostad.midfocus;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.widget.FrameLayout;

import org.json.JSONObject;

/** The screen around the page. The TV app extends this. */
public class MainActivity extends Activity {
    static final int PICK = 1, NOTIFY = 2;
    static MainActivity current;
    static boolean visible;

    /* What the page last asked for. Kept here so a new screen starts the same way. */
    static boolean awake, black, dim;
    static final int MIC = 7;
    private String sentInsets = "";

    protected FrameLayout box;

    /** The page's own look, such as "glass", "dark" or "aero-dark", and the colour behind its status bar.
        Both are remembered, so the next start has the right colours before the page is there. */
    private static String look = "";
    private static int page;
    private static void recall() {
        if (!look.isEmpty()) return;
        /* The very first start: the page follows the phone until the person picks something. */
        if (night && !App.prefs().contains("look")) { look = "dark"; page = Color.parseColor("#0D1130"); return; }
        look = App.prefs().getString("look", "glass");
        page = App.prefs().getInt("page", App.it.getColor(R.color.page));
    }
    static int page() { recall(); return page; }
    /** Whether the page is light at the top, so the clock and icons there have to be dark. */
    private static boolean light() { return Color.luminance(page()) > .35f; }
    private static int style() {
        recall();
        return switch (look) {
            case "glass" -> R.style.App;
            case "dark" -> R.style.App_Dark;
            case "aero" -> R.style.App_Aero;
            case "aero-dark" -> R.style.App_Dark_Aero;
            case "luna" -> R.style.App_Dark_Luna;
            case "classic" -> R.style.App_Dark_Classic;
            case "skeuo" -> R.style.App_Dark_Skeuo;
            case "brick" -> R.style.App_Brick;
            case "material-dark" -> R.style.App_Dark_Material;
            default -> light() ? R.style.App_White : R.style.App_Dark_Black;
        };
    }
    static void newLook(String name, String colour) {
        recall();
        int c;
        try { c = Color.parseColor(colour); } catch (IllegalArgumentException e) { return; }
        if (name.equals(look) && c == page) return;
        look = name;
        page = c;
        App.prefs().edit().putString("look", name).putInt("page", c).apply();
        Web.get().setBackgroundColor(c);
        if (current != null) { current.dress(); current.look(); }
    }
    /** Whether the phone is in its dark theme. Taken from the screen, because the app's own settings can lag behind a change. */
    static volatile boolean night;
    private static void nightIs(android.content.res.Configuration c) { night = (c.uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK) == android.content.res.Configuration.UI_MODE_NIGHT_YES; }

    /** The theme colours Android's own dialogs and lists, and from Android 12 on the start screen too. */
    private void dress() {
        setTheme(style());
        getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(page()));
        if (Build.VERSION.SDK_INT >= 31) getSplashScreen().setSplashScreenTheme(style());
    }

    @Override public void onConfigurationChanged(android.content.res.Configuration c) {
        super.onConfigurationChanged(c);
        nightIs(c);
        Web.js("Look.apply()"); /* the phone may have switched to its dark theme */
    }

    @Override protected void onCreate(Bundle b) {
        nightIs(getResources().getConfiguration());
        setTheme(style());
        super.onCreate(b);
        current = this;
        Window w = getWindow();
        if (Build.VERSION.SDK_INT >= 30) {
            w.setDecorFitsSystemWindows(false);
            w.getAttributes().layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
        }
        box = new FrameLayout(this);
        setContentView(box);
        if (Build.VERSION.SDK_INT >= 30) box.setOnApplyWindowInsetsListener((v, in) -> { insets(in); return WindowInsets.CONSUMED; });
        Web.attach(this, box);
        dress();
        look();
        if (b == null) { signedIn(getIntent()); asked(getIntent()); }
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); signedIn(i); asked(i); }

    /** A tap on a widget. */
    private static void asked(Intent i) {
        String card = i == null ? null : i.getStringExtra("card"), id = card == null ? null : i.getStringExtra("id");
        String room = i == null ? null : i.getStringExtra("room");
        if (room != null) { i.removeExtra("room"); Web.js("Rooms.opened(" + JSONObject.quote(room) + ")"); }
        if (card != null) Web.js("Native.open(" + JSONObject.quote(card) + "," + JSONObject.quote(id == null ? "" : id) + "," + i.getBooleanExtra("add", false) + ")");
    }

    /** The browser comes back from Google with midfocus://signin?code=...&state=... The page checks both. */
    private static void signedIn(Intent i) {
        Uri u = i == null ? null : i.getData();
        if (u == null || !"midfocus".equals(u.getScheme()) || !"signin".equals(u.getHost())) return;
        String code = u.getQueryParameter("code"), state = u.getQueryParameter("state");
        Web.js("window.AppSignIn&&!AppSignIn.returned(" + JSONObject.quote(code == null ? "" : code) + "," + JSONObject.quote(state == null ? "" : state) + ")&&toast('That sign-in is too old. Try again.')");
    }

    /** The page draws behind the bars and keeps its own distance; the keyboard and side cutouts shrink it.
        The distance stays the same while the bars are hidden, so nothing jumps when the black screen comes and goes. */
    private void insets(WindowInsets in) {
        if (Build.VERSION.SDK_INT < 30) return;
        Insets bars = Insets.max(in.getInsetsIgnoringVisibility(WindowInsets.Type.systemBars()), in.getInsets(WindowInsets.Type.displayCutout())), ime = in.getInsets(WindowInsets.Type.ime());
        boolean typing = ime.bottom > bars.bottom;
        box.setPadding(black ? 0 : bars.left, 0, black ? 0 : bars.right, typing ? ime.bottom : 0);
        float d = getResources().getDisplayMetrics().density;
        /* Some systems say there is no status bar right after the black screen gave it back. The phone's own measure for it never changes, so the page never slides under it. */
        int top = Math.max(bars.top, isInMultiWindowMode() || BuildConfig.FLAVOR.equals("tv") ? 0 : statusBar());
        String s = Math.round(top / d) + "," + (typing ? 0 : Math.round(bars.bottom / d));
        /* Android calls this for every step of a bar or keyboard animation. Each message makes the page lay itself out again, so only send news. */
        if (!s.equals(sentInsets)) { sentInsets = s; Web.js("Native.insets(" + s + ")"); }
    }

    @SuppressLint({"InternalInsetResource", "DiscouragedApi"})
    static int statusBar() { android.content.res.Resources r = App.it.getResources(); int id = r.getIdentifier("status_bar_height", "dimen", "android"); return id == 0 ? 0 : r.getDimensionPixelSize(id); }

    /** Applies black mode, screen-on and dimming to the window. The bars hide only for the black screen. */
    void look() {
        Window w = getWindow();
        box.setBackgroundColor(black ? Color.BLACK : page());
        WindowManager.LayoutParams p = w.getAttributes();
        float light = black && dim ? .04f : WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE, rate = black ? 0 : fastest();
        int keep = awake ? WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON : 0;
        if (p.screenBrightness != light || p.preferredRefreshRate != rate || (p.flags & WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) != keep) {
            p.screenBrightness = light;
            p.preferredRefreshRate = rate;
            p.flags = p.flags & ~WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | keep;
            w.setAttributes(p);
        }
        if (Build.VERSION.SDK_INT < 30) {
            box.setSystemUiVisibility(black ? View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION : 0);
            return;
        }
        WindowInsetsController c = w.getInsetsController();
        if (c == null) return;
        int dark = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
        c.setSystemBarsAppearance(black || !light() ? 0 : dark, dark);
        c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        if (black) c.hide(WindowInsets.Type.systemBars()); else { c.show(WindowInsets.Type.systemBars()); box.requestApplyInsets(); }
    }

    /** Many phones leave web pages at 60 Hz. Ask for the screen's best rate; the black screen goes back to the normal one to save power. */
    @SuppressWarnings("deprecation")
    private float fastest() {
        if (BuildConfig.FLAVOR.equals("tv")) return 0; /* many TVs go blank for a second or two when the rate changes */
        float best = 0;
        for (float r : getWindowManager().getDefaultDisplay().getSupportedRefreshRates()) best = Math.max(best, r);
        return best;
    }

    @Override protected void onStart() {
        super.onStart();
        Discord.sync();
        current = this;
        visible = true;
        TimerService.clearAlert();
        AlarmService.show(); /* an alarm is ringing: that comes first */
        Web.js("Native.shown()");
        TimerService.refresh();
    }

    @Override protected void onStop() {
        visible = false;
        TimerService.refresh();
        super.onStop();
    }

    @Override protected void onDestroy() {
        Web.detach(box);
        if (current == this) current = null;
        super.onDestroy();
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        Web.get().evaluateJavascript("Native.back()", r -> { if (!"true".equals(r)) moveTaskToBack(true); });
    }

    boolean pickFile(String type) {
        try { startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type), PICK); return true; }
        catch (ActivityNotFoundException e) { return false; }
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == PICK) Chrome.picked(result == RESULT_OK && data != null ? data.getData() : null);
    }

    @Override public void onRequestPermissionsResult(int code, String[] names, int[] got) {
        super.onRequestPermissionsResult(code, names, got);
        if (code == MIC) Chrome.heard(got.length > 0 && got[0] == PackageManager.PERMISSION_GRANTED);
        if (code != NOTIFY) return;
        boolean ok = got.length > 0 && got[0] == PackageManager.PERMISSION_GRANTED;
        /* Refused for good: Android shows no question any more, so open the settings page instead. */
        if (!ok && Build.VERSION.SDK_INT >= 33 && !shouldShowRequestPermissionRationale(names.length > 0 ? names[0] : "") && App.prefs().getBoolean("askedNotify", false)) Setup.notificationSettings(this);
        App.prefs().edit().putBoolean("askedNotify", true).apply();
        Web.js("Native.shown()");
        TimerService.refresh();
    }
}
