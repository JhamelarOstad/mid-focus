package io.github.jhamelarostad.mehfocus;

import android.content.SharedPreferences;
import android.util.AtomicFile;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.Charset;
import java.util.TreeMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** The timer and the history. Everything is worked out from saved start times, never by counting ticks, so it stays right
    when the app is closed or the phone restarts. Main thread only. The same rules as the web app. */
final class Engine {
    static final Charset UTF8 = Charset.forName("UTF-8");
    static final String FOCUS = "focus", SHORT = "short", LONG = "long";

    /* ---- the timer ---- */
    static boolean watch, run;
    static String phase = FOCUS, sid = "", sub = "";
    static long at, acc, len;
    static int cyc, n;

    static Core.Db db = new Core.Db();
    static TreeMap<String, Core.Day> days = new TreeMap<>();
    static String lastSub = "";

    /** The open screen, if there is one. */
    interface Screen { void refresh(); void finished(String sid, boolean away); void breakOver(boolean away); void say(String s); void friends(); }
    static Screen screen;

    private Engine() {}

    /* ---------- loading and saving ---------- */
    private static final ExecutorService DISK = Executors.newSingleThreadExecutor();
    private static AtomicFile file() { return new AtomicFile(new File(App.it.getFilesDir(), "history.json")); }

    static void load() {
        Set.load();
        AtomicFile f = file();
        if (f.getBaseFile().exists() || new File(f.getBaseFile().getPath() + ".bak").exists()) {
            try { db = Core.clean(new JSONObject(new String(f.readFully(), UTF8)), Long.MAX_VALUE / 2); }
            catch (IOException | JSONException e) {
                /* Never write over a history that can't be read: put it aside. */
                f.getBaseFile().renameTo(new File(App.it.getFilesDir(), "history-damaged-" + System.currentTimeMillis() + ".json")); db = new Core.Db();
            }
        }
        db.settings = null; days = Core.buildDays(db.sessions);
        SharedPreferences p = App.prefs(); lastSub = p.getString("subject", "");
        try {
            JSONObject t = new JSONObject(p.getString("timer", ""));
            watch = t.getBoolean("watch"); run = t.getBoolean("run"); phase = t.getString("phase"); sid = t.getString("sid"); sub = t.getString("sub");
            at = t.getLong("at"); acc = t.getLong("acc"); len = t.getLong("len"); cyc = t.getInt("cyc"); n = t.getInt("n");
        } catch (JSONException e) { fresh(false, FOCUS, 0); }
    }

    static void saveTimer() {
        try {
            App.prefs().edit().putString("timer", new JSONObject().put("watch", watch).put("run", run).put("phase", phase).put("sid", sid).put("sub", sub)
                    .put("at", at).put("acc", acc).put("len", len).put("cyc", cyc).put("n", n).toString()).apply();
        } catch (JSONException e) { throw new IllegalStateException(e); }
    }

    /** After every change to the history. The text is made here, the slow writing happens elsewhere, in order. */
    static void saveDb(boolean mine) {
        days = Core.buildDays(db.sessions);
        String text = Core.write(db, null, 0);
        DISK.execute(() -> {
            AtomicFile f = file(); FileOutputStream o = null;
            try { o = f.startWrite(); o.write(text.getBytes(UTF8)); f.finishWrite(o); }
            catch (IOException e) { if (o != null) f.failWrite(o); App.MAIN.post(() -> { if (screen != null) screen.say("Couldn’t save. Is your phone’s storage full?"); }); }
        });
        if (mine) Drive.changed();
        Friends.plan(6000);
    }
    static void erase() {
        Friends.forget(); Tube.forget(); db = new Core.Db(); App.prefs().edit().clear().apply(); lastSub = ""; Set.load(); fresh(false, FOCUS, 0); saveTimer(); saveDb(false); sync();
    }

    /* ---------- reading the timer ---------- */
    static long now() { return System.currentTimeMillis(); }
    static String newId() { StringBuilder b = new StringBuilder(Long.toString(now(), 36)); java.util.Random r = new java.util.Random(); for (int i = 0; i < 5; i++) b.append(Character.forDigit(r.nextInt(36), 36)); return b.toString(); }
    static boolean idle() { return !run && acc == 0; }
    static long elapsed(long now) { long v = acc + (run ? Math.max(0, now - at) : 0); return watch ? v : Math.min(v, len); }
    static long endAt() { return run && !watch ? at + len - acc : Long.MAX_VALUE; }
    static String face(long now) { return watch ? Core.clock(elapsed(now), true) : Core.clock(len - elapsed(now), false); }
    static long length(String ph) { return (ph.equals(FOCUS) ? Set.focus : ph.equals(SHORT) ? Set.brk : Set.lng) * Core.MIN; }
    static String phaseName() { return watch ? "Stopwatch" : phase.equals(FOCUS) ? "Focus" : phase.equals(SHORT) ? "Break" : "Long break"; }
    static String subName(String id) { Core.Subj s = db.subject(id); return s == null ? "No subject" : s.name; }

