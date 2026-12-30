package io.github.jhamelarostad.midfocus;

import android.content.ComponentName;
import android.content.pm.PackageManager;
import android.media.MediaMetadata;
import android.media.browse.MediaBrowser;
import android.media.session.MediaController;
import android.media.session.PlaybackState;
import android.provider.Settings;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/** The optional bridge to the ArchiveTune app on the same phone. It uses the door that app keeps open for cars and watches, Android's own media browser,
    and none of its code. Off until the person turns it on. Main thread only, apart from state(). */
final class Tune {
    private static final String PKG = "moe.rukamori.archivetune", SILENT = "ArchiveTune didn’t answer. Open it once, then try again.";
    private static MediaBrowser browser;
    private static volatile MediaController player;
    private static volatile String say = "";
    /** What was asked for before the other app had answered. */
    private static final List<Runnable> waiting = new ArrayList<>();
    private static final List<Integer> asked = new ArrayList<>();

    private Tune() {}

    static ComponentName access() { return new ComponentName(App.it, "io.github.jhamelarostad.midfocus.TuneAccess"); }
    private static boolean on() { return "1".equals(App.prefs().getString("js.tune", "0")); }
    private static boolean follows() { return "1".equals(App.prefs().getString("js.tuneFollow", "0")); }
    private static boolean installed() { try { App.it.getPackageManager().getPackageInfo(PKG, 0); return true; } catch (PackageManager.NameNotFoundException e) { return false; } }
    private static boolean allowed() {
        String s = Settings.Secure.getString(App.it.getContentResolver(), "enabled_notification_listeners");
        if (s != null) for (String x : s.split(":")) if (access().equals(ComponentName.unflattenFromString(x))) return true;
        return false;
    }
    private static boolean usable() { return on() && !BuildConfig.FLAVOR.equals("tv") && allowed() && installed(); }

    static String state() {
        MediaController c = player;
        MediaMetadata m = c == null ? null : c.getMetadata();
        PlaybackState p = c == null ? null : c.getPlaybackState();
        int s = p == null ? PlaybackState.STATE_NONE : p.getState();
        try {
            return new JSONObject().put("installed", installed()).put("allowed", allowed()).put("connected", c != null).put("say", say)
                    .put("playing", s == PlaybackState.STATE_PLAYING || s == PlaybackState.STATE_BUFFERING)
                    .put("title", m == null ? "" : text(m.getText(MediaMetadata.METADATA_KEY_TITLE))).put("artist", m == null ? "" : text(m.getText(MediaMetadata.METADATA_KEY_ARTIST))).toString();
        } catch (JSONException e) { return "{}"; }
    }
    private static String text(CharSequence s) { return s == null ? "" : s.toString(); }

    private static final Runnable TELL = () -> Web.tell("Native.tuned()");
    private static void tell() { Web.MAIN.removeCallbacks(TELL); Web.MAIN.postDelayed(TELL, 120); }
    private static final MediaController.Callback HEARS = new MediaController.Callback() {
        @Override public void onPlaybackStateChanged(PlaybackState s) { tell(); }
        @Override public void onMetadataChanged(MediaMetadata m) { tell(); }
        @Override public void onSessionDestroyed() { leave(); tell(); }
    };

    static void switched() { if (usable()) wake(); else leave(); tell(); }
    /** The app came to the front. */
    static void wake() { if (usable()) connect(); }
    /** Out of sight there is nothing to show, so let the other app rest, unless the timer still has to start and pause the music. */
    static void rest() { Web.MAIN.removeCallbacks(REST); Web.MAIN.postDelayed(REST, 5000); /* a pause that is still on its way gets through first */ }
    private static final Runnable REST = () -> { if (!MainActivity.visible && !(follows() && TimerService.plan().optBoolean("run"))) leave(); };

