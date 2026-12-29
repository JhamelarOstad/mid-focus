package io.github.jhamelarostad.mehfocus;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.net.URLEncoder;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.FutureTask;

/** Optional sync through the person's own Google Drive, with the same hidden file the main app uses (sync.js, signin.js).
    Signing in happens in the real browser: Google's page, then signin.html, then midfocus://signin back here. */
final class Drive {
    private static final String SCOPE = "https://www.googleapis.com/auth/drive.appdata", FILE = "mid-focus.v1.json", PAGE = "https://jhamelarostad.github.io/mid-focus/signin.html#";
    /* Changed only by the test build, which has a pretend Google. */
    static String GOOGLE = "https://www.googleapis.com", SERVER = "https://mid-focus.jhost.workers.dev", REVOKE = "https://oauth2.googleapis.com/revoke";
    private static String files() { return GOOGLE + "/drive/v3/files"; }
    private static String upload() { return GOOGLE + "/upload/drive/v3/files"; }
    static boolean busy;
    static String message = "";
    private static String token; private static long tokenEnds;
    private static int edits;
    private static long tried;
    private static final Runnable AUTO = Drive::auto;

    private static final class Expired extends App.Say { Expired() { super("Google signed you out. Connect again."); } }

    private Drive() {}

    static boolean on() { return !App.prefs().getString("google", "").isEmpty(); }
    static String email() { return App.prefs().getString("email", ""); }
    static long last() { return App.prefs().getLong("synced", 0); }

    private static void paint() { if (Engine.screen != null) Engine.screen.refresh(); }

    /* ---------- signing in ---------- */
    private static String b64(byte[] b) { return Base64.encodeToString(b, Base64.URL_SAFE | Base64.NO_PADDING | Base64.NO_WRAP); }