    /** The piece being studied right now, as a session. */
    static Core.Ses live(long now) {
        if (!run || !phase.equals(FOCUS)) return null;
        long e = Math.min(now, endAt()); return e > at ? new Core.Ses(sid + "-" + n, sid, at, e, sub) : null;
    }
    /** Saved days with the running piece on top. */
    static TreeMap<String, Core.Day> allDays(long now) {
        Core.Ses l = live(now); if (l == null) return days;
        TreeMap<String, Core.Day> add = new TreeMap<>(), out = new TreeMap<>(days); Core.addTo(add, l);
        for (java.util.Map.Entry<String, Core.Day> e : add.entrySet()) {
            Core.Day d = new Core.Day(), was = days.get(e.getKey());
            for (Core.Day x : new Core.Day[] { was, e.getValue() }) if (x != null) for (java.util.Map.Entry<String, Long> y : x.by.entrySet()) d.add(y.getKey(), y.getValue());
            out.put(e.getKey(), d);
        }
        return out;
    }
    static long sidMs(String id) { long t = 0; for (Core.Ses x : db.sessions) if (x.sid.equals(id)) t += x.e - x.s; return t; }

    /* ---------- actions ---------- */
    private static void fresh(boolean w, String ph, int c) {
        watch = w; phase = w ? FOCUS : ph; run = false; at = 0; acc = 0; len = w ? 0 : length(phase); cyc = c; sid = newId(); n = 0; sub = lastSub;
    }
    private static void stopAt(long now) {
        if (!run) return;
        Core.Ses s = live(now); acc = elapsed(now); run = false; at = 0; n++;
        if (s != null) { boolean have = false; for (Core.Ses x : db.sessions) if (x.id.equals(s.id)) { have = true; break; } if (!have) { db.sessions.add(s); saveDb(true); } }
    }
    static void start() {
        if (run) return;
        Ringer.stop();
        if (idle() && !watch) len = length(phase);
        run = true; at = now(); sync();
    }
    static void pause() { if (run) { if (now() >= endAt()) { tick(); return; } stopAt(now()); sync(); } }

    static String[] next() {
        if (phase.equals(FOCUS)) return new String[] { cyc + 1 >= Set.cycles ? LONG : SHORT, String.valueOf(cyc + 1) };
        return new String[] { FOCUS, String.valueOf(phase.equals(LONG) || cyc >= Set.cycles ? 0 : cyc) };
    }
    /** Stop early. Time already studied is kept if it is at least a minute. Gives back the session, or null. */
    static String stopEarly(boolean skip) {
        boolean was = phase.equals(FOCUS); Ringer.stop();
        stopAt(now());
        String id = sid; long ms = was ? sidMs(id) : 0;
        if (ms > 0 && ms < Core.MIN) drop(id);
        if (skip && !watch) { String[] x = next(); fresh(false, x[0], Integer.parseInt(x[1])); } else fresh(watch, phase, cyc);
        sync();
        return ms >= Core.MIN ? id : null;
    }
    static void drop(String id) {
        for (java.util.Iterator<Core.Ses> i = db.sessions.iterator(); i.hasNext(); ) { Core.Ses x = i.next(); if (x.sid.equals(id)) { db.gone.put(x.id, now()); i.remove(); } }
        if (db.notes.remove(id) != null) db.nu.put(id, now());
        saveDb(true);
    }
    static void note(String id, String v) {
        v = Core.str(v, 140); String was = db.notes.get(id); if (v.equals(was == null ? "" : was)) return;
        if (v.isEmpty()) db.notes.remove(id); else db.notes.put(id, v); db.nu.put(id, now()); saveDb(true);
    }
    static void mode(boolean w) { if (w == watch) return; if (!idle()) stopEarly(false); fresh(w, FOCUS, 0); sync(); }
    static void subject(String id) {
        lastSub = id; App.prefs().edit().putString("subject", id).apply();
        if (!sub.equals(id)) { if (run && phase.equals(FOCUS)) { long t = now(); if (t >= endAt()) { tick(); return; } stopAt(t); run = true; at = t; } sub = id; }
        sync();
    }
    static void settingsChanged() { if (idle() && !watch) len = length(phase); sync(); }

    /** Call any time: finishes a round whose end has passed. */
    static void tick() { if (run && now() >= endAt()) complete(); }

    /** The countdown reached zero, maybe while the phone was off. */
    private static void complete() {
        long end = endAt(); boolean away = now() - end > 90000, focus = phase.equals(FOCUS), wasLong = phase.equals(LONG); String id = sid;
        stopAt(end);
        String[] x = next(); fresh(false, x[0], Integer.parseInt(x[1]));
        /* Never start a focus by itself while nobody is there, or after the long break: that would count time nobody studied. */
        boolean auto = phase.equals(FOCUS) ? Set.autoFocus && !away && !wasLong : Set.autoBreak;
        if (!away) Ringer.play(Set.ring, Set.vol, Set.vibrate);
        if (auto) { run = true; at = end; if (now() >= endAt()) { complete(); return; } }
        sync();
        String text = focus ? "Focus done." : auto ? "Break’s over. Focus started." : "Break’s over.";
        if (screen == null) { if (!away) TimerService.alert(text, auto ? phaseName() + " until " + time(endAt()) : "Open the app to go on."); if (!auto && focus) App.prefs().edit().putString("finished", id).apply(); }
        else if (auto) screen.say(text);
        else if (focus) screen.finished(id, away); else screen.breakOver(away);
    }
    static String time(long ms) { return android.text.format.DateFormat.getTimeFormat(App.it).format(new java.util.Date(ms)); }

    /** After every action: save, set the alarm, show it. */
    static void sync() { saveTimer(); TimerService.alarm(); TimerService.refresh(); Tube.plan(); if (screen != null) screen.refresh(); }
}
