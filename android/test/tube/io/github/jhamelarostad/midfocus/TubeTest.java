package io.github.jhamelarostad.midfocus;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

/** Checks TubeSync against a pretend clock. How the real one behaves after a skip or at the end of a stage isn't documented, so every likely way is tried.
    javac -cp json.jar:… and java, see android/test/tube.sh */
public class TubeTest {
    /** auto: goes on by itself at the end of a stage. skipRuns: a skip leaves it counting. startShows: starting also brings up the Pomodoro screen. */
    static final class Clock implements TubeSync.Http {
        final boolean auto, skipRuns, startShows, skipOnlyRunning;
        String state = "ready", mode = "time"; int stage, rev = 1; long end, left; JSONArray plan = new JSONArray("[25,5,25,5,25,5,25,15]");
        final List<String> log = new ArrayList<>(); boolean dead;
        Clock(int k) { auto = (k & 1) == 0; skipRuns = (k & 2) == 0; startShows = (k & 4) == 0; skipOnlyRunning = (k & 8) != 0; left = full(); }
        long full() { return plan.getInt(stage) * 60000L; }
        void go(int s, boolean run) { stage = s % plan.length(); left = full(); state = run ? "running" : "ready"; end = System.currentTimeMillis() + left; }
        void at(int s, String st, long ms) { stage = s; state = st; left = ms; end = System.currentTimeMillis() + ms; }
        void step() { if (state.equals("running") && System.currentTimeMillis() >= end) go(stage + 1, auto); }
        long has() { return state.equals("running") ? end - System.currentTimeMillis() : left; }
        @Override public JSONObject call(String m, String p, JSONObject b, String r) throws IOException {
            if (dead) throw new IOException("gone");
            step();
            if (p.endsWith("/bootstrap")) return new JSONObject().put("config_revision", "" + rev).put("status", new JSONObject().put("active_mode", mode).put("pomodoro",
                    new JSONObject().put("state", state).put("stage_index", stage).put("remaining_ms", has()).put("stage_minutes", new JSONArray(plan.toString())).put("focus_ringtone_id", "p2").put("volume", "low")));
            if (!m.equals("POST") && !("" + rev).equals(r)) throw new TubeSync.Refused("REVISION_CONFLICT", "old");
            if (p.endsWith("/plan")) {
                if (!state.equals("ready")) throw new TubeSync.Refused("INVALID_STATE", "busy");
                if (!b.getString("focus_ringtone_id").equals("p2") || !b.getString("volume").equals("low")) throw new RuntimeException("sounds changed");
                plan = new JSONArray(b.getJSONArray("stage_minutes").toString()); rev++; stage = 0; left = full(); log.add("plan"); return new JSONObject();
            }
            if (p.endsWith("/display")) { if (b.length() != 1) throw new TubeSync.Refused("INVALID_ARGUMENT", "extra"); mode = b.getString("active_mode"); rev++; log.add("show"); return new JSONObject(); }
            String a = b.getString("action"); log.add(a);
            switch (a) {
                case "start" -> { need("ready"); state = "running"; end = System.currentTimeMillis() + left; if (startShows) mode = "pomodoro"; }
                case "pause" -> { need("running"); left = has(); state = "paused"; }
                case "resume" -> { need("paused"); end = System.currentTimeMillis() + left; state = "running"; }
                case "reset" -> go(0, false);
                case "skip" -> { if (skipOnlyRunning) need("running"); go(stage + 1, skipRuns); }
                case "exit" -> mode = "time";
                default -> throw new TubeSync.Refused("INVALID_ARGUMENT", a);
            }
            return new JSONObject();
        }
        void need(String s) throws IOException { if (!state.equals(s)) throw new TubeSync.Refused("INVALID_STATE", state); }
    }

