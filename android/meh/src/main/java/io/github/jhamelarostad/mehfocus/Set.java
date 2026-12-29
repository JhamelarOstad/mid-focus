package io.github.jhamelarostad.mehfocus;

import android.content.SharedPreferences;

import org.json.JSONException;
import org.json.JSONObject;

/** Settings, one saved value each. The names are the web app's, so they can travel in the shared Drive file. */
final class Set {
    static final String[] RINGS = { "hassium", "rise", "bowl", "drops", "bloom", "tide", "knock" };
    static int focus, brk, lng, cycles, goal, week, black, vol;
    static boolean autoBreak, autoFocus, vibrate, awake, silent, updates;
    static String ring;
    /** The settings last seen in Drive, with the ones this app doesn't have. They go back unchanged. */
    static JSONObject others;
    static long at;

    private Set() {}

    static void load() {
        SharedPreferences p = App.prefs();
        focus = p.getInt("focus", 25); brk = p.getInt("short", 5); lng = p.getInt("long", 15); cycles = p.getInt("cycles", 4); goal = p.getInt("goal", 120); week = p.getInt("week", 1); black = p.getInt("black", 10); vol = p.getInt("vol", 80);
        autoBreak = p.getBoolean("autoBreak", true); autoFocus = p.getBoolean("autoFocus", true); vibrate = p.getBoolean("vibrate", true); awake = p.getBoolean("awake", true); silent = p.getBoolean("silent", true); updates = p.getBoolean("updates", true);
        ring = p.getString("ring", RINGS[0]); at = p.getLong("setAt", 0);
        try { others = new JSONObject(p.getString("others", "")); } catch (JSONException e) { others = null; }
    }

    /** shared: travels to other devices, so remember when it changed. */
    static void put(String k, Object v, boolean shared) {
        SharedPreferences.Editor e = App.prefs().edit();
        if (v instanceof Boolean) e.putBoolean(k, (Boolean) v); else if (v instanceof Integer) e.putInt(k, (Integer) v); else e.putString(k, (String) v);
        if (shared) e.putLong("setAt", System.currentTimeMillis());
        e.apply(); load();
        if (shared) Drive.changed();
        Engine.settingsChanged();
    }

    /** What goes into the shared file. Nothing until the other app has been there, or it would lose its own looks and sounds. */
    static JSONObject shared() throws JSONException {
        if (others == null) return null;
        JSONObject o = new JSONObject(others.toString());
        return o.put("focus", focus).put("short", brk).put("long", lng).put("cycles", cycles).put("goal", goal).put("week", week).put("black", black).put("autoBreak", autoBreak).put("autoFocus", autoFocus).put("ring", ring);
    }

    /** Settings from Drive or a backup. take: they are newer than ours, so use them. */
    static void receive(JSONObject o, long when, boolean take) {
        SharedPreferences.Editor e = App.prefs().edit(); others = o; e.putString("others", o.toString());
        if (take) {
            num(e, o, "focus", 1, 180); num(e, o, "short", 1, 60); num(e, o, "long", 1, 90); num(e, o, "cycles", 1, 10); num(e, o, "goal", 0, 960); num(e, o, "week", 0, 6); num(e, o, "black", 0, 120);
            /* before version 2 of the defaults, "off" was only the old default */
            boolean old = o.optInt("dv") < 2;
            for (String k : new String[] { "autoBreak", "autoFocus" }) if (o.opt(k) instanceof Boolean) e.putBoolean(k, old || o.optBoolean(k));
            for (String r : RINGS) if (r.equals(o.opt("ring"))) e.putString("ring", r);
            e.putLong("setAt", when);
        }
        e.apply(); load(); Engine.settingsChanged();
    }
    private static void num(SharedPreferences.Editor e, JSONObject o, String k, int lo, int hi) { Object v = o.opt(k); if (v instanceof Number) e.putInt(k, Math.max(lo, Math.min(hi, (int) Math.round(((Number) v).doubleValue())))); }
}
