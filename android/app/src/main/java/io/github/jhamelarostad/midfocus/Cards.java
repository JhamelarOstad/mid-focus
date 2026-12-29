package io.github.jhamelarostad.midfocus;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.net.Uri;
import android.os.PowerManager;
import android.service.notification.StatusBarNotification;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.List;

/** Alarms and reminders from the Clock tab. The page hands over what comes next; from then on they ring without it.
    An item is {kind: alarm or rem, id, at, text}, with t ("07:00") and days for an alarm and rep (day or week) for a repeating reminder. */
final class Cards {
    private static final long LATE = 10 * 60000, MIN = 60000;
    private static final int NOTE = 3;
    static final String CHANNEL = "cards";

    private Cards() {}

    private static JSONArray array(String key) { try { return new JSONArray(App.prefs().getString(key, "[]")); } catch (JSONException e) { return new JSONArray(); } }
    private static void save(String key, JSONArray a) { App.prefs().edit().putString(key, a.toString()).apply(); }

    /** What rings from now on: {list, ids}. ids are all cards that still exist, so what belongs to a deleted one goes too. */
    static synchronized void set(String json) {
        JSONArray list, ids;
        try { JSONObject o = new JSONObject(json); list = o.getJSONArray("list"); ids = o.getJSONArray("ids"); } catch (JSONException e) { return; }
        fire(); /* something may be due this very moment, and the new list no longer has it */
        List<String> there = new ArrayList<>();
        for (int i = 0; i < ids.length(); i++) there.add(ids.optString(i));
        JSONArray later = array("cardsLater"), keep = new JSONArray();
        for (int i = 0; i < later.length(); i++) { JSONObject x = later.optJSONObject(i); if (x != null && (x.optString("id").isEmpty() || there.contains(x.optString("id")))) keep.put(x); }
        save("cardsLater", keep);
        save("cards", list);
        for (StatusBarNotification n : manager().getActiveNotifications()) if (n.getId() == NOTE && n.getTag() != null && n.getTag().startsWith("id:") && !there.contains(n.getTag().substring(3))) manager().cancel(n.getTag(), NOTE);
        schedule();
    }

    /** Rings what is due, moves repeating ones on, and sets the phone's alarm for the next. Safe to call at any time. */
    static synchronized void fire() {
        long now = System.currentTimeMillis();
        JSONArray due = new JSONArray(), rung = array("cardsRung");
        boolean moved = false;
        for (String key : new String[] { "cards", "cardsLater" }) {
            JSONArray in = array(key), out = new JSONArray();
            for (int i = 0; i < in.length(); i++) {
                JSONObject x = in.optJSONObject(i);
                if (x == null) continue;
                long at = x.optLong("at");
                if (at > now) { out.put(x); continue; }
                moved = true;
                try {
                    if (now - at <= LATE) { due.put(new JSONObject(x.toString())); if (key.equals("cards")) rung.put(new JSONObject().put("kind", x.optString("kind")).put("id", x.optString("id")).put("at", at)); }
                    long next = key.equals("cards") ? next(x, now) : 0;
                    if (next > now) out.put(x.put("at", next));
                } catch (JSONException e) { /* plain values only */ }
            }
            if (moved) save(key, out);
        }
        if (!moved) return;
        while (rung.length() > 200) rung.remove(0);
        save("cardsRung", rung);
        schedule();
        Web.MAIN.post(Widgets::refresh);
        if (due.length() > 0) ring(due);
    }

    /** The next time of something that repeats, or 0. */
    static long next(JSONObject x, long now) {
        ZoneId z = ZoneId.systemDefault();
        int days = x.optInt("days");
        if (x.has("t")) return days == 0 ? 0 : clock(x.optString("t"), days, now);
        String rep = x.optString("rep");
        if (rep.isEmpty()) return 0;
        ZonedDateTime d = Instant.ofEpochMilli(x.optLong("at")).atZone(z);
        do d = d.plusDays(rep.equals("week") ? 7 : 1); while (d.toInstant().toEpochMilli() <= now);
        return d.toInstant().toEpochMilli();
    }

