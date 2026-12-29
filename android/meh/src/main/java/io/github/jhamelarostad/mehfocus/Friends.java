package io.github.jhamelarostad.mehfocus;

import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.TreeMap;

/** Friends, the same as in the main app (friends.js) and on the same server. Off until the person signs in.
    Only three totals ever leave the phone: today, streak and month. */
final class Friends {
    static final class Friend { String name; int today, streak, month; boolean me; }
    static final class Data { int change; final List<Friend> friends = new ArrayList<>(); final List<String> asks = new ArrayList<>(), sent = new ArrayList<>(), blocked = new ArrayList<>(); }
    static Data data;
    static boolean busy;
    static String message = "";
    private static Runnable next;
    private static String sentTotals = "";
    private static final Runnable STATS = () -> { if (busy) plan(3000); else if (named()) App.work(Friends::stats, e -> {}); };

    private Friends() {}

    private static String token() { return App.prefs().getString("friendsToken", ""); }
    static boolean on() { return !token().isEmpty(); }
    static String name() { return App.prefs().getString("friendsName", ""); }
    static boolean named() { return on() && !name().isEmpty(); }
    private static void paint() { if (Engine.screen != null) Engine.screen.friends(); }
    static void forget() { App.prefs().edit().remove("friendsToken").remove("friendsName").apply(); data = null; next = null; sentTotals = ""; message = ""; }

    /** Worked out on the main thread, because the history belongs to it. */
    static Friend mine() {
        Friend f = new Friend(); String k = Core.dayKey(Engine.now()); TreeMap<String, Core.Day> d = Engine.days; long m = 0; for (java.util.Map.Entry<String, Core.Day> e : d.entrySet()) if (e.getKey().startsWith(k.substring(0, 7))) m += e.getValue().t;
        f.name = name(); f.me = true; f.today = (int) Math.min(1500, Core.dayT(d, k) / Core.MIN); f.streak = Core.streak(d, k); f.month = (int) Math.min(46500, m / Core.MIN); return f;
    }

    private static final class SignedOut extends App.Say { SignedOut(String m) { super(m); } }
    private static JSONObject call(String method, String path, JSONObject body) throws App.Say {
        String t = token(); Net.Answer a = Net.call(method, Drive.SERVER + path, t.isEmpty() ? null : t, "application/json", body == null ? null : body.toString()); JSONObject j;
        try { j = new JSONObject(a.text); } catch (JSONException e) { j = new JSONObject(); }
        String m = j.optString("error", "Something went wrong. Try again.");
        if (a.code == 401) throw new SignedOut(m); if (a.code != 200) throw new App.Say(m); return j;
    }
    private static void read(JSONObject j) {
        Data d = new Data(); d.change = j.optInt("change"); JSONArray a = j.optJSONArray("friends");
        for (int i = 0; a != null && i < a.length(); i++) { JSONObject o = a.optJSONObject(i); Friend f = new Friend(); f.name = o.optString("name"); f.today = o.optInt("today"); f.streak = o.optInt("streak"); f.month = o.optInt("month"); d.friends.add(f); }
        names(j, "asks", d.asks); names(j, "sent", d.sent); names(j, "blocked", d.blocked); String n = j.isNull("name") ? "" : j.optString("name");
        App.MAIN.post(() -> { if (!on()) return; data = d; if (!n.equals(name())) App.prefs().edit().putString("friendsName", n).apply(); });
    }
    private static void names(JSONObject j, String k, List<String> to) { JSONArray a = j.optJSONArray(k); for (int i = 0; a != null && i < a.length(); i++) to.add(a.optString(i)); }

    /** On a work thread. Sends the totals only when they changed. */
    private static void stats() throws Exception {
        if (!named()) return; java.util.concurrent.FutureTask<Friend> f = new java.util.concurrent.FutureTask<>(Friends::mine); App.MAIN.post(f); Friend m = f.get(); String day = Core.dayKey(Engine.now()), k = day + " " + m.today + " " + m.streak + " " + m.month + " " + m.name;
        if (k.equals(sentTotals)) return; call("POST", "/stats", new JSONObject().put("day", day).put("today", m.today).put("streak", m.streak).put("month", m.month)); sentTotals = k;
    }
    private static void load() throws Exception { stats(); read(call("GET", "/me?day=" + Core.dayKey(Engine.now()), null)); }

    static void plan(long ms) { App.MAIN.removeCallbacks(STATS); if (named()) App.MAIN.postDelayed(STATS, ms); }

    /** Runs one thing at a time; a tap in the middle of another one waits its turn. done gets what went wrong, or null. */
    private static void go(App.Job j, App.Done done) {
        if (busy) { next = () -> go(j, done); return; } busy = true; paint(); boolean[] out = new boolean[1];
        App.work(() -> { try { j.run(); } catch (SignedOut e) { out[0] = true; throw e; } }, e -> { busy = false; if (out[0]) forget(); done.done(e); paint(); Runnable n = next; next = null; if (n != null) n.run(); });
    }
    static void refresh() { if (on() && !busy) go(Friends::load, e -> message = e == null ? "" : e); }
    private static void say(String s) { if (s != null && Engine.screen != null) Engine.screen.say(s); }

    /** add, accept, decline, cancel, remove, block or unblock */
    static void act(String what, String name, String ok) {
        String day = Core.dayKey(Engine.now()); go(() -> read(call("POST", "/friend", new JSONObject().put("do", what).put("name", name).put("day", day))), e -> { if (e == null) message = ""; say(e != null ? e : ok); });
    }
    static void rename(String n) { go(() -> { String got = call("POST", "/name", new JSONObject().put("name", n)).getString("name"); App.prefs().edit().putString("friendsName", got).apply(); load(); }, Friends::say); }
    static void signOut() { String t = token(); forget(); paint(); App.work(() -> Net.call("POST", Drive.SERVER + "/logout", t, "application/json", "{}"), e -> {}); }
    static void turnOff() { go(() -> call("DELETE", "/me", null), e -> { if (e == null) { forget(); say("Friends is off. Everything on the server is deleted."); } else say(e); }); }

    /* ---------- signing in ---------- */
    /** Somebody who syncs is known already, so they need no second sign-in. */
    static void signIn(Runnable browser) {
        if (busy) return; if (!Drive.on()) { browser.run(); return; }
        String[] id = new String[1]; go(() -> { try { id[0] = Drive.identity(); } catch (App.Say e) { if (!Drive.on()) return; throw e; } if (id[0] != null) login(id[0]); }, e -> { message = e == null ? "" : e; if (e == null && id[0] == null) App.MAIN.post(browser); });
    }
    /** r is what the server got from Google. */
    static void accept(JSONObject r) { go(() -> { String id = r.optString("id_token"); if (id.isEmpty()) throw new App.Say("Google sign-in didn’t work. Try again."); login(id); }, e -> message = e == null ? "" : e); }
    private static void login(String id) throws Exception {
        JSONObject j = call("POST", "/login", new JSONObject().put("credential", id)); sentTotals = "";
        App.prefs().edit().putString("friendsToken", j.getString("token")).putString("friendsName", j.isNull("name") ? "" : j.optString("name")).apply(); load();
    }
}
