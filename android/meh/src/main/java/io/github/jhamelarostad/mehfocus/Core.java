package io.github.jhamelarostad.mehfocus;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;

/** Pure logic: days, streaks, import and sync. A copy of the web app's core.js, because both apps share backups and one Drive file.
    test/ checks that the two give the same answers. */
final class Core {
    static final long MIN = 60000, DAY = 86400000L, STREAK = 25 * MIN;

    private Core() {}

    /* ---- what is stored ---- */
    static final class Ses {
        String id, sid, sub = ""; long s, e, u;
        Ses(String id, String sid, long s, long e, String sub) { this.id = id; this.sid = sid; this.s = s; this.e = e; this.sub = sub; }
    }
    static final class Subj { String id, name; String color = "#7C3AED"; boolean gone; long u; }
    static final class Exam { String id, name, day; long u; }
    static final class Db {
        final List<Ses> sessions = new ArrayList<>();
        final List<Subj> subjects = new ArrayList<>();
        final List<Exam> exams = new ArrayList<>();
        final Map<String, String> notes = new HashMap<>();
        final Map<String, Long> gone = new HashMap<>(), nu = new HashMap<>();
        /** Only from a file: the other app's settings, kept as they are. */
        JSONObject settings;
        long setAt;
        Subj subject(String id) { for (Subj s : subjects) if (s.id.equals(id)) return s; return null; }
    }

    /* ---- days ---- */
    static String two(long n) { return n < 10 ? "0" + n : String.valueOf(n); }
    static String dayKey(Calendar c) {
        StringBuilder y = new StringBuilder(String.valueOf(c.get(Calendar.YEAR)));
        while (y.length() < 4) y.insert(0, '0');
        return y + "-" + two(c.get(Calendar.MONTH) + 1) + "-" + two(c.get(Calendar.DAY_OF_MONTH));
    }
    static Calendar cal(long ms) { Calendar c = new java.util.GregorianCalendar(); c.setTimeInMillis(ms); return c; }
    static String dayKey(long ms) { return dayKey(cal(ms)); }
    static Calendar keyDate(String k) { return new java.util.GregorianCalendar(Integer.parseInt(k.substring(0, 4)), Integer.parseInt(k.substring(5, 7)) - 1, Integer.parseInt(k.substring(8, 10))); }
    static String addDays(String k, int n) { Calendar c = keyDate(k); c.add(Calendar.DAY_OF_MONTH, n); return dayKey(c); }
    static int daysBetween(String a, String b) { return (int) Math.round((keyDate(b).getTimeInMillis() - keyDate(a).getTimeInMillis()) / (double) DAY); }

    static final class Day {
        long t; final Map<String, Long> by = new HashMap<>();
        void add(String sub, long ms) { t += ms; Long v = by.get(sub); by.put(sub, (v == null ? 0 : v) + ms); }
    }
    /** Adds a stretch of time, cut at every local midnight. */
    static void addTo(Map<String, Day> days, Ses x) {
        long s = x.s;
        while (s < x.e) {
            Calendar c = cal(s); String k = dayKey(c);
            Calendar next = new java.util.GregorianCalendar(c.get(Calendar.YEAR), c.get(Calendar.MONTH), c.get(Calendar.DAY_OF_MONTH));
            next.add(Calendar.DAY_OF_MONTH, 1);
            long to = Math.min(x.e, Math.max(s + 1, next.getTimeInMillis()));
            Day d = days.get(k); if (d == null) days.put(k, d = new Day());
            d.add(x.sub, to - s); s = to;
        }
    }
    static TreeMap<String, Day> buildDays(List<Ses> all) { TreeMap<String, Day> m = new TreeMap<>(); for (Ses x : all) addTo(m, x); return m; }
    static long dayT(Map<String, Day> d, String k) { Day x = d.get(k); return x == null ? 0 : x.t; }
    static boolean streakDay(Map<String, Day> d, String k) { return dayT(d, k) >= STREAK - 1000; }
    static int streak(Map<String, Day> d, String today) {
        int n = 0; String k = streakDay(d, today) ? today : addDays(today, -1);
        while (streakDay(d, k)) { n++; k = addDays(k, -1); }
        return n;
    }
    static int bestStreak(TreeMap<String, Day> d) {
        int best = 0, run = 0; String prev = null;
        for (String k : d.keySet()) if (streakDay(d, k)) { run = prev != null && addDays(prev, 1).equals(k) ? run + 1 : 1; prev = k; best = Math.max(best, run); }
        return best;
    }
    /** weekStart: 0 is Sunday. */
    static String[] weekKeys(String today, int weekStart, int offset) {
        int back = (keyDate(today).get(Calendar.DAY_OF_WEEK) - 1 - weekStart + 7) % 7;
        String[] k = new String[7];
        for (int i = 0; i < 7; i++) k[i] = addDays(today, 7 * offset - back + i);
        return k;
    }
    static String dur(long ms) { long m = (ms + 500) / MIN, h = m / 60; return h > 0 ? h + "h " + m % 60 + "m" : m + "m"; }
    static String clock(long ms, boolean up) {
        long s = ms <= 0 ? 0 : up ? ms / 1000 : (ms + 999) / 1000, h = s / 3600;
        return h > 0 ? h + ":" + two(s / 60 % 60) + ":" + two(s % 60) : two(s / 60) + ":" + two(s % 60);
    }

