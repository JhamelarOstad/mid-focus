package io.github.jhamelarostad.midfocus;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.os.SystemClock;
import android.text.SpannableStringBuilder;
import android.text.Spanned;
import android.text.format.DateFormat;
import android.text.style.BackgroundColorSpan;
import android.text.style.StrikethroughSpan;
import android.text.style.StyleSpan;
import android.text.style.UnderlineSpan;
import android.util.SizeF;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.TextStyle;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/** The home screen widgets, one for each card on the Clock tab. They also fit the locked screen of phones that have room for widgets there.
    The page hands over a copy of what the cards show (native.js, tellWidgets). From then on they are drawn from that copy, so they are right
    without the page too: after midnight, after a reminder, after a tick. The timer comes from TimerService's plan. */
final class Widgets {
    private static final Class<?>[] ALL = { WidgetsTimer.class, WidgetsToday.class, WidgetsStreak.class, WidgetsWeek.class, WidgetsCalendar.class, WidgetsReminders.class, WidgetsTodo.class, WidgetsNotes.class, WidgetsAlarm.class };
    private static final int BOLD = 1, ITALIC = 2, UNDERLINE = 4, STRIKE = 8, MARK = 16;

    private Widgets() {}

    /** What every widget's receiver does. The nine classes only differ in their name. */
    abstract static class Base extends AppWidgetProvider {
        @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { String k = kind(getClass()); for (int id : ids) draw(m, k, id, m.getAppWidgetOptions(id)); midnight(); }
        @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) { draw(m, kind(getClass()), id, o); }
    }

    private static String kind(Class<?> c) { return c.getSimpleName().substring("Widgets".length()).toLowerCase(Locale.ROOT); }
    private static AppWidgetManager manager() { return App.it.getSystemService(AppWidgetManager.class); }

    /* ---------- what they show ---------- */
    private static JSONObject data;

    private static JSONObject data() {
        if (data == null) try { data = new JSONObject(App.prefs().getString("widgets", "{}")); } catch (JSONException e) { data = new JSONObject(); }
        return data;
    }
    private static void keep() { App.prefs().edit().putString("widgets", data().toString()).apply(); }
    private static JSONArray taps() { try { return new JSONArray(App.prefs().getString("widgetTaps", "[]")); } catch (JSONException e) { return new JSONArray(); } }
    private static List<JSONObject> list(String key) {
        List<JSONObject> l = new ArrayList<>();
        JSONArray a = data().optJSONArray(key);
        for (int i = 0; a != null && i < a.length(); i++) if (a.optJSONObject(i) != null) l.add(a.optJSONObject(i));
        return l;
    }

    /** A new copy from the page. Ticks it hasn't heard of yet stay. */
    static void set(String json) {
        try { data = new JSONObject(json); } catch (JSONException e) { return; }
        JSONArray t = taps();
        for (int i = 0; i < t.length(); i++) apply(t.optJSONObject(i));
        keep();
        refresh();
    }

    /** What was ticked on a widget since the page last asked. */
    static String ticks() { String s = taps().toString(); App.prefs().edit().remove("widgetTaps").apply(); return s; }

    private static void apply(JSONObject t) {
        if (t == null) return;
        String k = t.optString("k"), id = t.optString("id");
        boolean on = t.optBoolean("on");
        JSONArray left = new JSONArray();
        long now = System.currentTimeMillis();
        try {
            for (JSONObject x : list(k)) {
                if (x.optString("id").equals(id)) {
                    if (k.equals("todo")) x.put("done", on);
                    else if (k.equals("alarm")) x.put("on", on).put("at", on ? Cards.clock(x.optString("t"), x.optInt("days"), now) : 0);
                    else if (x.optLong("at") <= t.optLong("at")) { long next = Cards.next(x, now); if (next == 0) continue; x.put("at", next); }
                }
                left.put(x);
            }
            data().put(k, left);
        } catch (JSONException e) { /* plain values only */ }
    }

    /** Ticked off in its notification. */
    static void done(String id, long at) {
        try { apply(new JSONObject().put("k", "rem").put("id", id).put("at", at)); } catch (JSONException e) { return; }
        keep();
        refresh();
    }

    /** A tap on something in a list. The page may not be there: it hears of it when it is. */
    static void tap(Intent i) {
        String k = String.valueOf(i.getStringExtra("k")), id = String.valueOf(i.getStringExtra("id"));
        JSONObject x = null;
        for (JSONObject y : list(k)) if (y.optString("id").equals(id)) x = y;
        if (x == null) { refresh(); return; }
        boolean on = i.getBooleanExtra(RemoteViews.EXTRA_CHECKED, true);
        try {
            JSONObject t = new JSONObject().put("k", k).put("id", id).put("on", on).put("at", x.optLong("at")).put("u", System.currentTimeMillis());
            JSONArray a = taps(); a.put(t);
            App.prefs().edit().putString("widgetTaps", a.toString()).apply();
            if (k.equals("alarm")) Cards.toggle(x, on);
            if (k.equals("rem")) Cards.done(id, x.optLong("at"));
            apply(t);
        } catch (JSONException e) { return; }
        keep();
        Web.tell("Native.settle()");
        Web.MAIN.postDelayed(Widgets::refresh, 500); /* the tick shows for a moment before the list changes */
    }

    /* ---------- drawing ---------- */
    static void refresh() {
        for (Class<?> c : ALL) all(c);
        midnight();
    }
    /** Only what moves while a timer runs. */
    static void timer() { all(WidgetsTimer.class); }

    private static void all(Class<?> c) {
        AppWidgetManager m = manager();
        if (m == null) return;
        for (int id : m.getAppWidgetIds(new ComponentName(App.it, c))) draw(m, kind(c), id, m.getAppWidgetOptions(id));
    }

    private static void draw(AppWidgetManager m, String kind, int id, Bundle o) {
        try { m.updateAppWidget(id, views(kind, o)); } catch (RuntimeException e) { android.util.Log.w("midfocus", "widget " + kind, e); }
    }

    /** One drawing for every size the home screen may give it, such as upright and sideways. */
    private static RemoteViews views(String kind, Bundle o) {
        List<SizeF> sizes = o == null ? null : o.getParcelableArrayList(AppWidgetManager.OPTION_APPWIDGET_SIZES);
        if (sizes == null || sizes.isEmpty()) return make(kind, 250, 180);
        Map<SizeF, RemoteViews> v = new HashMap<>();
        for (SizeF s : sizes) if (v.size() < 8) v.put(s, make(kind, s.getWidth(), s.getHeight()));
        return v.size() == 1 ? v.values().iterator().next() : new RemoteViews(v);
    }

    /** Something changes at midnight: today, the streak, the week. This waits until the phone is awake anyway. */
    private static void midnight() {
        AlarmManager m = App.it.getSystemService(AlarmManager.class);
        PendingIntent go = Events.intent("widgets");
        m.cancel(go);
        for (Class<?> c : ALL) if (manager() != null && manager().getAppWidgetIds(new ComponentName(App.it, c)).length > 0) {
            m.set(AlarmManager.RTC, LocalDate.now().plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli() + 1000, go);
            return;
        }
    }

    static RemoteViews make(String kind, float w, float h) {
        return switch (kind) {
            case "timer" -> clock(w, h);
            case "today" -> today(h);
            case "streak" -> streak(h);
            case "week" -> week();
            case "calendar" -> calendar(w, h);
            case "reminders" -> reminders();
            case "todo" -> todo();
            case "notes" -> notes();
            default -> alarms();
        };
    }

    private static RemoteViews of(int layout) { return new RemoteViews(App.it.getPackageName(), layout); }
    private static void show(RemoteViews v, int id, boolean on) { v.setViewVisibility(id, on ? View.VISIBLE : View.GONE); }
    private static void colour(RemoteViews v, int id, int res) { v.setColor(id, "setTextColor", res); }

    /** Opens the app at a card, at one thing on it, or ready to add something. */
    private static Intent open(String card, String id, boolean add) {
        return new Intent(App.it, MainActivity.class).setAction("card").setData(Uri.fromParts("card", card + "/" + id, add ? "add" : null)).putExtra("card", card).putExtra("id", id).putExtra("add", add).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    }
    private static PendingIntent opens(String card, boolean add) { return PendingIntent.getActivity(App.it, 0, open(card, "", add), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT); }
    private static void whole(RemoteViews v, String card) { v.setOnClickPendingIntent(android.R.id.background, opens(card, false)); }

    private static String dur(long ms) { long m = (ms + 500) / 60000; return m >= 60 ? m / 60 + "h " + m % 60 + "m" : m + "m"; }
    private static String time(long at) { return DateFormat.getTimeFormat(App.it).format(new Date(at)); }
    private static LocalDate dateOf(long at) { return Instant.ofEpochMilli(at).atZone(ZoneId.systemDefault()).toLocalDate(); }
    private static String day(LocalDate d) {
        long n = ChronoUnit.DAYS.between(LocalDate.now(), d);
        return n == 0 ? "Today" : n == 1 ? "Tomorrow" : n == -1 ? "Yesterday" : d.format(DateTimeFormatter.ofPattern("EEE, d MMM", Locale.ENGLISH));
    }
    private static long studied(LocalDate d) { JSONObject o = data().optJSONObject("days"); return o == null ? 0 : o.optLong(d.toString()); }

    /* ---------- timer, today, streak, this week ---------- */
    private static RemoteViews clock(float w, float h) {
        boolean tall = h >= 118 && w >= 150;
        RemoteViews v = of(tall ? R.layout.w_timer : R.layout.w_timer_row);
        JSONObject p = TimerService.plan();
        boolean run = p.optBoolean("run"), watch = p.optBoolean("watch"), on = run || p.optBoolean("paused");
        long now = System.currentTimeMillis(), len = p.optLong("len"), left = run ? p.optLong("at") - now : p.has("left") ? p.optLong("left") : 25 * 60000;
        String name = p.optString("name", "Focus"), sub = p.optString("sub");
        v.setTextViewText(R.id.w_name, !run && on ? name + ", paused" : sub.isEmpty() ? name : tall ? name + " · " + sub : sub);
        show(v, R.id.w_clock, run);
        show(v, R.id.w_still, !run);
        if (run) { v.setChronometerCountDown(R.id.w_clock, !watch); v.setChronometer(R.id.w_clock, SystemClock.elapsedRealtime() + p.optLong("at") - now, null, true); }
        else { v.setChronometer(R.id.w_clock, SystemClock.elapsedRealtime(), null, false); v.setTextViewText(R.id.w_still, TimerService.clock(left)); }
        if (tall) {
            float size = Math.max(26, Math.min(76, Math.min(h - 124, (w - 28) / 3.2f)));
            boolean top = h >= 150;
            for (int id : new int[] { R.id.w_clock, R.id.w_still }) v.setTextViewTextSize(id, android.util.TypedValue.COMPLEX_UNIT_DIP, top ? size : Math.max(26, Math.min(44, h - 96)));
            show(v, R.id.w_top, top);
            v.setTextViewText(R.id.w_cycle, p.optString("cycle"));
            show(v, R.id.w_bar, !watch);
            if (!watch) v.setProgressBar(R.id.w_bar, 1000, len <= 0 ? 0 : (int) Math.max(0, Math.min(1000, 1000 - left * 1000 / len)), false);
        } else {
            for (int id : new int[] { R.id.w_clock, R.id.w_still }) v.setTextViewTextSize(id, android.util.TypedValue.COMPLEX_UNIT_DIP, w < 150 ? 22 : 30);
            show(v, R.id.w_name, h >= 64);
        }
        show(v, R.id.w_next, on && w >= 170);
        v.setContentDescription(R.id.w_next, watch ? "Finish" : "Skip");
        v.setImageViewResource(R.id.w_go, run ? R.drawable.w_pause : R.drawable.w_play);
        v.setContentDescription(R.id.w_go, run ? "Pause" : on ? "Resume" : "Start");
        v.setOnClickPendingIntent(R.id.w_go, Events.intent(run ? "wPause" : "wStart"));
        v.setOnClickPendingIntent(R.id.w_next, Events.intent("wSkip"));
        whole(v, "timer");
        return v;
    }

    /** On a tall widget, such as the one size a lock screen has, the number grows too. */
    private static void big(RemoteViews v, float h) { v.setTextViewTextSize(R.id.w_value, android.util.TypedValue.COMPLEX_UNIT_SP, h >= 180 ? 48 : h >= 140 ? 34 : 26); }

    private static RemoteViews today(float h) {
        RemoteViews v = of(R.layout.w_stat);
        long t = studied(LocalDate.now()), goal = data().optLong("goal", 120 * 60000);
        v.setTextViewText(R.id.w_title, "Today");
        big(v, h);
        v.setTextViewText(R.id.w_value, dur(t));
        show(v, R.id.w_bar, goal > 0 && h >= 84);
        show(v, R.id.w_sub, goal > 0 && h >= 100);
        if (goal > 0) { v.setProgressBar(R.id.w_bar, 1000, (int) Math.min(1000, t * 1000 / goal), false); v.setTextViewText(R.id.w_sub, t >= goal ? "Goal reached" : "of " + dur(goal)); }
        whole(v, "today");
        return v;
    }

    private static RemoteViews streak(float h) {
        RemoteViews v = of(R.layout.w_stat);
        JSONObject s = data().optJSONObject("streaks");
        int n = s == null ? 0 : s.optInt(LocalDate.now().toString()), best = Math.max(n, data().optInt("best"));
        v.setTextViewText(R.id.w_title, "Streak");
        big(v, h);
        v.setTextViewText(R.id.w_value, n + (n == 1 ? " day" : " days"));
        show(v, R.id.w_bar, false);
        show(v, R.id.w_sub, h >= 84);
        v.setTextViewText(R.id.w_sub, "Best " + best + (best == 1 ? " day" : " days"));
        whole(v, "streak");
        return v;
    }

    private static LocalDate weekStart(LocalDate d) { return d.minusDays((d.getDayOfWeek().getValue() % 7 - data().optInt("week") + 7) % 7); }

    private static RemoteViews week() {
        RemoteViews v = of(R.layout.w_week);
        LocalDate now = LocalDate.now(), a = weekStart(now);
        long max = 30 * 60000, sum = 0;
        for (int i = 0; i < 7; i++) { long t = studied(a.plusDays(i)); max = Math.max(max, t); sum += t; }
        v.setTextViewText(R.id.w_title, "This week");
        v.setTextViewText(R.id.w_sub, dur(sum));
        v.removeAllViews(R.id.w_days);
        for (int i = 0; i < 7; i++) {
            LocalDate d = a.plusDays(i);
            RemoteViews c = of(R.layout.w_day);
            long t = studied(d);
            c.setProgressBar(R.id.w_bar, 1000, t == 0 ? 0 : (int) Math.max(60, t * 1000 / max), false);
            c.setContentDescription(R.id.w_bar, d.getDayOfWeek().getDisplayName(TextStyle.FULL, Locale.ENGLISH) + ", " + dur(t));
            c.setTextViewText(R.id.w_text, d.getDayOfWeek().getDisplayName(TextStyle.NARROW, Locale.ENGLISH));
            colour(c, R.id.w_text, d.equals(now) ? R.color.w_accent : R.color.w_mute);
            v.addView(R.id.w_days, c);
        }
        whole(v, "week");
        return v;
    }

    /* ---------- calendar ---------- */
    private record Plan(LocalDate day, long at, String text) {}

    private static List<Plan> plans() {
        List<Plan> l = new ArrayList<>();
        for (JSONObject e : list("exams")) try { l.add(new Plan(LocalDate.parse(e.optString("day")), 0, e.optString("name"))); } catch (java.time.DateTimeException x) { /* not a day */ }
        for (JSONObject r : list("rem")) { long at = r.optLong("at"); if (at < System.currentTimeMillis()) at = Math.max(at, Cards.next(r, System.currentTimeMillis())); l.add(new Plan(dateOf(at), at, r.optString("text"))); }
        l.sort(java.util.Comparator.comparing(Plan::day).thenComparingLong(Plan::at));
        return l;
    }

    private static RemoteViews calendar(float w, float h) {
        LocalDate now = LocalDate.now();
        List<Plan> plans = plans(), next = new ArrayList<>(plans);
        next.removeIf(p -> p.day.isBefore(now));
        if (w < 150 || h < 130) {
            RemoteViews v = of(R.layout.w_date);
            v.setTextViewText(R.id.w_title, now.getDayOfWeek().getDisplayName(w < 100 ? TextStyle.SHORT : TextStyle.FULL, Locale.ENGLISH));
            v.setTextViewText(R.id.w_value, String.valueOf(now.getDayOfMonth()));
            show(v, R.id.w_sub, h >= 96);
            v.setTextViewText(R.id.w_sub, !next.isEmpty() && next.get(0).day.equals(now) ? next.get(0).text : now.format(DateTimeFormatter.ofPattern("MMMM", Locale.ENGLISH)));
            whole(v, "calendar");
            return v;
        }
        RemoteViews v = of(R.layout.w_calendar);
        boolean month = h >= 215;
        LocalDate first = month ? weekStart(now.withDayOfMonth(1)) : weekStart(now), last = month ? now.withDayOfMonth(now.lengthOfMonth()) : now;
        int weeks = (int) ChronoUnit.WEEKS.between(first, weekStart(last)) + 1;
        v.setTextViewText(R.id.w_title, now.format(DateTimeFormatter.ofPattern("MMMM yyyy", Locale.ENGLISH)));
        v.removeAllViews(R.id.w_days);
        for (int r = -1; r < weeks; r++) {
            RemoteViews row = of(R.layout.w_calendar_row);
            for (int i = 0; i < 7; i++) {
                LocalDate d = first.plusDays(Math.max(0, r) * 7L + i);
                RemoteViews c = of(R.layout.w_calendar_cell);
                boolean today = r >= 0 && d.equals(now);
                c.setTextViewText(R.id.w_text, r < 0 ? d.getDayOfWeek().getDisplayName(TextStyle.NARROW, Locale.ENGLISH) : month && d.getMonth() != now.getMonth() ? "" : String.valueOf(d.getDayOfMonth()));
                if (r < 0) colour(c, R.id.w_text, R.color.w_mute);
                if (today) { c.setInt(R.id.w_text, "setBackgroundResource", R.drawable.w_now); colour(c, R.id.w_text, R.color.w_on); }
                show(c, R.id.w_dot, r >= 0 && !today && !(month && d.getMonth() != now.getMonth()) && plans.stream().anyMatch(p -> p.day.equals(d)));
                row.addView(R.id.w_row, c);
            }
            v.addView(R.id.w_days, row);
        }
        /* what is left below the days goes to what comes next */
        int room = (int) Math.max(0, Math.min(4, (h - 66 - (month ? (weeks + 1) * 26 : 60)) / 22));
        v.removeAllViews(R.id.w_agenda);
        for (int i = 0; i < Math.min(room, next.size()); i++) {
            Plan p = next.get(i);
            RemoteViews a = of(R.layout.w_agenda);
            a.setTextViewText(R.id.w_text, p.text);
            a.setTextViewText(R.id.w_sub, p.at == 0 ? "Exam, " + day(p.day) : p.day.equals(now) ? time(p.at) : day(p.day));
            v.addView(R.id.w_agenda, a);
        }
        show(v, R.id.w_agenda, room > 0 && !next.isEmpty());
        v.setContentDescription(R.id.w_add, "New reminder");
        v.setOnClickPendingIntent(R.id.w_add, opens("reminders", true));
        whole(v, "calendar");
        return v;
    }

    /* ---------- lists ---------- */
    private static RemoteViews list(int layout, String title, String card, String add, String none, PendingIntent template, List<RemoteViews> rows, List<String> ids) {
        RemoteViews v = of(layout);
        v.setTextViewText(R.id.w_title, title);
        v.setTextViewText(R.id.w_none, none);
        v.setEmptyView(R.id.w_items, R.id.w_none);
        v.setContentDescription(R.id.w_add, add);
        v.setOnClickPendingIntent(R.id.w_add, opens(card, true));
        whole(v, card);
        v.setPendingIntentTemplate(R.id.w_items, template);
        RemoteViews.RemoteCollectionItems.Builder b = new RemoteViews.RemoteCollectionItems.Builder().setHasStableIds(true).setViewTypeCount(1);
        for (int i = 0; i < rows.size(); i++) b.addItem(ids.get(i).hashCode(), rows.get(i));
        v.setRemoteAdapter(R.id.w_items, b.build());
        return v;
    }

    /** Android fills in which row it was, so this one has to be changeable. It names its receiver, which no other app can reach. */
    private static PendingIntent ticker() { return PendingIntent.getBroadcast(App.it, 0, new Intent(App.it, Events.class).setAction("widget").addFlags(Intent.FLAG_RECEIVER_FOREGROUND), PendingIntent.FLAG_MUTABLE | PendingIntent.FLAG_UPDATE_CURRENT); }
    private static void ticks(RemoteViews v, String k, String id, boolean on) {
        v.setCompoundButtonChecked(R.id.w_tick, on);
        v.setOnCheckedChangeResponse(R.id.w_tick, RemoteViews.RemoteResponse.fromFillInIntent(new Intent().putExtra("k", k).putExtra("id", id)));
    }

    private static RemoteViews todo() {
        List<RemoteViews> rows = new ArrayList<>(); List<String> ids = new ArrayList<>();
        List<JSONObject> l = list("todo");
        l.sort(java.util.Comparator.comparing(x -> x.optBoolean("done")));
        for (JSONObject x : l) {
            RemoteViews v = of(R.layout.w_item);
            boolean done = x.optBoolean("done");
            v.setTextViewText(R.id.w_text, x.optString("text"));
            v.setInt(R.id.w_text, "setPaintFlags", done ? android.graphics.Paint.STRIKE_THRU_TEXT_FLAG | android.graphics.Paint.ANTI_ALIAS_FLAG : android.graphics.Paint.ANTI_ALIAS_FLAG);
            colour(v, R.id.w_text, done ? R.color.w_mute : R.color.w_ink);
            show(v, R.id.w_sub, false);
            ticks(v, "todo", x.optString("id"), done);
            rows.add(v); ids.add(x.optString("id"));
        }
        long left = l.stream().filter(x -> !x.optBoolean("done")).count();
        return list(R.layout.w_list, left > 0 ? "To-do, " + left + " left" : "To-do", "todo", "New to-do", "Nothing to do yet.", ticker(), rows, ids);
    }

    private static RemoteViews reminders() {
        List<RemoteViews> rows = new ArrayList<>(); List<String> ids = new ArrayList<>();
        long now = System.currentTimeMillis();
        List<JSONObject> l = list("rem");
        for (JSONObject r : l) if (r.optLong("at") <= now) { long n = Cards.next(r, now); if (n > 0) try { r.put("at", n); } catch (JSONException e) { /* a plain number */ } }
        l.sort(java.util.Comparator.comparingLong(x -> x.optLong("at")));
        for (JSONObject r : l) {
            RemoteViews v = of(R.layout.w_item);
            long at = r.optLong("at");
            String rep = r.optString("rep");
            v.setTextViewText(R.id.w_text, r.optString("text"));
            v.setTextViewText(R.id.w_sub, day(dateOf(at)) + ", " + time(at) + (rep.isEmpty() ? "" : rep.equals("week") ? ", every week" : ", every day"));
            colour(v, R.id.w_sub, at <= now ? R.color.w_late : R.color.w_mute);
            ticks(v, "rem", r.optString("id"), false);
            rows.add(v); ids.add(r.optString("id") + at); /* a new row after it moved on, so the tick doesn't stay */
        }
        return list(R.layout.w_list, "Reminders", "reminders", "New reminder", "Nothing coming up.", ticker(), rows, ids);
    }

    private static RemoteViews alarms() {
        List<RemoteViews> rows = new ArrayList<>(); List<String> ids = new ArrayList<>();
        long now = System.currentTimeMillis();
        for (JSONObject a : list("alarm")) {
            RemoteViews v = of(R.layout.w_item_alarm);
            int days = a.optInt("days");
            /* one that rings once is off after it rang */
            boolean on = a.optBoolean("on") && (days != 0 || a.optLong("at") > now);
            LocalTime t;
            try { t = LocalTime.parse(a.optString("t")); } catch (java.time.DateTimeException e) { continue; }
            StringBuilder s = new StringBuilder(a.optString("name"));
            if (s.length() > 0) s.append(", ");
            if (days == 0) s.append(on ? day(dateOf(a.optLong("at"))) : "Once"); else if (days == 127) s.append("Every day");
            else { String c = ""; for (int i = 0; i < 7; i++) { int d = (i + data().optInt("week")) % 7; if ((days >> d & 1) == 1) { s.append(c).append(java.time.DayOfWeek.of(d == 0 ? 7 : d).getDisplayName(TextStyle.SHORT, Locale.ENGLISH)); c = ", "; } } }
            v.setTextViewText(R.id.w_text, time(LocalDate.now().atTime(t).atZone(ZoneId.systemDefault()).toInstant().toEpochMilli()));
            colour(v, R.id.w_text, on ? R.color.w_ink : R.color.w_mute);
            v.setTextViewText(R.id.w_sub, s);
            ticks(v, "alarm", a.optString("id"), on);
            rows.add(v); ids.add(a.optString("id"));
        }
        return list(R.layout.w_list, "Alarms", "alarm", "New alarm", "No alarms yet.", ticker(), rows, ids);
    }

    private static RemoteViews notes() {
        List<RemoteViews> rows = new ArrayList<>(); List<String> ids = new ArrayList<>();
        for (JSONObject n : list("pad")) {
            RemoteViews v = of(R.layout.w_note);
            String title = n.optString("title"), id = n.optString("id");
            show(v, R.id.w_title, !title.isEmpty());
            v.setTextViewText(R.id.w_title, title);
            v.setInt(R.id.w_text, "setMaxLines", title.isEmpty() ? 5 : 4);
            v.setTextViewText(R.id.w_text, styled(n.optJSONArray("runs")));
            v.setOnClickFillInIntent(R.id.w_tile, open("notes", id, false));
            rows.add(v); ids.add(id);
        }
        /* The template's own address has to stay empty, or Android ignores the row's. */
        PendingIntent t = PendingIntent.getActivity(App.it, 1, new Intent(App.it, MainActivity.class).setAction("card").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_MUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return list(R.layout.w_notes, "Notes", "notes", "New note", "No notes yet.", t, rows, ids);
    }

    /** [[text, style], ...] as the page worked it out from the marks in the note. */
    private static CharSequence styled(JSONArray runs) {
        SpannableStringBuilder b = new SpannableStringBuilder();
        for (int i = 0; runs != null && i < runs.length(); i++) {
            JSONArray r = runs.optJSONArray(i);
            if (r == null) continue;
            int from = b.length(), s = r.optInt(1);
            b.append(r.optString(0));
            List<Object> l = new ArrayList<>();
            if ((s & (BOLD | ITALIC)) != 0) l.add(new StyleSpan((s & BOLD) == 0 ? Typeface.ITALIC : (s & ITALIC) == 0 ? Typeface.BOLD : Typeface.BOLD_ITALIC));
            if ((s & UNDERLINE) != 0) l.add(new UnderlineSpan());
            if ((s & STRIKE) != 0) l.add(new StrikethroughSpan());
            if ((s & MARK) != 0) l.add(new BackgroundColorSpan(Color.argb(110, 255, 200, 40)));
            for (Object x : l) b.setSpan(x, from, b.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        }
        return b;
    }

    /* ---------- adding one from inside the app ---------- */
    static boolean canPin() { return manager() != null && manager().isRequestPinAppWidgetSupported(); }
    static void pin(String kind) {
        for (Class<?> c : ALL) if (kind(c).equals(kind)) manager().requestPinAppWidget(new ComponentName(App.it, c), null, null);
    }
}