    /** friends: only to know who the person is, without the Drive permission. */
    static void connect(android.app.Activity a, boolean friends) {
        try {
            byte[] r = new byte[32]; new SecureRandom().nextBytes(r); String verifier = b64(r), key = (friends ? "pf." : "p.") + b64(MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(Engine.UTF8)));
            /* saved, because an old phone may close this app while the browser is open */
            App.prefs().edit().putString("verifier", verifier).putString("state", key).putLong("asked", Engine.now()).apply();
            a.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(PAGE + key)));
        } catch (ActivityNotFoundException e) { tell(friends, "You need a browser to sign in."); } catch (Exception e) { throw new IllegalStateException(e); }
    }

    private static void tell(boolean friends, String s) { if (friends) { Friends.message = s; if (Engine.screen != null) Engine.screen.friends(); } else { message = s; paint(); } }

    /** The browser came back with midfocus://signin?code=...&state=... */
    static void returned(Uri u) {
        SharedPreferences p = App.prefs(); String state = p.getString("state", ""), verifier = p.getString("verifier", ""), code = u.getQueryParameter("code");
        if (state.isEmpty() || !state.equals(u.getQueryParameter("state"))) return;
        boolean friends = state.startsWith("pf."), late = Engine.now() - p.getLong("asked", 0) > 9.5 * Core.MIN; p.edit().remove("state").remove("verifier").apply();
        if (late || code == null || code.isEmpty()) { tell(friends, late ? "The sign-in ran out of time. Try again." : "Google sign-in was cancelled."); return; }
        if (friends) { JSONObject[] r = new JSONObject[1]; App.work(() -> r[0] = server("/app/swap", new JSONObject().put("code", code).put("verifier", verifier)), e -> { if (e == null) Friends.accept(r[0]); else tell(true, e); }); return; }
        begin("Signing in…");
        App.work(() -> accept(server("/app/swap", new JSONObject().put("code", code).put("verifier", verifier))), e -> end(e, "Synced."));
    }
    private static void accept(JSONObject r) throws Exception {
        if (r.has("scope") && !(" " + r.optString("scope") + " ").contains(" " + SCOPE + " ")) throw new App.Say("Sync needs the Drive permission. Try again and allow it.");
        if (r.optString("refresh_token").isEmpty()) throw new App.Say("Google sign-in didn’t work. Try again.");
        take(r);
        String who = new JSONObject(api("GET", GOOGLE + "/drive/v3/about?fields=user(emailAddress)", null, null)).getJSONObject("user").optString("emailAddress");
        SharedPreferences.Editor e = App.prefs().edit().putString("google", r.getString("refresh_token")).putBoolean("dirty", true).remove("sum");
        e.putString("email", who).apply();
        run();
    }

    /** Signing in on another device, the same way as the TV app: that one scans a link and picks the number shown here. Old browsers can't open the page. */
    static final class Other { String link; int number; volatile boolean off; }
    interface Ready { void show(Other o); }
    static void other(boolean friends, Ready ready, App.Done done) {
        Other o = new Other(); byte[] b = new byte[32]; new SecureRandom().nextBytes(b); String verifier = b64(b);
        App.work(() -> {
            o.link = PAGE + (friends ? "tf." : "t.") + b64(MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(Engine.UTF8)));
            JSONObject ask = new JSONObject().put("verifier", verifier); o.number = server("/app/start", ask).getInt("n"); App.MAIN.post(() -> ready.show(o));
            long until = Engine.now() + (long) (9.5 * Core.MIN); JSONObject r;
            for (;;) {
                Thread.sleep(4500); if (o.off) return; if (Engine.now() > until) throw new App.Say("The sign-in ran out of time. Try again.");
                Net.Answer a; try { a = Net.call("POST", SERVER + "/app/token", null, "application/json", ask.toString()); } catch (App.Say e) { continue; }
                if (a.code == 429 || a.code >= 500) continue; if (a.code == 410) throw new App.Say("The sign-in ran out of time. Try again.");
                r = new JSONObject(a.text); if (a.code != 200) throw new App.Say(r.optString("error", "Something went wrong. Try again.")); if (r.optBoolean("wait")) continue;
                if (r.optBoolean("denied")) throw new App.Say("Google sign-in was cancelled."); break;
            }
            if (o.off) return;
            JSONObject got = r; App.MAIN.post(() -> { o.off = true; done.done(null); if (friends) { Friends.accept(got); return; } begin("Signing in…"); App.work(() -> accept(got), e -> end(e, "Synced.")); });
        }, e -> { if (e != null && !o.off) { done.done(e); tell(friends, e); } });
    }

    private static JSONObject server(String path, JSONObject body) throws App.Say, JSONException {
        Net.Answer a = Net.call("POST", SERVER + path, null, "application/json", body.toString()); JSONObject j;
        try { j = new JSONObject(a.text); } catch (JSONException e) { j = new JSONObject(); }
        if (a.code == 401) throw new Expired();
        if (a.code != 200) throw new App.Say(j.optString("error", "Something went wrong. Try again."));
        return j;
    }
    private static synchronized void take(JSONObject r) throws JSONException { token = r.getString("access_token"); tokenEnds = Engine.now() + r.optLong("expires_in", 3000) * 1000; }
    private static String token() throws App.Say, JSONException {
        if (token != null && tokenEnds > Engine.now() + 90000) return token;
        String saved = App.prefs().getString("google", ""); if (saved.isEmpty()) throw new Expired();
        try { take(server("/app/renew", new JSONObject().put("refresh_token", saved))); } catch (Expired e) { App.prefs().edit().remove("google").apply(); throw e; }
        return token;
    }

    /** Google's signed note of who syncs here, or null. On a work thread. */
    static String identity() throws App.Say, JSONException {
        String saved = App.prefs().getString("google", ""); if (saved.isEmpty()) return null;
        try { JSONObject r = server("/app/renew", new JSONObject().put("refresh_token", saved)); String id = r.optString("id_token"); return id.isEmpty() ? null : id; } catch (Expired e) { return null; }
    }

    /* ---------- Drive ---------- */
    private static String api(String method, String url, String type, String body) throws App.Say, JSONException {
        Net.Answer a = Net.call(method, url, token(), type, body);
        if (a.code == 401) { token = null; a = Net.call(method, url, token(), type, body); }
        if (a.code == 401) throw new Expired();
        if (a.code >= 300) throw new App.Say(a.text.contains("storageQuotaExceeded") ? "Your Google Drive is full." : "Google Drive didn’t answer properly (" + a.code + "). Try again in a minute.");
        return a.text;
    }
    private static JSONArray list() throws Exception {
        return new JSONObject(api("GET", files() + "?spaces=appDataFolder&pageSize=100&orderBy=createdTime&fields=files(id,md5Checksum)&q=" + URLEncoder.encode("name='" + FILE + "'", "UTF-8"), null, null)).getJSONArray("files");
    }
    private static String write(String id, String body) throws Exception {
        String r;
        if (id != null) r = api("PATCH", upload() + "/" + id + "?uploadType=media&fields=id,md5Checksum", "application/json", body);
        else {
            String b = "midfocus" + Engine.newId();
            r = api("POST", upload() + "?uploadType=multipart&fields=id,md5Checksum", "multipart/related; boundary=" + b, "--" + b + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" + new JSONObject().put("name", FILE).put("parents", new JSONArray().put("appDataFolder")) + "\r\n--" + b + "\r\nContent-Type: application/json\r\n\r\n" + body + "\r\n--" + b + "--");
        }
        return new JSONObject(r).optString("md5Checksum");
    }

    /** On the work thread. Reads, merges on the main thread, and writes only if something is really different. */
    private static void run() throws Exception {
        SharedPreferences p = App.prefs(); JSONArray files = list(); String first = null, was = null;
        String sum = files.length() > 0 ? files.getJSONObject(0).optString("md5Checksum") : "";
        if (files.length() == 1 && !sum.isEmpty() && sum.equals(p.getString("sum", "")) && !p.getBoolean("dirty", true)) { p.edit().putLong("synced", Engine.now()).apply(); return; }
        List<Core.Db> theirs = new ArrayList<>();
        for (int i = 0; i < files.length(); i++) {
            String id = files.getJSONObject(i).getString("id"), t = api("GET", files() + "/" + id + "?alt=media", null, null); if (i == 0) first = id;
            JSONObject o; try { o = new JSONObject(t); } catch (JSONException e) { continue; }
            theirs.add(Core.clean(o, Engine.now()));
            if (i == 0) { StringBuilder b = new StringBuilder(); Core.canon(b, o); was = b.toString(); }
        }
        int[] at = new int[1];
        FutureTask<String> merge = new FutureTask<>(() -> { at[0] = edits; return merge(theirs); });
        App.MAIN.post(merge); String body = merge.get();
        if (!body.equals(was)) sum = write(first, body);
        for (int i = 1; i < files.length(); i++) api("DELETE", files() + "/" + files.getJSONObject(i).getString("id"), null, null);
        String s = sum;
        FutureTask<Void> done = new FutureTask<>(() -> { SharedPreferences.Editor e = App.prefs().edit().putLong("synced", Engine.now()).putString("sum", s); if (edits == at[0]) e.putBoolean("dirty", false); e.apply(); }, null);
        App.MAIN.post(done); done.get();
    }
    private static String merge(List<Core.Db> theirs) throws JSONException {
        long now = Engine.now(); Core.Db m = Engine.db; Map<String, String> map = new HashMap<>();
        for (Core.Db d : theirs) {
            m = Core.syncMerge(m, d, now, map);
            if (d.settings != null && (Set.others == null || d.setAt >= Set.at)) Set.receive(d.settings, d.setAt, true);
        }
        if (!Core.write(m, null, 0).equals(Core.write(Engine.db, null, 0))) {
            Engine.db = m; Engine.saveDb(false);
            if (map.containsKey(Engine.lastSub)) { Engine.lastSub = map.get(Engine.lastSub); App.prefs().edit().putString("subject", Engine.lastSub).apply(); }
            if (map.containsKey(Engine.sub)) Engine.sub = map.get(Engine.sub);
            Engine.sync();
        }
        JSONObject set = Set.shared(); return Core.write(m, set, set == null ? 0 : Set.at);
    }

    /* ---------- when ---------- */
    private static void begin(String m) { busy = true; message = m; paint(); }
    private static void end(String error, String ok) { busy = false; message = error == null ? ok : error; paint(); if (error == null && App.prefs().getBoolean("dirty", false)) plan(20000); }

    static void now() { if (busy || !on()) return; App.prefs().edit().putBoolean("dirty", true).apply(); begin("Syncing…"); App.work(Drive::run, e -> end(e, "Synced.")); }

    /** By itself only while the app is open. */
    static void auto() {
        if (busy || !on() || Engine.screen == null) return;
        long wait = tried + 15000 - Engine.now(); if (wait > 0 && wait <= 15000) { plan(wait); return; }
        tried = Engine.now(); busy = true; paint(); App.work(Drive::run, e -> end(e, ""));
    }
    static void plan(long ms) { App.MAIN.removeCallbacks(AUTO); App.MAIN.postDelayed(AUTO, ms); }
    static void changed() { edits++; App.prefs().edit().putBoolean("dirty", true).apply(); if (on()) plan(5000); }

    static void disconnect() {
        String t = App.prefs().getString("google", ""); forget(); message = "Disconnected. Your history stays on this phone."; paint();
        if (!t.isEmpty()) App.work(() -> Net.call("POST", REVOKE, null, "application/x-www-form-urlencoded", "token=" + URLEncoder.encode(t, "UTF-8")), e -> {});
    }
    private static void forget() { token = null; App.prefs().edit().remove("google").remove("email").remove("synced").remove("sum").remove("others").putBoolean("dirty", true).apply(); Set.load(); }
    static void wipe() {
        if (busy) return; begin("Deleting…");
        App.work(() -> { JSONArray f = list(); for (int i = 0; i < f.length(); i++) api("DELETE", files() + "/" + f.getJSONObject(i).getString("id"), null, null); }, e -> { if (e == null) forget(); end(e, "The Drive copy is deleted. Sync is off."); });
    }
}
