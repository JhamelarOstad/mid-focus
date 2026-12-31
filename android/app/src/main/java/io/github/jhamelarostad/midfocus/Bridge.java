package io.github.jhamelarostad.midfocus;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.net.Uri;
import android.os.Build;
import android.util.Base64;
import android.view.HapticFeedbackConstants;
import android.webkit.JavascriptInterface;

import org.json.JSONObject;

/** What the page may ask Android to do. Called on a background thread. Only our own bundled page is ever loaded, so only it can call these. */
final class Bridge {
    private static void ui(Runnable r) { Web.MAIN.post(r); }
    private static void look() { ui(() -> { if (MainActivity.current != null) MainActivity.current.look(); }); }

    @JavascriptInterface public void ready() { Web.ready(); }

    /** The timer changed: {run, paused, watch, focus, at, name, sub, ring, vol, vibrate}; at is the end, or the start for the stopwatch. */
    @JavascriptInterface public void plan(String json) { ui(() -> TimerService.plan(json)); }

    @JavascriptInterface public void ring(String name, int vol, boolean vibrate) { ui(() -> Ringer.play(name, vol, vibrate)); }
    @JavascriptInterface public void timeUp(String title, String text) { ui(() -> TimerService.alert(title, text)); }
    /** A short touch feeling, made by Android itself, so it fits the phone and follows its own touch-feedback setting. */
    @JavascriptInterface public void haptic(String kind) {
        int now = Build.VERSION.SDK_INT, k = switch (kind) {
            case "tick" -> now >= 34 ? HapticFeedbackConstants.SEGMENT_TICK : HapticFeedbackConstants.CLOCK_TICK;
            case "on" -> now >= 34 ? HapticFeedbackConstants.TOGGLE_ON : HapticFeedbackConstants.CONTEXT_CLICK;
            case "off" -> now >= 34 ? HapticFeedbackConstants.TOGGLE_OFF : HapticFeedbackConstants.CLOCK_TICK;
            case "confirm" -> now >= 30 ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.CONTEXT_CLICK;
            case "send" -> now >= 30 ? HapticFeedbackConstants.GESTURE_END : HapticFeedbackConstants.CONTEXT_CLICK;
            case "reject" -> now >= 30 ? HapticFeedbackConstants.REJECT : HapticFeedbackConstants.LONG_PRESS;
            default -> HapticFeedbackConstants.CONTEXT_CLICK;
        };
        ui(() -> { if (MainActivity.visible && MainActivity.current != null) MainActivity.current.box.performHapticFeedback(k); });
    }

    /** The Do Not Disturb switch was changed. */
    @JavascriptInterface public void dnd() { ui(Dnd::switched); }

    /** The Discord status: its switch or the companion was changed, and what this phone can do. */
    @JavascriptInterface public void discord() { ui(Discord::sync); }
    @JavascriptInterface public String discordState() { return Discord.state(); }

    /** What rings next, after every change on the cards. */
    @JavascriptInterface public void cards(String json) { ui(() -> Cards.set(json)); }
    /** The page thinks something is due. */
    @JavascriptInterface public void cardsDue() { ui(Cards::fire); }
    @JavascriptInterface public String cardsRung() { return Cards.rung(); }

    /** What the home screen widgets show, and what was ticked on them. */
    @JavascriptInterface public void widgets(String json) { ui(() -> Widgets.set(json)); }
    @JavascriptInterface public String widgetTicks() { return Widgets.ticks(); }
    @JavascriptInterface public boolean canPin() { return Widgets.canPin(); }
    @JavascriptInterface public void pin(String kind) { ui(() -> Widgets.pin(kind)); }

    @JavascriptInterface public void hush() { ui(Ringer::stop); }

    @JavascriptInterface public void awake(boolean on) { ui(() -> MainActivity.awake = on); look(); }
    @JavascriptInterface public void black(boolean on, boolean dim) { ui(() -> { MainActivity.black = on; MainActivity.dim = dim; }); look(); }

    /** The page's look and the colour at its top. */
    @JavascriptInterface public void look(String name, String colour) { ui(() -> MainActivity.newLook(name, colour)); }
    /** Whether the phone itself is in its dark theme. */
    @JavascriptInterface public boolean night() { return MainActivity.night; }