    /** The first moment after now when a clock shows this time on one of these days. Bit 0 is Sunday; no days means any. */
    static long clock(String t, int days, long now) {
        ZoneId z = ZoneId.systemDefault();
        LocalTime time;
        try { time = LocalTime.parse(t); } catch (java.time.DateTimeException e) { return 0; }
        LocalDate today = Instant.ofEpochMilli(now).atZone(z).toLocalDate();
        for (int i = 0; i < 9; i++) {
            LocalDate d = today.plusDays(i);
            long at = d.atTime(time).atZone(z).toInstant().toEpochMilli();
            if (at > now && (days == 0 || (days >> d.getDayOfWeek().getValue() % 7 & 1) == 1)) return at;
        }
        return 0;
    }

    /** After a restart or an update: Android has forgotten the alarm. */
    static synchronized void resume() { fire(); schedule(); }

    /** The phone's clock or time zone changed: 07:00 is another moment now. */
    static synchronized void moved() {
        long now = System.currentTimeMillis();
        JSONArray a = array("cards");
        for (int i = 0; i < a.length(); i++) {
            JSONObject x = a.optJSONObject(i);
            if (x == null || !x.has("t")) continue;
            long at = clock(x.optString("t"), x.optInt("days"), now);
            try { if (at > 0) x.put("at", at); } catch (JSONException e) { /* a plain number */ }
        }
        save("cards", a);
        resume();
    }