    private static void connect() {
        if (browser != null) return;
        say = "";
        MediaBrowser[] me = new MediaBrowser[1];
        MediaBrowser b = me[0] = browser = new MediaBrowser(App.it, new ComponentName(PKG, PKG + ".playback.MusicService"), new MediaBrowser.ConnectionCallback() {
            @Override public void onConnected() {
                if (browser != me[0]) return;
                player = new MediaController(App.it, browser.getSessionToken());
                player.registerCallback(HEARS, Web.MAIN);
                List<Runnable> l = new ArrayList<>(waiting);
                waiting.clear();
                for (Runnable r : l) r.run();
                tell();
            }
            @Override public void onConnectionSuspended() { if (browser == me[0]) { leave(); tell(); } }
            @Override public void onConnectionFailed() { if (browser == me[0]) failed(); }
        }, null);
        try { b.connect(); } catch (IllegalStateException | SecurityException e) { failed(); return; }
        Web.MAIN.postDelayed(() -> { if (browser == b && player == null) failed(); }, 12000);
    }

    private static void failed() { leave(); say = SILENT; tell(); }

    private static void leave() {
        MediaController c = player;
        MediaBrowser b = browser;
        player = null;
        browser = null;
        waiting.clear();
        for (int id : asked) Web.answer(id, false, SILENT);
        asked.clear();
        if (c != null) c.unregisterCallback(HEARS);
        if (b != null) try { b.disconnect(); } catch (RuntimeException e) { /* it was gone already */ }
    }

    private static void with(Runnable r) { if (player != null) r.run(); else { waiting.add(r); connect(); } }

    static void press(String what, String arg) {
        if (!usable()) return;
        with(() -> {
            MediaController.TransportControls t = player.getTransportControls();
            switch (what) {
                case "play" -> t.play();
                case "pause" -> t.pause();
                case "next" -> t.skipToNext();
                case "back" -> t.skipToPrevious();
                case "search" -> t.playFromSearch(arg, null);
                case "id" -> t.playFromMediaId(arg, null);
                default -> { }
            }
            rest();
        });
    }

    /** What is in one of its folders. An empty name is the first page. */
    static void list(int id, String parent) {
        if (!usable()) { Web.answer(id, false, "Turn the ArchiveTune bridge on first."); return; }
        asked.add(id);
        with(() -> {
            MediaBrowser b = browser;
            String p = parent.isEmpty() ? b.getRoot() : parent;
            MediaBrowser.SubscriptionCallback[] me = new MediaBrowser.SubscriptionCallback[1];
            Runnable late = () -> { if (first(b, p, me[0], id)) Web.answer(id, false, "ArchiveTune took too long. Try again."); };
            me[0] = new MediaBrowser.SubscriptionCallback() {
                @Override public void onChildrenLoaded(String x, List<MediaBrowser.MediaItem> l) {
                    if (!first(b, p, this, id)) return;
                    Web.MAIN.removeCallbacks(late);
                    JSONArray out = new JSONArray();
                    try {
                        for (MediaBrowser.MediaItem m : l) out.put(new JSONObject().put("id", text(m.getMediaId())).put("title", text(m.getDescription().getTitle())).put("sub", text(m.getDescription().getSubtitle())).put("play", m.isPlayable()).put("open", m.isBrowsable()));
                    } catch (JSONException e) { /* only texts go in */ }
                    Web.answer(id, true, out);
                }
                @Override public void onError(String x) { if (first(b, p, this, id)) { Web.MAIN.removeCallbacks(late); Web.answer(id, false, "ArchiveTune has nothing to show there."); } }
            };
            b.subscribe(p, me[0]);
            Web.MAIN.postDelayed(late, 15000);
        });
    }

    /** True the first time, so every question gets one answer. */
    private static boolean first(MediaBrowser b, String p, MediaBrowser.SubscriptionCallback c, int id) {
        if (!asked.remove((Integer) id)) return false;
        if (b.isConnected()) b.unsubscribe(p, c);
        return true;
    }
}
