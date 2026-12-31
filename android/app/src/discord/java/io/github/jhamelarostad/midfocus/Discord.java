package io.github.jhamelarostad.midfocus;

import android.content.pm.PackageManager;
import android.os.Build;

import com.discord.socialsdk.DiscordSocialSdkInit;

import org.json.JSONObject;

/** The optional Discord status while a focus round or the stopwatch runs: "Watching Zimi study".
    Discord's library hands it to the Discord app on this phone, which shows it for whoever is signed in there. We have no part in that sign-in.
    Everything here runs on the main thread, as the library wants. */
final class Discord {
    private static final long APP = 1587911157128241257L;
    private static boolean loaded, broken;
    private static String shown = ""; /* what Discord was last told; empty for nothing */
    private static long until, again; /* listen to the library until then; ask once more then */
    private Discord() {}

    private static native void show(long app, String name, String line, long start, long end);
    private static native void clear();
    private static native int pump();

    /** "no": this phone can't (the library is only for 64-bit phones). "get": Discord isn't installed. "ok" otherwise. */
    static String state() {
        if (broken || !Build.SUPPORTED_ABIS[0].equals("arm64-v8a")) return "no";
        try { App.it.getPackageManager().getPackageInfo("com.discord", 0); return "ok"; } catch (PackageManager.NameNotFoundException e) { return "get"; }
    }

    /** After every change of the timer, the switch or the companion, and when the app opens. */
    static void sync() {
        JSONObject p = TimerService.plan();
        boolean watch = p.optBoolean("watch"), want = "1".equals(App.prefs().getString("js.discord", "0")) && p.optBoolean("run") && (watch || p.optBoolean("focus"));
        long at = p.optLong("at");
        if (!want || !watch && at <= System.currentTimeMillis()) { off(); return; }
        /* The page works out the stopwatch's start anew each time, a few milliseconds apart. */
        String pal = App.prefs().getString("js.pal", "Zimi"), key = pal + watch + at / 5000;
        if (key.equals(shown) || !load()) return;
        shown = key; again = 0;
        String who = pal.equals("Zimi") ? pal : "the " + pal.toLowerCase(java.util.Locale.ROOT);
        show(APP, pal.isEmpty() ? "a focus session" : who + " study", pal.isEmpty() ? "Studying" : "Studying with " + who, watch ? at : 0, watch ? 0 : at);
        listen(Long.MAX_VALUE);
    }

    static void off() {
        if (shown.isEmpty()) return;
        shown = ""; clear(); listen(System.currentTimeMillis() + 5000);
    }

    /** The library wants an activity once. Without one, after a restart in the background, the status waits until the app is opened. */
    private static boolean load() {
        if (loaded) return true;
        if (MainActivity.current == null || !state().equals("ok")) return false;
        try { DiscordSocialSdkInit.setEngineActivity(MainActivity.current); System.loadLibrary("mfdiscord"); return loaded = true; }
        catch (LinkageError | RuntimeException e) { broken = true; return false; }
    }

    private static void listen(long end) { until = end; Web.MAIN.removeCallbacks(PUMP); PUMP.run(); }

    /** The library answers only when it is asked. If Discord didn't take the status, perhaps because it was just starting, try again after a minute. */
    private static final Runnable PUMP = new Runnable() {
        @Override public void run() {
            int said = pump(); long now = System.currentTimeMillis();
            if (!shown.isEmpty() && said > 0) { if (again == 0) again = now + 60000; else if (now > again) { shown = ""; sync(); return; } }
            if (now < until) Web.MAIN.postDelayed(this, 1000);
        }
    };
}