    /* ---- reading a file: trust nothing in it ---- */
    static String str(Object v, int n) {
        if (!(v instanceof String)) return "";
        StringBuilder b = new StringBuilder((String) v);
        for (int i = 0; i < b.length(); i++) if (b.charAt(i) < 32) b.setCharAt(i, ' ');
        int a = 0, z = b.length();
        while (a < z && blank(b.charAt(a))) a++;
        while (z > a && blank(b.charAt(z - 1))) z--;
        return b.substring(a, Math.min(z, a + n));
    }
    /* what JavaScript's trim() removes */
    private static boolean blank(char c) { return c == ' ' || c == 0xA0 || c == 0xFEFF || c == 0x1680 || c >= 0x2000 && c <= 0x200A || c == 0x2028 || c == 0x2029 || c == 0x202F || c == 0x205F || c == 0x3000; }
    static boolean isId(Object v) {
        if (!(v instanceof String)) return false;
        String s = (String) v; if (s.isEmpty() || s.length() > 40 || s.equals("__proto__")) return false;
        for (int i = 0; i < s.length(); i++) { char c = s.charAt(i); if (!(c >= 'a' && c <= 'z' || c >= 'A' && c <= 'Z' || c >= '0' && c <= '9' || c == '_' || c == '-')) return false; }
        return true;
    }
    static boolean isHex(Object v) { return v instanceof String && ((String) v).matches("#[0-9a-fA-F]{6}"); }
    static boolean isDay(Object v) { return v instanceof String && ((String) v).matches("\\d{4}-\\d{2}-\\d{2}") && dayKey(keyDate((String) v)).equals(v); }
    /** A whole number, or -1. */
    private static long num(Object v) { return v instanceof Number && !Double.isNaN(((Number) v).doubleValue()) && !Double.isInfinite(((Number) v).doubleValue()) ? ((Number) v).longValue() : -1; }