    static int bad;
    static void is(String name, boolean ok, Clock c) { if (!ok) { bad++; System.out.println("FAIL " + name + " " + c.state + " stage " + c.stage + " left " + c.has() + " " + c.mode + " " + c.log); } }
    static final String P = "[25,5,25,5,25,5,25,15]", Q = "[50,10,50,20]";
    static JSONObject want(boolean run, int stage, double lenMin, double leftMin, String plan) {
        long left = (long) (leftMin * 60000);
        return new JSONObject().put("run", run).put("at", run ? System.currentTimeMillis() + left : 0).put("left", run ? 0 : left).put("len", (long) (lenMin * 60000)).put("stage", stage).put("plan", new JSONArray(plan));
    }
    static String follow(Clock c, JSONObject w) throws Exception { c.log.clear(); return new TubeSync(c, () -> false).follow(w, true); }
    static boolean on(Clock c, int stage, String state, double min) { c.step(); return c.stage == stage && c.state.equals(state) && Math.abs(c.has() - min * 60000) < 9000; }

    public static void main(String[] x) throws Exception {
        for (int k = 0; k < 16; k++) {
            Clock c = new Clock(k); String r, n = "way " + k + ": ";
            r = follow(c, want(true, 0, 25, 25, P)); is(n + "start", TubeSync.OK.equals(r) && on(c, 0, "running", 25) && c.mode.equals("pomodoro"), c);
            r = follow(c, want(true, 0, 25, 24.99, P)); is(n + "again does nothing", c.log.isEmpty(), c);
            c.at(0, "running", 600000); r = follow(c, want(false, 0, 25, 10, P)); is(n + "pause", TubeSync.OK.equals(r) && on(c, 0, "paused", 10), c);
            r = follow(c, want(true, 0, 25, 10, P)); is(n + "resume", TubeSync.OK.equals(r) && on(c, 0, "running", 10), c);
            r = follow(c, want(false, 1, 5, 5, P)); is(n + "skip to a waiting break", TubeSync.OK.equals(r) && on(c, 1, c.state, 5) && !c.state.equals("running"), c);
            r = follow(c, want(true, 1, 5, 5, P)); is(n + "start the break", TubeSync.OK.equals(r) && on(c, 1, "running", 5), c);
            /* the app is a moment ahead at the end of a stage */
            c.at(1, "running", 900); r = follow(c, want(true, 2, 25, 25, P)); is(n + "no double skip", TubeSync.OK.equals(r) && on(c, 2, "running", 25) && !c.log.contains("skip"), c);
            c.at(2, "running", 5000); r = follow(c, want(true, 3, 5, 5, P)); is(n + "clock 5 seconds late", TubeSync.OK.equals(r) && on(c, 3, "running", 5), c);
            /* reset of the running stage in the app */
            c.at(4, "running", 700000); r = follow(c, want(false, 4, 25, 25, P)); is(n + "back to the start of a stage", TubeSync.OK.equals(r) && on(c, 4, c.state, 25) && !c.state.equals("running"), c);
            /* someone changed the clock by hand in the middle */
            c.at(1, "running", 100000); r = follow(c, want(true, 0, 25, 12, P)); is(n + "waits for the next stage", TubeSync.LATER.equals(r) && c.log.isEmpty(), c);
            r = follow(c, want(true, 7, 15, 15, P)); is(n + "joins at the long break", TubeSync.OK.equals(r) && on(c, 7, "running", 15), c);
            r = follow(c, want(true, 0, 50, 50, Q)); is(n + "new lengths", TubeSync.OK.equals(r) && c.plan.toString().equals(Q) && on(c, 0, "running", 50), c);
            c.at(3, "running", 100); c.log.clear(); new TubeSync(c, () -> false).release(); is(n + "free again", c.state.equals("ready") && c.stage == 0 && c.mode.equals("time"), c);
            r = follow(c, want(true, 0, 150, 150, "[150,10]")); is(n + "too long", TubeSync.LONG.equals(r) && c.log.isEmpty(), c);
        }
        Clock c = new Clock(0); is("newer plan wins", new TubeSync(c, () -> true).follow(want(true, 0, 25, 25, P), true) == null && c.log.isEmpty(), c);
        c.dead = true; try { follow(c, want(true, 0, 25, 25, P)); is("dead clock", false, c); } catch (IOException e) { /* right */ }
        System.out.println(bad == 0 ? "all good" : bad + " failed"); System.exit(bad == 0 ? 0 : 1);
    }
}