    @JavascriptInterface public String get(String key) { return App.prefs().getString("js." + key, null); }
    @JavascriptInterface public void set(String key, String v) { App.prefs().edit().putString("js." + key, v).apply(); }

    @JavascriptInterface public String version() { return BuildConfig.VERSION_NAME; }
    @JavascriptInterface public int sdk() { return Build.VERSION.SDK_INT; }

    /** A remote moves onto a text field without opening the keyboard, so the TV page asks for it. */
    @JavascriptInterface public void keyboard() { ui(() -> App.it.getSystemService(android.view.inputmethod.InputMethodManager.class).showSoftInput(Web.get(), 0)); }

    /** The status bar's height for the very first page, which is drawn before insets() can reach it. */
    @JavascriptInterface public int bar() { return tv() || Build.VERSION.SDK_INT < 30 ? 0 : Math.round(MainActivity.statusBar() / App.it.getResources().getDisplayMetrics().density); }
    @JavascriptInterface public boolean tv() { return BuildConfig.FLAVOR.equals("tv"); }

    @JavascriptInterface public String setup() { try { return Setup.state().toString(); } catch (Exception e) { return "{}"; } }
    @JavascriptInterface public void ask(String what) { ui(() -> { Activity a = MainActivity.current; if (a != null) Setup.ask(a, what); }); }

    @JavascriptInterface public void open(String url) { ui(() -> Web.open(Uri.parse(url))); }
    @JavascriptInterface public void copy(String text) { ui(() -> App.it.getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Mid Focus", text))); }

    @JavascriptInterface public void save(int id, String name, String type, String b64) { work(id, () -> { Files.save(name, type, Base64.decode(b64, 0)); return true; }); }
    @JavascriptInterface public void share(String name, String type, String b64, String text) { Files.share(name, type, b64.isEmpty() ? null : Base64.decode(b64, 0), text); }

    @JavascriptInterface public void check(int id) { work(id, Updater::check); }
    @JavascriptInterface public void update(int id, String json) { work(id, () -> { Updater.install(new JSONObject(json)); return true; }); }

    /** The optional MarvelTubes clock. */
    @JavascriptInterface public String tube() { try { return Tube.state().toString(); } catch (Exception e) { return "{}"; } }
    @JavascriptInterface public void tubeConnect(int id, String address) { work(id, () -> Tube.connect(address)); }
    @JavascriptInterface public void tubeFind(int id) { work(id, () -> { try { return Tube.find(); } catch (java.io.IOException e) { throw new Updater.Say(e.getMessage()); } }); }
    @JavascriptInterface public void tubeForget() { Tube.forget(); }

    /** The day planner: a call to the AI the person chose, when to wake up for the next plan (0: never), and how that went. */
    @JavascriptInterface public void web(int id, String method, String url, String key, String body) { work(id, () -> Ai.call(method, url, key, body)); }
    @JavascriptInterface public void planAt(double at) { ui(() -> PlanService.at((long) at)); }
    @JavascriptInterface public void planDone(boolean made) { ui(() -> PlanService.done(made)); }

    /** Study together: notifications, the phone's silent switch, files, the call's microphone and the push address. */
    @JavascriptInterface public void roomNote(String title, String text, String kind) { ui(() -> RoomNotes.show(title, text, kind)); }
    @JavascriptInterface public void roomClear() { ui(RoomNotes::clear); }
    @JavascriptInterface public boolean quiet() { return RoomNotes.quiet(); }
    @JavascriptInterface public void openFile(int id, String name, String type, String b64) { work(id, () -> { RoomNotes.open(name, type, Base64.decode(b64, 0)); return true; }); }
    @JavascriptInterface public void mic(boolean on) { ui(() -> CallService.set(on)); }
    @JavascriptInterface public void pushToken(int id) { work(id, Push::token); }
    @JavascriptInterface public void pushForget() { new Thread(Push::forget).start(); }

    interface Job { Object run() throws Exception; }
    static void work(int id, Job j) {
        new Thread(() -> {
            try { Object v = j.run(); Web.answer(id, true, v); }
            catch (Exception e) { Web.answer(id, false, e instanceof Updater.Say ? e.getMessage() : ""); }
        }).start();
    }
}
