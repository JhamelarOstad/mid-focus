package io.github.jhamelarostad.mehfocus;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.util.UUID;

/** Brings a MarvelTubes clock to where the app's timer is. The clock counts by itself, so this only looks and corrects.
    The clock's commands were read from its own control page. The maker doesn't document them, so nothing here trusts a command
    to have worked: every step looks at the clock again. No Android in this file, so it can be tested on a computer.
    The same as in Mid Focus (android/app): change both. */
final class TubeSync {
    /** Java has one of these, but Android 6 doesn't. */
    interface Asks { boolean yes(); }
    interface Http { JSONObject call(String method, String path, JSONObject body, String revision) throws IOException, JSONException; }
    /** The clock answered, but said no. */
    static final class Refused extends IOException { final String code; Refused(String code, String m) { super(m); this.code = code; } }

    static final String OK = "In step with your timer.", LATER = "The clock joins at the next focus or break.", STUCK = "The clock didn’t follow. It tries again at the next focus or break.",
            LONG = "The clock can’t show these lengths. It goes up to 120 minutes and 8 cycles.";
    private static final int FRESH = 20000, NEAR = 8000, ENDING = 3000;

    private final Http http;
    private final Asks old; /* true once the timer has changed again */
    private JSONObject all, pomo;

    TubeSync(Http http, Asks old) { this.http = http; this.old = old; }

    /** want: {run, at, left, len, stage, plan:[minutes]}. Returns what to tell the person, or null when a newer plan took over. */
    String follow(JSONObject want, boolean show) throws IOException, JSONException, InterruptedException {
        JSONArray plan = want.getJSONArray("plan");
        if (plan.length() > 16) return LONG;
        for (int i = 0; i < plan.length(); i++) if (plan.getInt(i) > 120) return LONG;
        boolean run = want.getBoolean("run");
        int stage = want.getInt("stage"), puts = 0;
        for (int i = 0; i < 40; i++) {
            if (old.yes()) return null;
            look();
            long left = run ? want.getLong("at") - System.currentTimeMillis() : want.getLong("left"), has = pomo.optLong("remaining_ms");
            boolean fresh = want.getLong("len") - left < FRESH;
            String s = pomo.optString("state", "ready");
            boolean ready = s.equals("ready"), runs = s.equals("running");
            int at = pomo.optInt("stage_index");
            if (!plan.toString().equals(String.valueOf(pomo.optJSONArray("stage_minutes")))) {
                if (!fresh) return LATER;
                if (!ready) { act("reset"); continue; } /* the clock only takes new lengths while nothing runs */
                if (puts++ > 1) return STUCK;
                put(plan);
                continue;
            }
            if (at == stage && (ready ? fresh : Math.abs(has - left) <= NEAR)) {
                if (run != runs) { act(!run ? "pause" : ready ? "start" : "resume"); continue; }
                if (run && show && !all.getJSONObject("status").optString("active_mode").equals("pomodoro"))
                    try { http.call("PATCH", "/api/v1/display", new JSONObject().put("active_mode", "pomodoro"), all.optString("config_revision")); } catch (Refused e) { /* it counts, only out of sight */ }
                return OK;
            }
            /* The clock is a moment behind and about to move on by itself. Skipping now could skip twice. */
            if (runs && has < ENDING) { Thread.sleep(has + 700); continue; }
            /* The clock can't be set to the middle of a stage. */
            if (!fresh) return LATER;
            if (at >= stage) act("reset");
            else try { act("skip"); } catch (Refused e) { if (runs) throw e; act(ready ? "start" : "resume"); }
        }
        return STUCK;
    }

    /** The round is over or was given up: stop the clock's countdown and let it show the time again. */
    void release() throws IOException, JSONException, InterruptedException {
        look();
        if (!pomo.optString("state", "ready").equals("ready")) { act("reset"); look(); }
        if (all.getJSONObject("status").optString("active_mode").equals("pomodoro")) act("exit");
    }

    /** Reads the clock. Throws when whatever answers isn't one. */
    JSONObject look() throws IOException, JSONException {
        all = http.call("GET", "/api/v1/bootstrap", null, null);
        JSONObject st = all.optJSONObject("status");
        pomo = st == null ? null : st.optJSONObject("pomodoro");
        if (pomo == null) throw new Refused("NOT_A_CLOCK", "That isn’t a MarvelTubes clock with a Pomodoro.");
        return all;
    }

    private void act(String action) throws IOException, JSONException, InterruptedException {
        http.call("POST", "/api/v1/pomodoro/actions", id().put("action", action), null);
        Thread.sleep(300);
    }

    /** Changes only the lengths. Its sounds and volume go back as they were. */
    private void put(JSONArray plan) throws IOException, JSONException {
        JSONObject b = new JSONObject().put("stage_minutes", plan);
        for (String k : new String[] { "focus", "short_break", "long_break", "complete" }) b.put(k + "_ringtone_id", pomo.optString(k + "_ringtone_id", pomo.optString("focus_ringtone_id", "p1")));
        b.put("volume", pomo.optString("volume", "medium"));
        try { http.call("PUT", "/api/v1/pomodoro/plan", b, all.optString("config_revision")); }
        catch (Refused e) { if (!e.code.equals("REVISION_CONFLICT")) throw e; }
    }

    private static JSONObject id() throws JSONException { return new JSONObject().put("command_id", UUID.randomUUID().toString()); }
}