    private static void schedule() {
        AlarmManager m = App.it.getSystemService(AlarmManager.class);
        PendingIntent go = Events.intent("cards");
        m.cancel(go);
        long at = Long.MAX_VALUE;
        boolean alarm = false;
        for (String key : new String[] { "cards", "cardsLater" }) {
            JSONArray a = array(key);
            for (int i = 0; i < a.length(); i++) {
                JSONObject x = a.optJSONObject(i);
                if (x == null) continue;
                long t = x.optLong("at");
                if (t < at) { at = t; alarm = false; }
                if (t == at) alarm |= "alarm".equals(x.optString("kind"));
            }
        }
        if (at == Long.MAX_VALUE) return;
        /* An alarm also shows as the phone's next alarm; a reminder shouldn't. */
        if (!Setup.exact()) m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, go);
        else if (alarm) m.setAlarmClock(new AlarmManager.AlarmClockInfo(at, TimerService.screen()), go);
        else m.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, go);
    }

    /** What rang, or was ticked off in a notification, since the page last asked. */
    static synchronized String rung() { String s = array("cardsRung").toString(); save("cardsRung", new JSONArray()); return s; }

    private static void ring(JSONArray due) {
        App.it.getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "midfocus:cards").acquire(15000);
        JSONArray alarms = new JSONArray(), rems = new JSONArray();
        for (int i = 0; i < due.length(); i++) { JSONObject x = due.optJSONObject(i); ("alarm".equals(x.optString("kind")) ? alarms : rems).put(x); }
        Web.MAIN.post(() -> {
            Web.tell("Native.settle()");
            if (alarms.length() > 0) AlarmService.ring(alarms);
            if (rems.length() == 0) return;
            if (MainActivity.visible && Web.loaded()) { Web.tell("Native.remind(" + rems + ")"); return; }
            for (int i = 0; i < rems.length(); i++) remind(rems.optJSONObject(i));
            if (alarms.length() == 0) RingService.ring();
        });
    }

    private static String tag(JSONObject x) { return x.optString("id").isEmpty() ? "text:" + x.optString("text") : "id:" + x.optString("id"); }

    private static void remind(JSONObject x) {
        channel();
        manager().notify(tag(x), NOTE, new Notification.Builder(App.it, CHANNEL).setSmallIcon(R.drawable.note).setColor(App.it.getColor(R.color.purple)).setContentTitle(x.optString("text")).setContentText("Reminder")
                .setCategory(Notification.CATEGORY_REMINDER).setWhen(x.optLong("at")).setShowWhen(true).setContentIntent(TimerService.screen()).setAutoCancel(true).setDeleteIntent(Events.intent("hush"))
                .addAction(new Notification.Action.Builder(null, "In 10 min", button("cardLater", x)).build()).addAction(new Notification.Action.Builder(null, "Done", button("cardDone", x)).build()).build());
    }

    private static PendingIntent button(String what, JSONObject x) {
        return PendingIntent.getBroadcast(App.it, 0, new Intent(App.it, Events.class).setAction(what).setData(Uri.fromParts("card", tag(x), null)).putExtra("card", x.toString()), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** A button on a reminder's notification. */
    static synchronized void pressed(String json, boolean done) {
        JSONObject x;
        try { x = new JSONObject(json); } catch (JSONException e) { return; }
        Ringer.stop();
        manager().cancel(tag(x), NOTE);
        if (!done) { later(x, 10); return; }
        if (x.optString("id").isEmpty()) return;
        try { JSONArray a = array("cardsRung"); a.put(new JSONObject().put("kind", "rem").put("id", x.optString("id")).put("at", x.optLong("at")).put("done", true)); save("cardsRung", a); } catch (JSONException e) { return; }
        Widgets.done(x.optString("id"), x.optLong("at"));
        Web.tell("Native.settle()");
    }

    /** Ticked off on a widget, maybe before its time. */
    static synchronized void done(String id, long at) {
        long now = System.currentTimeMillis();
        JSONArray a = array("cards"), out = new JSONArray(), rung = array("cardsRung");
        try {
            for (int i = 0; i < a.length(); i++) {
                JSONObject x = a.optJSONObject(i);
                if (x == null) continue;
                if (id.equals(x.optString("id")) && x.optLong("at") <= at) { long next = next(x, now); if (next == 0) continue; x.put("at", next); }
                out.put(x);
            }
            rung.put(new JSONObject().put("kind", "rem").put("id", id).put("at", at).put("done", true));
        } catch (JSONException e) { return; }
        save("cards", out);
        save("cardsRung", rung);
        manager().cancel("id:" + id, NOTE);
        schedule();
    }

    /** An alarm's switch on a widget. a is {id, t, days, name}. */
    static synchronized void toggle(JSONObject a, boolean on) {
        JSONArray in = array("cards"), out = new JSONArray();
        String id = a.optString("id");
        for (int i = 0; i < in.length(); i++) if (in.optJSONObject(i) != null && !id.equals(in.optJSONObject(i).optString("id"))) out.put(in.optJSONObject(i));
        long at = clock(a.optString("t"), a.optInt("days"), System.currentTimeMillis());
        try { if (on && at > 0) out.put(new JSONObject().put("kind", "alarm").put("id", id).put("at", at).put("text", a.optString("name")).put("t", a.optString("t")).put("days", a.optInt("days"))); } catch (JSONException e) { return; }
        save("cards", out);
        schedule();
    }

    static synchronized void later(JSONObject x, int minutes) {
        try {
            JSONObject n = new JSONObject().put("kind", x.optString("kind")).put("id", x.optString("id")).put("text", x.optString("text")).put("at", System.currentTimeMillis() + minutes * MIN);
            JSONArray a = array("cardsLater"); a.put(n); save("cardsLater", a);
        } catch (JSONException e) { return; }
        schedule();
    }

    static NotificationManager manager() { return App.it.getSystemService(NotificationManager.class); }

    static void channel() {
        NotificationChannel c = new NotificationChannel(CHANNEL, "Alarms and reminders", NotificationManager.IMPORTANCE_HIGH);
        c.setSound(null, null); /* the app plays the chosen ring itself */
        c.enableVibration(false);
        c.setBypassDnd(true); /* so our own Do Not Disturb doesn’t hide them */
        c.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        manager().createNotificationChannel(c);
    }
}