    static Db clean(JSONObject o, long now) throws JSONException {
        if (!"midfocus".equals(o.opt("app"))) throw new JSONException("not ours");
        Db d = new Db(); long soon = now + 2 * DAY; JSONArray a = o.optJSONArray("sessions");
        for (int i = 0; a != null && i < a.length(); i++) {
            JSONObject x = a.optJSONObject(i); if (x == null || !isId(x.opt("id")) || !isId(x.opt("sid"))) continue;
            long s = num(x.opt("s")), e = num(x.opt("e"));
            if (s < 900000000000L || e <= s || e - s > 7 * DAY || e > now + DAY) continue;
            Ses y = new Ses((String) x.opt("id"), (String) x.opt("sid"), s, e, isId(x.opt("sub")) ? (String) x.opt("sub") : ""); y.u = when(x, soon); d.sessions.add(y);
        }
        a = o.optJSONArray("subjects");
        for (int i = 0; a != null && i < a.length(); i++) {
            JSONObject x = a.optJSONObject(i); if (x == null || !isId(x.opt("id")) || str(x.opt("name"), 30).isEmpty()) continue;
            Subj y = new Subj(); y.id = (String) x.opt("id"); y.name = str(x.opt("name"), 30); if (isHex(x.opt("color"))) y.color = (String) x.opt("color");
            Object g = x.opt("gone"); y.gone = g instanceof Boolean ? (Boolean) g : g instanceof Number ? ((Number) g).doubleValue() != 0 : g instanceof String && !((String) g).isEmpty();
            y.u = when(x, soon); d.subjects.add(y);
        }
        a = o.optJSONArray("exams");
        for (int i = 0; a != null && i < a.length(); i++) {
            JSONObject x = a.optJSONObject(i); if (x == null || !isId(x.opt("id")) || str(x.opt("name"), 40).isEmpty() || !isDay(x.opt("day"))) continue;
            Exam y = new Exam(); y.id = (String) x.opt("id"); y.name = str(x.opt("name"), 40); y.day = (String) x.opt("day"); y.u = when(x, soon); d.exams.add(y);
        }
        JSONObject n = o.optJSONObject("notes");
        if (n != null) for (Iterator<String> i = n.keys(); i.hasNext(); ) { String k = i.next(), v = str(n.opt(k), 140); if (isId(k) && !v.isEmpty()) d.notes.put(k, v); }
        times(o.optJSONObject("gone"), d.gone, soon); times(o.optJSONObject("nu"), d.nu, soon);
        d.settings = o.optJSONObject("settings");
        long at = num(o.opt("setAt")); d.setAt = at > 0 && at <= now + DAY ? at : 0;
        return d;
    }
    private static long when(JSONObject x, long max) { long u = num(x.opt("u")); return u > 0 && u <= max ? u : 0; }
    private static void times(JSONObject o, Map<String, Long> to, long max) {
        if (o != null) for (Iterator<String> i = o.keys(); i.hasNext(); ) { String k = i.next(); long v = num(o.opt(k)); if (isId(k) && v > 0 && v <= max) to.put(k, v); }
    }

    /* ---- writing: the same text the web app would write, so neither app thinks the other changed something ---- */
    static void quote(StringBuilder b, String s) {
        b.append('"');
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            boolean lone = Character.isHighSurrogate(c) ? i + 1 >= s.length() || !Character.isLowSurrogate(s.charAt(i + 1)) : Character.isLowSurrogate(c) && (i == 0 || !Character.isHighSurrogate(s.charAt(i - 1)));
            if (c == '"' || c == '\\') b.append('\\').append(c);
            else if (c == '\n') b.append("\\n"); else if (c == '\r') b.append("\\r"); else if (c == '\t') b.append("\\t"); else if (c == '\b') b.append("\\b"); else if (c == '\f') b.append("\\f");
            else if (c < 32 || lone) { String h = Integer.toHexString(c); b.append("\\u"); for (int j = h.length(); j < 4; j++) b.append('0'); b.append(h); }
            else b.append(c);
        }
        b.append('"');
    }
    static String json(Ses x) {
        StringBuilder b = new StringBuilder(); quote(b.append("{\"id\":"), x.id); quote(b.append(",\"sid\":"), x.sid);
        b.append(",\"s\":").append(x.s).append(",\"e\":").append(x.e); quote(b.append(",\"sub\":"), x.sub); if (x.u > 0) b.append(",\"u\":").append(x.u); return b.append('}').toString();
    }
    static String json(Subj x) {
        StringBuilder b = new StringBuilder(); quote(b.append("{\"id\":"), x.id); quote(b.append(",\"name\":"), x.name); quote(b.append(",\"color\":"), x.color);
        if (x.gone) b.append(",\"gone\":1"); if (x.u > 0) b.append(",\"u\":").append(x.u); return b.append('}').toString();
    }
    static String json(Exam x) {
        StringBuilder b = new StringBuilder(); quote(b.append("{\"id\":"), x.id); quote(b.append(",\"name\":"), x.name); quote(b.append(",\"day\":"), x.day);
        if (x.u > 0) b.append(",\"u\":").append(x.u); return b.append('}').toString();
    }
    /** Sorted keys, no spaces: canon() in core.js. */
    static void canon(StringBuilder b, Object v) {
        if (v == null || v == JSONObject.NULL) b.append("null");
        else if (v instanceof JSONObject) {
            JSONObject o = (JSONObject) v; TreeSet<String> keys = new TreeSet<>(); for (Iterator<String> i = o.keys(); i.hasNext(); ) keys.add(i.next());
            b.append('{'); boolean first = true;
            for (String k : keys) { if (!first) b.append(','); first = false; quote(b, k); b.append(':'); canon(b, o.opt(k)); }
            b.append('}');
        } else if (v instanceof JSONArray) {
            JSONArray a = (JSONArray) v; b.append('[');
            for (int i = 0; i < a.length(); i++) { if (i > 0) b.append(','); canon(b, a.opt(i)); }
            b.append(']');
        } else if (v instanceof Number) { double d = ((Number) v).doubleValue(); if (d == Math.rint(d) && Math.abs(d) < 1e15) b.append((long) d); else b.append(d); }
        else if (v instanceof Boolean) b.append(v); else quote(b, String.valueOf(v));
    }
    private static void comma(StringBuilder b) { char c = b.charAt(b.length() - 1); if (c != '[' && c != '{') b.append(','); }
    private static void map(StringBuilder b, Map<String, ?> m) {
        b.append('{');
        for (Map.Entry<String, ?> e : new TreeMap<>(m).entrySet()) { comma(b); quote(b, e.getKey()); b.append(':'); if (e.getValue() instanceof String) quote(b, (String) e.getValue()); else b.append(e.getValue()); }
        b.append('}');
    }
    /** The whole file, written straight out: old phones shouldn't build a second copy of everything just to save it. */
    static String write(Db d, JSONObject settings, long setAt) {
        StringBuilder b = new StringBuilder(256 + 130 * d.sessions.size()).append("{\"app\":\"midfocus\",\"exams\":[");
        for (Exam x : d.exams) { comma(b); quote(b.append("{\"day\":"), x.day); quote(b.append(",\"id\":"), x.id); quote(b.append(",\"name\":"), x.name); end(b, x.u); }
        map(b.append("],\"gone\":"), d.gone); map(b.append(",\"notes\":"), d.notes); map(b.append(",\"nu\":"), d.nu);
        b.append(",\"sessions\":[");
        for (Ses x : d.sessions) { comma(b); b.append("{\"e\":").append(x.e); quote(b.append(",\"id\":"), x.id); b.append(",\"s\":").append(x.s); quote(b.append(",\"sid\":"), x.sid); quote(b.append(",\"sub\":"), x.sub); end(b, x.u); }
        b.append("],\"setAt\":").append(setAt); canon(b.append(",\"settings\":"), settings);
        b.append(",\"subjects\":[");
        for (Subj x : d.subjects) { comma(b); quote(b.append("{\"color\":"), x.color); if (x.gone) b.append(",\"gone\":1"); quote(b.append(",\"id\":"), x.id); quote(b.append(",\"name\":"), x.name); end(b, x.u); }
        return b.append("],\"v\":1}").toString();
    }
    private static void end(StringBuilder b, long u) { if (u > 0) b.append(",\"u\":").append(u); b.append('}'); }

    /* ---- putting two histories together ---- */
    /** Backup import. What is already on the device wins; the file only adds. */
    static void merge(Db have, Db add, long now) {
        Map<String, String> map = new HashMap<>();
        for (Subj s : add.subjects) {
            if (have.subject(s.id) != null) continue;
            Subj same = null; for (Subj x : have.subjects) if (lower(x.name).equals(lower(s.name))) { same = x; break; }
            if (same != null) map.put(s.id, same.id); else have.subjects.add(s);
        }
        Set<String> ids = new HashSet<>(); for (Ses x : have.sessions) ids.add(x.id);
        for (Ses x : add.sessions) { if (!ids.add(x.id)) continue; String sub = map.containsKey(x.sub) ? map.get(x.sub) : x.sub; x.sub = have.subject(sub) == null ? "" : sub; have.sessions.add(x); }
        Collections.sort(have.sessions, (a, b) -> Long.compare(a.s, b.s));
        ids.clear(); for (Exam x : have.exams) ids.add(x.id);
        for (Exam x : add.exams) if (ids.add(x.id)) have.exams.add(x);
        for (Map.Entry<String, String> e : add.notes.entrySet()) if (!have.notes.containsKey(e.getKey())) { have.notes.put(e.getKey(), e.getValue()); have.nu.put(e.getKey(), now); }
        for (Ses x : have.sessions) if (have.gone.remove(x.id) != null) x.u = now;
        for (Exam x : have.exams) if (have.gone.remove(x.id) != null) x.u = now;
        for (Subj x : have.subjects) if (have.gone.remove(x.id) != null) x.u = now;
    }
    static String lower(String s) { return s.toLowerCase(java.util.Locale.ROOT); }

    private static boolean alive(Map<String, Long> gone, String id, long u) { Long g = gone.get(id); return g == null || g < u; }
    /** For every item the newer version wins, and a deletion beats anything older. map gets the subjects that became one. */
    static Db syncMerge(Db a, Db b, long now, Map<String, String> map) {
        Db r = new Db(); long old = now - 400 * DAY;
        for (Db o : new Db[] { a, b }) for (Map.Entry<String, Long> e : o.gone.entrySet()) if (e.getValue() > old) { Long h = r.gone.get(e.getKey()); r.gone.put(e.getKey(), Math.max(h == null ? 0 : h, e.getValue())); }

        Map<String, Subj> subs = new HashMap<>();
        for (Db o : new Db[] { a, b }) for (Subj x : o.subjects) { Subj h = subs.get(x.id); if (h == null || x.u > h.u || x.u == h.u && json(x).compareTo(json(h)) > 0) subs.put(x.id, x); }
        Map<String, Subj> byName = new HashMap<>();
        for (Subj s : new TreeMap<>(subs).values()) {
            if (!alive(r.gone, s.id, s.u)) continue;
            Subj h = byName.get(lower(s.name));
            if (h != null) { map.put(s.id, h.id); if (!s.gone) h.gone = false; continue; }
            Subj c = new Subj(); c.id = s.id; c.name = s.name; c.color = s.color; c.gone = s.gone; c.u = s.u; byName.put(lower(s.name), c); r.subjects.add(c);
        }

        Map<String, Ses> ses = new HashMap<>();
        for (Db o : new Db[] { a, b }) for (Ses x : o.sessions) { Ses h = ses.get(x.id); if (h == null || x.u > h.u || x.u == h.u && json(x).compareTo(json(h)) > 0) ses.put(x.id, x); }
        for (Ses x : ses.values()) if (alive(r.gone, x.id, x.u)) { Ses c = new Ses(x.id, x.sid, x.s, x.e, map.containsKey(x.sub) ? map.get(x.sub) : x.sub); c.u = x.u; r.sessions.add(c); }
        Collections.sort(r.sessions, (x, y) -> x.s != y.s ? Long.compare(x.s, y.s) : x.id.compareTo(y.id));

        TreeMap<String, Exam> ex = new TreeMap<>();
        for (Db o : new Db[] { a, b }) for (Exam x : o.exams) { Exam h = ex.get(x.id); if (h == null || x.u > h.u || x.u == h.u && json(x).compareTo(json(h)) > 0) ex.put(x.id, x); }
        for (Exam x : ex.values()) if (alive(r.gone, x.id, x.u)) r.exams.add(x);

        Set<String> keys = new HashSet<>(); for (Db o : new Db[] { a, b }) { keys.addAll(o.notes.keySet()); keys.addAll(o.nu.keySet()); }
        for (String k : keys) {
            long x = a.nu.containsKey(k) ? a.nu.get(k) : 0, y = b.nu.containsKey(k) ? b.nu.get(k) : 0;
            String p = a.notes.get(k), q = b.notes.get(k), v = x > y ? p : y > x ? q : (p == null ? "" : p).compareTo(q == null ? "" : q) >= 0 ? p : q;
            if (v != null) r.notes.put(k, v); if (Math.max(x, y) > old) r.nu.put(k, Math.max(x, y));
        }
        return r;
    }
}
