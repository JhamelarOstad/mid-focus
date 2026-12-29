package io.github.jhamelarostad.mehfocus;

import android.annotation.SuppressLint;
import android.app.ActionBar;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.DatePickerDialog;
import android.app.FragmentTransaction;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import android.provider.Settings;
import android.text.InputFilter;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.AdapterView;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.NumberPicker;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.SeekBar;
import android.widget.Spinner;
import android.widget.Switch;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.text.DateFormatSymbols;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/** The one screen: three tabs made of Android's own Holo parts, and the black focus screen over them. No pictures, no animations of our own. */
@SuppressWarnings("deprecation") /* action bar tabs are what makes it Holo */
@SuppressLint({ "SetTextI18n", "UseSwitchCompatOrMaterialCode" })
public class MainActivity extends Activity implements Engine.Screen {
    private static final int SAVE = 1, OPEN = 2, BLUE = 0xFF33B5E5;
    static MainActivity current;

    private final ScrollView[] pages = new ScrollView[4];
    private FrameLayout root;
    private int page;
    private boolean focused;
    private Toast toast;

    /* ---------- small helpers ---------- */
    private int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }
    private static LinearLayout.LayoutParams lp(int w, int h, float weight) { return new LinearLayout.LayoutParams(w, h, weight); }
    private static final int FILL = ViewGroup.LayoutParams.MATCH_PARENT, WRAP = ViewGroup.LayoutParams.WRAP_CONTENT;
    private int attr(int a) { TypedValue v = new TypedValue(); getTheme().resolveAttribute(a, v, true); return v.resourceId; }
    private LinearLayout line() { LinearLayout l = new LinearLayout(this); l.setGravity(Gravity.CENTER_VERTICAL); return l; }
    private LinearLayout column() { LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); return l; }
    private TextView text(String s, int sp, int color) { TextView t = new TextView(this); t.setText(s); t.setTextSize(sp); t.setTextColor(color); return t; }
    private TextView header(String s) { TextView t = new TextView(this, null, android.R.attr.listSeparatorTextViewStyle); t.setText(s); return t; }
    private Button button(String s, Runnable r) { Button b = new Button(this); b.setText(s); b.setOnClickListener(v -> r.run()); return b; }
    private static void put(TextView t, String s) { if (!s.contentEquals(t.getText())) t.setText(s); }
    private static void show(View v, boolean on) { v.setVisibility(on ? View.VISIBLE : View.GONE); }
    private AlertDialog.Builder dialog(String title) { return new AlertDialog.Builder(this).setTitle(title); }
    private EditText field(Context c, String hint, String v, int max) {
        EditText e = new EditText(c); e.setHint(hint); e.setSingleLine(); e.setFilters(new InputFilter[] { new InputFilter.LengthFilter(max) }); e.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES); e.setText(v); e.setSelection(e.length()); return e;
    }
    private View pad(View... all) { LinearLayout l = column(); l.setPadding(dp(16), dp(12), dp(16), dp(12)); for (View v : all) l.addView(v, lp(FILL, WRAP, 0)); return l; }

    @Override public void say(String s) { if (toast != null) toast.cancel(); toast = Toast.makeText(this, s, Toast.LENGTH_LONG); toast.show(); }

    /* ---------- the screen ---------- */
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b); current = this;
        root = new FrameLayout(this);
        View[] made = { timerPage(), statsPage(), settingsPage(), friendsPage() };
        for (int i = 0; i < 4; i++) {
            ScrollView s = pages[i] = new ScrollView(this); s.setFillViewport(true); s.addView(made[i]); s.setVisibility(View.GONE); root.addView(s);
        }
        setContentView(root); margins();
        ActionBar a = getActionBar(); a.setNavigationMode(ActionBar.NAVIGATION_MODE_TABS); String[] names = { "Timer", "Stats", "Settings", "Friends" };
        int open = b == null ? 0 : b.getInt("page");
        for (int i = 0; i < 4; i++) { int n = i; a.addTab(a.newTab().setText(names[i]).setTabListener(new ActionBar.TabListener() {
            @Override public void onTabSelected(ActionBar.Tab t, FragmentTransaction f) { open(n); }
            @Override public void onTabUnselected(ActionBar.Tab t, FragmentTransaction f) {}
            @Override public void onTabReselected(ActionBar.Tab t, FragmentTransaction f) {}
        }), i == open); }
        if (b == null) signedIn(getIntent());
    }
    @Override protected void onSaveInstanceState(Bundle b) { super.onSaveInstanceState(b); b.putInt("page", page); }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); signedIn(i); }
    private void signedIn(Intent i) { Uri u = i == null ? null : i.getData(); if (u != null && "midfocus".equals(u.getScheme()) && "signin".equals(u.getHost())) { i.setData(null); getActionBar().setSelectedNavigationItem(App.prefs().getString("state", "").startsWith("pf.") ? 3 : 2); Drive.returned(u); } }

    /** Keeps lines readable on tablets. Turning the phone only changes this, the screen isn't built again. */
    private void margins() { int side = Math.max(dp(16), (getResources().getDisplayMetrics().widthPixels - dp(560)) / 2); for (ScrollView s : pages) s.getChildAt(0).setPadding(side, dp(8), side, dp(16)); }
    @Override public void onConfigurationChanged(android.content.res.Configuration c) { super.onConfigurationChanged(c); margins(); }

    private void open(int n) {
        page = n; for (int i = 0; i < 4; i++) show(pages[i], i == n);
        if (n == 1) { weekOff = 0; day = -1; many = 12; }
        refresh(); if (n == 3) look();
    }

    @Override protected void onStart() {
        super.onStart(); current = this; Engine.screen = this; TimerService.clearAlert(); Engine.tick(); refresh(); tick();
        String done = App.prefs().getString("finished", "");
        if (!done.isEmpty()) { App.prefs().edit().remove("finished").apply(); if (Engine.idle() && Engine.sidMs(done) > 0) finished(done, true); }
        Drive.plan(800); Friends.plan(3000); look(); autoUpdate();
    }
    @Override protected void onStop() {
        super.onStop(); leaveBlack(); App.MAIN.removeCallbacks(tick); App.MAIN.removeCallbacks(dark); App.MAIN.removeCallbacks(look);
        if (Engine.screen == this) Engine.screen = null; TimerService.refresh();
    }
    @Override protected void onDestroy() { if (current == this) current = null; super.onDestroy(); }

    /* One wake-up a second, lined up with the moment the digits change, and only while the screen can be seen. */
    private final Runnable tick = this::tick;
    private String shownDay = "";
    private void tick() {
        App.MAIN.removeCallbacks(tick); if (Engine.screen != this) return;
        Engine.tick(); draw();
        if (!Engine.run) return;
        long e = Engine.elapsed(Engine.now()), left = Engine.watch ? 1000 - e % 1000 : (Engine.len - e) % 1000;
        App.MAIN.postDelayed(tick, (left <= 0 ? 1000 : left) + 5);
    }

    /** Only what changes every second. */
    private void draw() {
        long now = Engine.now(); String face = Engine.face(now);
        if (black != null) { blackClock.set(face); if (now / 60000 != shiftAt) shift(now); return; }
        if (page != 0) return;
        clock.set(face);
        long goal = Set.goal * Core.MIN; TreeMap<String, Core.Day> d = Engine.allDays(now); String k = Core.dayKey(now); long t = Core.dayT(d, k);
        int p = Engine.watch ? goal > 0 ? (int) Math.min(1000, t * 1000 / goal) : 0 : Engine.len > 0 ? (int) (Engine.elapsed(now) * 1000 / Engine.len) : 0;
        if (bar.getProgress() != p) bar.setProgress(p);
        String sum = Core.dur(t) + (goal > 0 ? " of " + Core.dur(goal) : "");
        if (!sum.contentEquals(today.getText()) || !k.equals(shownDay)) { shownDay = k; today.setText(sum); int s = Core.streak(d, k); put(streak, s + (s == 1 ? " day" : " days")); fillWeek(week, d, k, 0, -1); }
    }
    private static long fillWeek(WeekView w, Map<String, Core.Day> d, String today, int off, int chosen) {
        String[] keys = Core.weekKeys(today, Set.week, off); long[] v = new long[7]; long sum = 0; int at = -1; StringBuilder say = new StringBuilder();
        for (int i = 0; i < 7; i++) { sum += v[i] = Core.dayT(d, keys[i]); if (keys[i].equals(today)) at = i; say.append(new DateFormatSymbols().getWeekdays()[(Set.week + i) % 7 + 1]).append(' ').append(Core.dur(v[i])).append(". "); }
        w.set(v, Set.week, at, chosen); w.setContentDescription(say); return sum;
    }

    /** Everything that changes on an action. */
    @Override public void refresh() {
        if (page == 0) fillTimer(); else if (page == 1) fillStats(); else if (page == 2) for (Runnable r : rows) r.run(); else friends();
        shownDay = ""; tick(); awake(); restDark();
    }
    private void awake() {
        boolean on = (Engine.run || black != null) && Set.awake;
        if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    /* ---------- timer tab ---------- */
    private ClockView clock; private ProgressBar bar; private WeekView week; private TextView exam, phase, cycle, today, streak; private Button play, skip, reset; private Spinner mode, subject;
    private final List<String> subjectIds = new ArrayList<>(); private String subjectKey = "";

    private View timerPage() {
        LinearLayout l = column();
        exam = text("", 14, BLUE); exam.setPadding(dp(8), dp(4), dp(8), dp(4)); exam.setOnClickListener(v -> exams()); l.addView(exam);
        mode = new Spinner(this); mode.setAdapter(list("Timer", "Stopwatch")); mode.setContentDescription("Mode");
        subject = new Spinner(this); subject.setContentDescription("Subject");
        LinearLayout r = line(); r.addView(mode, lp(0, WRAP, 2)); r.addView(subject, lp(0, WRAP, 3)); l.addView(r);
        mode.setOnItemSelectedListener(new Pick(i -> { if ((i == 1) == Engine.watch) return; if (Engine.idle()) Engine.mode(i == 1); else { String id = Engine.stopEarly(false); saved(id); Engine.mode(i == 1); } }));
        subject.setOnItemSelectedListener(new Pick(i -> {
            if (i == subjectIds.size()) { subject.setSelection(Math.max(0, subjectIds.indexOf(Engine.sub))); subjects(); }
            else if (i < subjectIds.size() && !subjectIds.get(i).equals(Engine.sub)) Engine.subject(subjectIds.get(i));
        }));
        clock = new ClockView(this, Color.WHITE, BLUE, 108); clock.setOnClickListener(v -> { if (!Engine.watch) lengths(); }); clock.setContentDescription("Time. Tap to change the lengths."); l.addView(clock, lp(FILL, WRAP, 0));
        bar = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal); bar.setMax(1000); l.addView(bar, lp(FILL, WRAP, 0));
        phase = text("", 16, BLUE); cycle = text("", 14, 0xFFAAAAAA); r = line(); r.addView(phase, lp(0, WRAP, 1)); r.addView(cycle); r.setPadding(0, dp(4), 0, dp(12)); l.addView(r);
        r = line(); reset = button("Reset", () -> saved(Engine.stopEarly(false))); play = button("Start", () -> { if (Engine.run) Engine.pause(); else Engine.start(); });
        skip = button("Skip", () -> { boolean w = Engine.watch; String id = Engine.stopEarly(true); if (w && id != null) finished(id, false); else saved(id); });
        play.setTextSize(20); play.setMinHeight(dp(60)); r.addView(reset, lp(0, FILL, 2)); r.addView(play, lp(0, FILL, 3)); r.addView(skip, lp(0, FILL, 2)); l.addView(r);
        View gap = new View(this); l.addView(gap, lp(FILL, dp(16), 0));
        l.addView(header("Today")); today = text("", 20, Color.WHITE); streak = text("", 20, Color.WHITE);
        r = line(); r.setPadding(dp(8), dp(8), dp(8), dp(8)); r.addView(today, lp(0, WRAP, 1)); r.addView(text("Streak  ", 14, 0xFFAAAAAA)); r.addView(streak); l.addView(r);
        l.addView(header("This week")); week = new WeekView(this); l.addView(week, lp(FILL, WRAP, 0));
        return l;
    }
    private ArrayAdapter<String> list(String... s) { ArrayAdapter<String> a = new ArrayAdapter<>(this, android.R.layout.simple_spinner_item, s); a.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item); return a; }
    private interface Index { void at(int i); }
    private static final class Pick implements AdapterView.OnItemSelectedListener {
        private final Index f; Pick(Index f) { this.f = f; }
        @Override public void onItemSelected(AdapterView<?> p, View v, int i, long id) { f.at(i); }
        @Override public void onNothingSelected(AdapterView<?> p) {}
    }

    private void fillTimer() {
        if (mode.getSelectedItemPosition() != (Engine.watch ? 1 : 0)) mode.setSelection(Engine.watch ? 1 : 0);
        StringBuilder key = new StringBuilder(); List<String> names = new ArrayList<>(), ids = new ArrayList<>(); ids.add(""); names.add("No subject");
        for (Core.Subj s : Engine.db.subjects) if (!s.gone || s.id.equals(Engine.sub)) { ids.add(s.id); names.add(s.name); }
        names.add("Edit subjects…"); for (int i = 0; i < names.size(); i++) key.append(i < ids.size() ? ids.get(i) : "").append(' ').append(names.get(i)).append('\n');
        subjectIds.clear(); subjectIds.addAll(ids);
        if (!subjectKey.contentEquals(key)) { subjectKey = key.toString(); subject.setAdapter(list(names.toArray(new String[0]))); }
        int at = Math.max(0, subjectIds.indexOf(Engine.sub)); if (subject.getSelectedItemPosition() != at) subject.setSelection(at);
        put(play, Engine.run ? "Pause" : Engine.idle() ? "Start" : "Resume"); put(skip, Engine.watch ? "Finish" : "Skip"); skip.setEnabled(!Engine.watch || !Engine.idle()); reset.setEnabled(!Engine.idle());
        put(phase, Engine.phaseName()); boolean f = Engine.phase.equals(Engine.FOCUS);
        put(cycle, Engine.watch ? Set.goal > 0 ? "Daily goal " + Core.dur(Set.goal * Core.MIN) : "" : "Cycle " + Math.min(Set.cycles, f ? Engine.cyc + 1 : Math.max(1, Engine.cyc)) + " of " + Set.cycles);
        bar.setVisibility(Engine.watch && Set.goal == 0 ? View.INVISIBLE : View.VISIBLE);
        Core.Exam x = nextExam(); show(exam, x != null); if (x != null) put(exam, x.name + inDays(x));
    }
    private void saved(String id) { if (id != null) say(Core.dur(Engine.sidMs(id)) + " saved. You can edit it in Stats."); }

    @Override public void finished(String id, boolean away) {
        leaveBlack(); if (isFinishing()) return;
        TreeMap<String, Core.Day> d = Engine.allDays(Engine.now()); String k = Core.dayKey(Engine.now()); long t = Core.dayT(d, k); int s = Core.streak(d, k); String sub = "";
        for (Core.Ses x : Engine.db.sessions) if (x.sid.equals(id) && !x.sub.isEmpty()) sub = " of " + Engine.subName(x.sub);
        TextView m = text(Core.dur(Engine.sidMs(id)) + sub + ". " + Core.dur(t) + " today" + (Set.goal > 0 ? t >= Set.goal * Core.MIN ? ", goal reached" : " of " + Core.dur(Set.goal * Core.MIN) : "") + "." + (s > 0 ? "\nStreak: " + s + (s == 1 ? " day." : " days.") : ""), 16, Color.WHITE);
        String was = Engine.db.notes.get(id); EditText f = field(this, "What did you work on?", was == null ? "" : was, 140);
        AlertDialog.Builder b = dialog(away ? "Finished while you were away" : Engine.watch ? "Nice work" : "Focus done").setView(pad(m, f)).setOnDismissListener(x -> { Ringer.stop(); Engine.note(id, f.getText().toString()); TimerService.refresh(); });
        if (Engine.watch) b.setPositiveButton("Done", null); else b.setNegativeButton("Not now", null).setPositiveButton(Engine.phase.equals(Engine.LONG) ? "Start long break" : "Start break", (x, i) -> { if (Engine.idle()) Engine.start(); });
        b.show();
    }
    @Override public void breakOver(boolean away) {
        leaveBlack(); if (isFinishing()) return;
        dialog(away ? "Your break has ended" : "Break’s over").setMessage("Ready for the next one?").setNegativeButton("Not now", null).setPositiveButton("Start focus", (x, i) -> { if (Engine.idle()) Engine.start(); }).setOnDismissListener(x -> { Ringer.stop(); TimerService.refresh(); }).show();
    }

    /* ---------- subjects and exams ---------- */
    private static final String[] SUGGEST = { "Physics", "Chemistry", "Higher Math", "Biology", "Bangla", "English", "ICT" }, COLORS = { "#7C3AED", "#2F6FEB", "#0E9BB3", "#17915A", "#D28A00", "#DB5A1F", "#D6336C", "#8A5A3C" };
    private void subjects() {
        List<Core.Subj> live = new ArrayList<>(); List<String> names = new ArrayList<>(); for (Core.Subj s : Engine.db.subjects) if (!s.gone) { live.add(s); names.add(s.name); }
        int own = names.size(); for (String s : SUGGEST) { boolean have = false; for (Core.Subj x : live) have |= Core.lower(x.name).equals(Core.lower(s)); if (!have) names.add("+ " + s); }
        dialog("Subjects").setItems(names.toArray(new String[0]), (d, i) -> { if (i < own) editSubject(live.get(i).id); else { addSubject(names.get(i).substring(2)); subjects(); } })
                .setNeutralButton("New", (d, i) -> { EditText f = field(this, "Name", "", 30); typing(dialog("New subject").setView(pad(f)).setNegativeButton("Cancel", null).setPositiveButton("Add", (x, j) -> addSubject(f.getText().toString())), f); }).setPositiveButton("Done", null).show();
    }
    private void typing(AlertDialog.Builder b, EditText f) { AlertDialog d = b.create(); d.getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE); d.setOnDismissListener(x -> getWindow().getDecorView().post(() -> ((android.view.inputmethod.InputMethodManager) getSystemService(INPUT_METHOD_SERVICE)).hideSoftInputFromWindow(getWindow().getDecorView().getWindowToken(), 0))); d.show(); f.requestFocus(); }
    private void addSubject(String name) {
        name = Core.str(name, 30); if (name.isEmpty()) return; Core.Subj s = null;
        for (Core.Subj x : Engine.db.subjects) if (Core.lower(x.name).equals(Core.lower(name))) { s = x; break; }
        if (s == null) { s = new Core.Subj(); s.id = Engine.newId(); s.name = name; s.color = COLORS[Engine.db.subjects.size() % COLORS.length]; Engine.db.subjects.add(s); s.u = Engine.now(); } else if (s.gone) { s.gone = false; s.u = Engine.now(); }
        Engine.saveDb(true); Engine.subject(s.id);
    }
    private void editSubject(String id) {
        Core.Subj s = Engine.db.subject(id); if (s == null) return; EditText f = field(this, "Name", s.name, 30);
        dialog("Edit subject").setView(pad(f)).setNeutralButton("Remove", (d, i) -> { Core.Subj x = Engine.db.subject(id); if (x == null) return; x.gone = true; x.u = Engine.now(); Engine.saveDb(true); if (Engine.lastSub.equals(id) || Engine.sub.equals(id)) Engine.subject(""); else refresh(); say("Removed. Past sessions keep their subject."); })
                .setNegativeButton("Cancel", null).setPositiveButton("Save", (d, i) -> { Core.Subj x = Engine.db.subject(id); String n = Core.str(f.getText().toString(), 30); if (x == null || n.isEmpty() || n.equals(x.name)) return; x.name = n; x.u = Engine.now(); Engine.saveDb(true); Engine.sync(); }).show();
    }
    private static Core.Exam nextExam() { String t = Core.dayKey(Engine.now()); Core.Exam best = null; for (Core.Exam x : Engine.db.exams) if (x.day.compareTo(t) >= 0 && (best == null || x.day.compareTo(best.day) < 0)) best = x; return best; }
    private static String inDays(Core.Exam x) { int n = Core.daysBetween(Core.dayKey(Engine.now()), x.day); return n == 0 ? " is today" : n < 0 ? ", " + nice(x.day) : " in " + n + (n == 1 ? " day" : " days"); }
    private static String nice(String day) { return android.text.format.DateUtils.formatDateTime(App.it, Core.keyDate(day).getTimeInMillis(), android.text.format.DateUtils.FORMAT_SHOW_DATE | android.text.format.DateUtils.FORMAT_ABBREV_MONTH); }
    private void exams() {
        List<Core.Exam> all = new ArrayList<>(Engine.db.exams); Collections.sort(all, (a, b) -> a.day.compareTo(b.day)); String[] names = new String[all.size()]; for (int i = 0; i < names.length; i++) names[i] = all.get(i).name + inDays(all.get(i));
        AlertDialog.Builder b = dialog("Exam countdown").setPositiveButton("Done", null).setNeutralButton("New", (d, i) -> { EditText f = field(this, "Exam name", "", 40); typing(dialog("New exam").setView(pad(f)).setNegativeButton("Cancel", null).setPositiveButton("Pick the date", (x, j) -> examDate(Core.str(f.getText().toString(), 40))), f); });
        if (names.length == 0) b.setMessage("Add an exam and the days left show on the timer.");
        else b.setItems(names, (d, i) -> { Core.Exam x = all.get(i); dialog(x.name).setMessage(nice(x.day)).setNeutralButton("Delete", (q, j) -> { for (java.util.Iterator<Core.Exam> it = Engine.db.exams.iterator(); it.hasNext(); ) if (it.next().id.equals(x.id)) it.remove(); Engine.db.gone.put(x.id, Engine.now()); Engine.saveDb(true); refresh(); }).setPositiveButton("Close", null).show(); });
        b.show();
    }
    private void examDate(String name) {
        if (name.isEmpty()) return; Calendar c = Calendar.getInstance();
        DatePickerDialog p = new DatePickerDialog(this, (v, y, m, d) -> { Core.Exam x = new Core.Exam(); x.id = Engine.newId(); x.name = name; x.day = Core.dayKey(new java.util.GregorianCalendar(y, m, d)); x.u = Engine.now(); Engine.db.exams.add(x); Engine.saveDb(true); refresh(); }, c.get(Calendar.YEAR), c.get(Calendar.MONTH), c.get(Calendar.DAY_OF_MONTH));
        p.getDatePicker().setMinDate(Engine.now() - 1000); p.setTitle(name); p.show();
    }

    /* ---------- stats tab ---------- */
    private LinearLayout stats; private int weekOff, day = -1, range, many = 12;
    private View statsPage() { return stats = column(); }

    private static final class Group { String sid, sub; long s, e, ms; }
    private void fillStats() {
        long now = Engine.now(); TreeMap<String, Core.Day> d = Engine.allDays(now); String t = Core.dayKey(now); String[] keys = Core.weekKeys(t, Set.week, weekOff); stats.removeAllViews();
        long all = 0; for (Core.Day x : d.values()) all += x.t;
        LinearLayout r = line(); r.setPadding(0, dp(8), 0, dp(8)); int s = Core.streak(d, t);
        big(r, "Today", Core.dur(Core.dayT(d, t))); big(r, "Streak, best " + Core.bestStreak(d), s + (s == 1 ? " day" : " days")); big(r, "All time", Core.dur(all)); stats.addView(r);

        String picked = day >= 0 ? keys[day] : null;
        stats.addView(header(picked != null ? nice(picked) : weekOff == 0 ? "This week" : weekOff == -1 ? "Last week" : nice(keys[0]) + " – " + nice(keys[6])));
        WeekView w = new WeekView(this); long sum = fillWeek(w, d, t, weekOff, day); w.pick = i -> { day = day == i ? -1 : i; many = 12; fillStats(); };
        r = line(); Button before = button("◀", () -> { weekOff--; day = -1; fillStats(); }), after = button("▶", () -> { weekOff++; day = -1; fillStats(); }); before.setContentDescription("Week before"); after.setContentDescription("Week after");
        before.setEnabled(!d.isEmpty() && d.firstKey().compareTo(keys[0]) < 0); after.setEnabled(weekOff < 0);
        TextView total = text(Core.dur(picked != null ? Core.dayT(d, picked) : sum), 22, Color.WHITE); total.setGravity(Gravity.CENTER); r.addView(before); r.addView(total, lp(0, WRAP, 1)); r.addView(after); stats.addView(r); stats.addView(w, lp(FILL, WRAP, 0));

        stats.addView(header("By subject")); Spinner sp = new Spinner(this); sp.setAdapter(list(weekOff == 0 ? "This week" : "That week", "This month", "All time")); sp.setSelection(range); sp.setOnItemSelectedListener(new Pick(i -> { if (i != range) { range = i; fillStats(); } })); stats.addView(sp);
        Map<String, Long> by = new HashMap<>(); List<String> week = java.util.Arrays.asList(keys);
        for (Map.Entry<String, Core.Day> e : d.entrySet()) if (range == 2 || range == 1 && e.getKey().startsWith(t.substring(0, 7)) || range == 0 && week.contains(e.getKey())) for (Map.Entry<String, Long> y : e.getValue().by.entrySet()) { Long h = by.get(y.getKey()); by.put(y.getKey(), (h == null ? 0 : h) + y.getValue()); }
        List<Map.Entry<String, Long>> subs = new ArrayList<>(by.entrySet()); Collections.sort(subs, (a, b) -> Long.compare(b.getValue(), a.getValue()));
        for (Map.Entry<String, Long> e : subs) {
            r = line(); r.setPadding(dp(8), dp(8), dp(8), 0); r.addView(text(Engine.subName(e.getKey()), 16, Color.WHITE), lp(0, WRAP, 1)); r.addView(text(Core.dur(e.getValue()), 16, 0xFFAAAAAA)); stats.addView(r);
            ProgressBar p = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal); p.setMax(1000); p.setProgress((int) (e.getValue() * 1000 / Math.max(1, subs.get(0).getValue()))); p.setPadding(dp(8), 0, dp(8), 0); stats.addView(p, lp(FILL, WRAP, 0));
        }
        if (subs.isEmpty()) stats.addView(hint("Nothing here yet."));

        stats.addView(header("Exam countdown")); Core.Exam x = nextExam(); stats.addView(row(x == null ? "Add your exam" : x.name + inDays(x), null, null, this::exams));

        stats.addView(header(picked != null ? "Sessions that day" : "Sessions")); TreeMap<String, Group> map = new TreeMap<>();
        for (Core.Ses y : Engine.db.sessions) { if (y.sid.equals(Engine.sid) && !Engine.idle()) continue; Group g = map.get(y.sid); if (g == null) { map.put(y.sid, g = new Group()); g.sid = y.sid; g.s = y.s; } g.s = Math.min(g.s, y.s); if (y.e > g.e) { g.e = y.e; g.sub = y.sub; } g.ms += y.e - y.s; }
        List<Group> list = new ArrayList<>(map.values()); Collections.sort(list, (a, b) -> Long.compare(b.s, a.s)); int n = 0;
        for (Group g : list) {
            if (picked != null && !Core.dayKey(g.s).equals(picked) && !Core.dayKey(g.e - 1).equals(picked)) continue;
            if (n++ == many) { stats.addView(button("Show more", () -> { many += 30; fillStats(); }), lp(FILL, WRAP, 0)); break; }
            String note = Engine.db.notes.get(g.sid); stats.addView(row(Engine.subName(g.sub) + ", " + Core.dur(g.ms), nice(Core.dayKey(g.s)) + ", " + Engine.time(g.s) + " – " + Engine.time(g.e) + (note == null ? "" : "\n" + note), null, () -> editSession(g)));
        }
        if (n == 0) stats.addView(hint(picked != null ? "No sessions that day." : "Your finished sessions show up here."));
    }
    private void big(LinearLayout r, String name, String v) { LinearLayout l = column(); TextView a = text(name, 13, 0xFFAAAAAA), b = text(v, 20, BLUE); a.setGravity(Gravity.CENTER); b.setGravity(Gravity.CENTER); l.addView(a); l.addView(b); r.addView(l, lp(0, WRAP, 1)); }
    private TextView hint(String s) { TextView t = text(s, 14, 0xFFAAAAAA); t.setPadding(dp(8), dp(12), dp(8), dp(12)); return t; }

    private void editSession(Group g) {
        String was = Engine.db.notes.get(g.sid); EditText note = field(this, "What did you work on?", was == null ? "" : was, 140);
        List<String> ids = new ArrayList<>(), names = new ArrayList<>(); ids.add(""); names.add("No subject"); for (Core.Subj s : Engine.db.subjects) if (!s.gone || s.id.equals(g.sub)) { ids.add(s.id); names.add(s.name); }
        Spinner sub = new Spinner(this); sub.setAdapter(list(names.toArray(new String[0]))); sub.setSelection(Math.max(0, ids.indexOf(g.sub)));
        long full = Math.max(1, Math.round(g.ms / (double) Core.MIN)); EditText min = field(this, "Minutes", String.valueOf(full), 5); min.setInputType(InputType.TYPE_CLASS_NUMBER);
        dialog("Session").setView(pad(sub, note, text("Minutes. Shorten it if you left it running.", 13, 0xFFAAAAAA), min)).setNegativeButton("Cancel", null)
                .setNeutralButton("Delete", (d, i) -> dialog("Delete this session?").setMessage(Core.dur(g.ms) + " of " + Engine.subName(g.sub)).setNegativeButton("Cancel", null).setPositiveButton("Delete", (x, j) -> { Engine.drop(g.sid); refresh(); }).show())
                .setPositiveButton("Save", (d, i) -> {
                    Engine.note(g.sid, note.getText().toString()); String to = ids.get(sub.getSelectedItemPosition()); long m = full, now = Engine.now(); try { m = Math.max(1, Math.min(full, Long.parseLong(min.getText().toString()))); } catch (NumberFormatException e) { /* left empty: keep it */ }
                    if (!to.equals(g.sub)) for (Core.Ses y : Engine.db.sessions) if (y.sid.equals(g.sid)) { y.sub = to; y.u = now; }
                    if (m < full) { long over = Engine.sidMs(g.sid) - m * Core.MIN; for (int k = Engine.db.sessions.size() - 1; k >= 0 && over > 0; k--) { Core.Ses y = Engine.db.sessions.get(k); if (!y.sid.equals(g.sid)) continue; long c = Math.min(over, y.e - y.s); y.e -= c; y.u = now; over -= c; if (y.e <= y.s) { Engine.db.sessions.remove(k); Engine.db.gone.put(y.id, now); } } }
                    if (m < full || !to.equals(g.sub)) Engine.saveDb(true); refresh();
                }).show();
    }

    /* ---------- friends tab ---------- */
    private LinearLayout friends; private ProgressBar friendsBusy; private String drawn = "";
    private View friendsPage() { return friends = column(); }
    /** Looks for news now, and once a minute while the tab is open. */
    private final Runnable look = this::look;
    private void look() { App.MAIN.removeCallbacks(look); if (page != 3 || Engine.screen != this) return; if (black == null) Friends.refresh(); App.MAIN.postDelayed(look, 60000); }

    private String minutesOf(int m) { return Core.dur(m * Core.MIN); }
    private TextView words(String s) { TextView t = text(s, 16, Color.WHITE); t.setPadding(dp(8), dp(12), dp(8), dp(12)); return t; }
    private void wide(String s, Runnable r) { friends.addView(button(s, r), lp(FILL, WRAP, 0)); }
    @Override public void friends() {
        if (page != 3) return; Friends.Data d = Friends.data; Friends.Friend me = Friends.mine(); StringBuilder k = new StringBuilder().append(Friends.on()).append(Friends.message).append(me.name).append(me.today).append(' ').append(me.streak).append(' ').append(me.month);
        if (d != null) { k.append(d.change).append(d.asks).append(d.sent).append(d.blocked); for (Friends.Friend f : d.friends) k.append(f.name).append(' ').append(f.today).append(' ').append(f.streak).append(' ').append(f.month); }
        if (friendsBusy != null) friendsBusy.setVisibility(Friends.busy ? View.VISIBLE : View.INVISIBLE);
        if (drawn.contentEquals(k)) return; drawn = k.toString(); friends.removeAllViews();
        ProgressBar busy = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal); busy.setIndeterminate(true); busy.setVisibility(Friends.busy ? View.VISIBLE : View.INVISIBLE); friends.addView(busy, lp(FILL, WRAP, 0)); friendsBusy = busy;
        if (!Friends.on()) {
            friends.addView(header("Study with friends")); friends.addView(words("See each other’s time today, streak and month total. Friends never see your subjects, notes or sessions."));
            wide("Continue with Google", () -> Friends.signIn(() -> Drive.connect(this, true))); if (!Friends.message.isEmpty()) friends.addView(hint(Friends.message));
            friends.addView(row("Sign-in page not working?", "If your browser can’t open it or calls it unsafe, don’t skip the warning. Tap here to use another phone, or try Firefox", null, () -> signInOther(true)));
            friends.addView(header("What the server keeps")); friends.addView(hint("A scrambled form of your Google account ID, your username, your friend list and those three totals. Turning Friends off deletes all of it.")); return;
        }
        if (me.name.isEmpty()) { friends.addView(header("Pick a username")); friends.addView(hint("3 to 20 letters, numbers, _ or . You can change it once every 30 days.")); wide("Choose", () -> username("Pick a username", "Save", Friends::rename)); if (!Friends.message.isEmpty()) friends.addView(hint(Friends.message)); account(d, me); return; }
        if (d != null && !d.asks.isEmpty()) {
            friends.addView(header("Wants to be friends"));
            for (String n : d.asks) friends.addView(row(n, "Tap to answer", null, () -> dialog(n + " wants to be friends").setMessage("If you accept, you’ll see each other’s time today, streak and month total.").setNeutralButton("Block", (x, i) -> Friends.act("block", n, "Blocked.")).setNegativeButton("Decline", (x, i) -> Friends.act("decline", n, null)).setPositiveButton("Accept", (x, i) -> Friends.act("accept", n, "You’re friends now.")).show()));
        }
        friends.addView(header("Today")); List<Friends.Friend> all = new ArrayList<>(); all.add(me); if (d != null) all.addAll(d.friends);
        Collections.sort(all, (a, b) -> a.today != b.today ? b.today - a.today : a.month != b.month ? b.month - a.month : a.name.compareTo(b.name));
        for (Friends.Friend f : all) friends.addView(row(f.me ? f.name + " (you)" : f.name, f.streak + "-day streak, " + minutesOf(f.month) + " this month", text(minutesOf(f.today), 20, f.me ? BLUE : Color.WHITE), f.me ? null : () -> dialog(f.name).setMessage(minutesOf(f.today) + " today. " + f.streak + "-day streak. " + minutesOf(f.month) + " this month.").setNeutralButton("Block", (x, i) -> Friends.act("block", f.name, "Blocked. They won’t be told.")).setNegativeButton("Remove friend", (x, i) -> Friends.act("remove", f.name, "Removed.")).setPositiveButton("Close", null).show()));
        if (!Friends.message.isEmpty()) friends.addView(hint(Friends.message)); else if (d != null && d.friends.isEmpty()) friends.addView(hint("Add a friend to see them here."));
        friends.addView(header("Add a friend")); wide("Add by username", () -> username("Their username", "Add", n -> Friends.act("add", n, "Request sent.")));
        wide("Share my link", () -> startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, "Add me on Mid Focus: " + me.name + " https://jhamelarostad.github.io/mid-focus/?add=" + Uri.encode(me.name)), null)));
        if (d != null) for (String n : d.sent) friends.addView(row(n, "Waiting for an answer. Tap to cancel", null, () -> dialog("Cancel the request to " + n + "?").setNegativeButton("Keep it", null).setPositiveButton("Cancel request", (x, i) -> Friends.act("cancel", n, null)).show()));
        account(d, me);
    }
    private void account(Friends.Data d, Friends.Friend me) {
        friends.addView(header(me.name.isEmpty() ? "Account" : "@" + me.name));
        if (!me.name.isEmpty()) friends.addView(row("Change name", null, null, () -> { if (Friends.data != null && Friends.data.change > 0) say("You can change it in " + Friends.data.change + (Friends.data.change == 1 ? " day." : " days.")); else username("Change your username", "Save", Friends::rename); }));
        if (d != null && !d.blocked.isEmpty()) friends.addView(row("Blocked (" + d.blocked.size() + ")", null, null, () -> { String[] n = d.blocked.toArray(new String[0]); dialog("Tap to unblock").setItems(n, (x, i) -> Friends.act("unblock", n[i], "Unblocked.")).setNegativeButton("Close", null).show(); }));
        friends.addView(row("Sign out", null, null, Friends::signOut));
        friends.addView(row("Turn off Friends", "Deletes everything about you from the server", null, () -> dialog("Turn off Friends?").setMessage("Your username, friend list and totals are deleted from the server right away. Your own history stays on this phone.").setNegativeButton("Keep it", null).setPositiveButton("Turn off and delete", (x, i) -> Friends.turnOff()).show()));
    }
    private interface Named { void go(String n); }
    private void username(String title, String ok, Named f) {
        EditText e = field(this, "username", "", 21); e.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        typing(dialog(title).setView(pad(e)).setNegativeButton("Cancel", null).setPositiveButton(ok, (d, i) -> { String n = Core.lower(e.getText().toString()).replaceAll("[\\s@]", ""); if (!n.isEmpty()) f.go(n); }), e);
    }

    /* ---------- settings tab ---------- */
    private final List<Runnable> rows = new ArrayList<>();
    private interface Words { String get(); }
    private interface Yes { boolean get(); }

    private LinearLayout row(String title, String sub, View widget, Runnable tap) {
        LinearLayout r = line(), l = column(); r.setMinimumHeight(dp(56)); r.setPadding(dp(8), dp(6), dp(8), dp(6)); l.addView(text(title, 18, Color.WHITE)); if (sub != null) l.addView(text(sub, 14, 0xFFAAAAAA));
        r.addView(l, lp(0, WRAP, 1)); if (widget != null) r.addView(widget); if (tap != null) { r.setBackgroundResource(attr(android.R.attr.selectableItemBackground)); r.setOnClickListener(v -> tap.run()); } return r;
    }
    private void item(LinearLayout to, String title, Words sub, Runnable tap) { LinearLayout r = row(title, "", null, tap); TextView t = (TextView) ((LinearLayout) r.getChildAt(0)).getChildAt(1); rows.add(() -> { String s = sub.get(); show(r, s != null); if (s != null) { put(t, s); show(t, !s.isEmpty()); } }); to.addView(r); line(to); }
    private void line(LinearLayout to) { View v = new View(this); v.setBackgroundColor(0xFF2B2B2B); to.addView(v, lp(FILL, 1, 0)); }
    private void toggle(LinearLayout to, String title, String sub, Yes on, String key, boolean shared) {
        Switch s = new Switch(this); s.setClickable(false); s.setFocusable(false); s.setBackground(null); s.setContentDescription(title);
        LinearLayout r = row(title, sub, s, () -> Set.put(key, !on.get(), shared)); rows.add(() -> { if (s.isChecked() != on.get()) s.setChecked(on.get()); }); to.addView(r); line(to);
    }
    /* ---------- MarvelTubes clock ---------- */
    private String clockBusy = "";
    private void clock(String typed, String note) {
        if (!clockBusy.isEmpty()) return;
        if (!Tube.address().isEmpty()) { dialog("MarvelTubes clock").setMessage("Connected to " + Tube.name() + " at " + Tube.address() + "." + (Tube.news().isEmpty() ? "" : "\n\n" + Tube.news()) + "\n\nStart, pause and skip here, and the clock follows. Buttons on the clock don’t change this timer.").setNegativeButton("Disconnect", (d, i) -> { Tube.forget(); refresh(); }).setPositiveButton("Close", null).show(); return; }
        EditText f = field(this, "Address, such as 192.168.0.25", typed, 80); f.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        TextView about = hint(note.isEmpty() ? "For a MarvelTubes clock with a Pomodoro mode, on the same Wi-Fi as this phone. Your focus lengths replace the ones saved on the clock." : note);
        AlertDialog.Builder b = dialog("MarvelTubes clock").setView(pad(about, f)).setNegativeButton("Cancel", null).setNeutralButton("Find it", (d, i) -> join("Looking around on your Wi-Fi…", "", Tube::find)).setPositiveButton("Connect", (d, i) -> { String a = f.getText().toString(); join("Connecting…", a, () -> Tube.connect(a)); });
        if (typed.isEmpty()) b.show(); else typing(b, f);
    }
    private void join(String busy, String typed, App.Job j) {
        clockBusy = busy; refresh(); App.work(j, e -> { clockBusy = ""; if (isFinishing() || Engine.screen != this) return; refresh(); if (e == null) say("Connected to " + Tube.name() + "."); else clock(typed, e); });
    }

    private static String minutes(int n) { return n + (n == 1 ? " minute" : " minutes"); }

    private View settingsPage() {
        LinearLayout l = column();
        l.addView(header("Timer"));
        item(l, "Lengths", () -> Set.focus + " min focus, " + Set.brk + " min break, " + Set.lng + " min long break", this::lengths);
        item(l, "Cycles before a long break", () -> String.valueOf(Set.cycles), () -> number("Cycles before a long break", Set.cycles, 1, 10, 1, v -> Set.put("cycles", v, true)));
        toggle(l, "Start breaks by itself", null, () -> Set.autoBreak, "autoBreak", true); toggle(l, "Start focus by itself", "Not after a long break", () -> Set.autoFocus, "autoFocus", true);
        item(l, "Daily goal", () -> Set.goal == 0 ? "Off" : Core.dur(Set.goal * Core.MIN), () -> number("Daily goal in minutes", Set.goal, 0, 960, 15, v -> Set.put("goal", v, true)));
        item(l, "Week starts on", () -> new DateFormatSymbols().getWeekdays()[Set.week + 1], () -> { String[] n = new String[7]; System.arraycopy(new DateFormatSymbols().getWeekdays(), 1, n, 0, 7); choose("Week starts on", n, Set.week, i -> Set.put("week", i, true)); });

        l.addView(header("Ring")); String[] rings = new String[Set.RINGS.length]; for (int i = 0; i < rings.length; i++) rings[i] = Character.toUpperCase(Set.RINGS[i].charAt(0)) + Set.RINGS[i].substring(1);
        item(l, "Sound", () -> Character.toUpperCase(Set.ring.charAt(0)) + Set.ring.substring(1), () -> { int[] at = { java.util.Arrays.asList(Set.RINGS).indexOf(Set.ring) }; dialog("Sound").setSingleChoiceItems(rings, at[0], (d, i) -> { at[0] = i; Ringer.play(Set.RINGS[i], Math.max(20, Set.vol), false); }).setNegativeButton("Cancel", null).setPositiveButton("OK", (d, i) -> Set.put("ring", Set.RINGS[at[0]], true)).setOnDismissListener(d -> { Ringer.stop(); TimerService.refresh(); }).show(); });
        item(l, "Volume", () -> Set.vol == 0 ? "Silent" : Set.vol + "%", () -> { SeekBar b = new SeekBar(this); b.setMax(100); b.setProgress(Set.vol); b.setPadding(dp(24), dp(16), dp(24), dp(16)); dialog("Volume").setView(pad(b)).setNeutralButton("Try it", null).setNegativeButton("Cancel", null).setPositiveButton("OK", (d, i) -> Set.put("vol", b.getProgress(), false)).setOnDismissListener(d -> { Ringer.stop(); TimerService.refresh(); }).show().getButton(DialogInterface.BUTTON_NEUTRAL).setOnClickListener(v -> Ringer.play(Set.ring, b.getProgress(), false)); });
        toggle(l, "Vibrate", null, () -> Set.vibrate, "vibrate", false); toggle(l, "Ring in silent mode", "Uses the alarm volume", () -> Set.silent, "silent", false);

        l.addView(header("Screen")); toggle(l, "Keep the screen on", "While the timer runs", () -> Set.awake, "awake", false);
        int[] secs = { 0, 5, 10, 20, 30, 60, 120 }; String[] names = { "Never", "5 seconds", "10 seconds", "20 seconds", "30 seconds", "1 minute", "2 minutes" };
        item(l, "Black screen", () -> Set.black == 0 ? "Never" : "After " + (Set.black % 60 == 0 ? minutes(Set.black / 60) : Set.black + " seconds") + " without a touch", () -> { int at = 0; for (int i = 0; i < secs.length; i++) if (secs[i] == Set.black) at = i; choose("Black screen after", names, at, i -> Set.put("black", secs[i], true)); });
        item(l, "Show the black screen now", () -> "Tap it to come back", this::enterBlack);

        l.addView(header("Google Drive sync")); ProgressBar busy = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal); busy.setIndeterminate(true); l.addView(busy, lp(FILL, WRAP, 0)); rows.add(() -> show(busy, Drive.busy));
        item(l, "Connect Google Drive", () -> Drive.on() ? null : Drive.message.isEmpty() ? "Same history as Mid Focus, in a hidden folder of your own Drive" : Drive.message, () -> { if (!Drive.busy) Drive.connect(this, false); });
        item(l, "Sign-in page not working?", () -> Drive.on() || Drive.busy ? null : "If your browser can’t open it or calls it unsafe, don’t skip the warning. Tap here to use another phone, or try Firefox", () -> signInOther(false));
        item(l, "Sync now", () -> !Drive.on() ? null : Drive.email() + (Drive.busy || !Drive.message.isEmpty() ? "\n" + Drive.message : Drive.last() == 0 ? "\nNot synced yet" : "\nLast synced " + (Core.dayKey(Drive.last()).equals(Core.dayKey(Engine.now())) ? "" : nice(Core.dayKey(Drive.last())) + ", ") + Engine.time(Drive.last())), Drive::now);
        item(l, "Disconnect", () -> Drive.on() ? "Your history stays on this phone" : null, () -> { if (!Drive.busy) dialog("Disconnect Google Drive?").setMessage("Your history stays on this phone and in your Drive.").setNegativeButton("Cancel", null).setPositiveButton("Disconnect", (d, i) -> Drive.disconnect()).show(); });
        item(l, "Delete the Drive copy", () -> Drive.on() ? "Also removes what Mid Focus saved there" : null, () -> dialog("Delete the copy in your Google Drive?").setMessage("What’s on this phone stays, and sync turns off here.").setNegativeButton("Cancel", null).setPositiveButton("Delete", (d, i) -> Drive.wipe()).show());

        l.addView(header("Backup")); item(l, "Save a backup", () -> "Mid Focus can open it too", () -> files(new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("application/json").putExtra(Intent.EXTRA_TITLE, "meh-focus-" + Core.dayKey(Engine.now()) + ".json"), SAVE));
        item(l, "Load a backup", () -> "From Meh Focus or Mid Focus. It only adds, never replaces", () -> files(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*"), OPEN));
        item(l, "Erase everything", () -> "", () -> dialog("Erase everything?").setMessage("Your sessions, subjects, notes, exams and settings will be gone from this phone. This can’t be undone. A copy in your Google Drive stays there.").setNegativeButton("Cancel", null).setPositiveButton("Erase", (d, i) -> { if (Drive.busy) { say("Wait for the sync to finish."); return; } Drive.message = ""; Engine.erase(); say("Erased."); }).show());

        l.addView(header("App")); item(l, "Run in the background", () -> App.<PowerManager>service(POWER_SERVICE).isIgnoringBatteryOptimizations(getPackageName()) ? "Allowed" : "Tap to allow, so the timer isn’t stopped to save battery", this::battery);
        toggle(l, "Look for updates daily", null, () -> Set.updates, "updates", false); item(l, "Check for updates", () -> "Version " + BuildConfig.VERSION_NAME, () -> check(true));
        item(l, "MarvelTubes clock", () -> !clockBusy.isEmpty() ? clockBusy : Tube.address().isEmpty() ? "Shows your focus and breaks on a clock in your home" : Tube.news().isEmpty() ? "Connected to " + Tube.name() : Tube.news(), () -> clock("", ""));
        item(l, "About", () -> "", () -> dialog("Meh Focus").setMessage("The light version of Just a Mid Focus App, by Jhamelar Ostad.\nBuilt with Claude Opus 5.6.\n\nFree, no ads. Your history stays on this phone unless you turn on sync or Friends.\n\nThe ring “Hassium” is based on the alarm sound from the Android Open Source Project, under the Apache License 2.0, and was changed: the tune was replayed with a new sound.")
                .setNeutralButton("License", (d, i) -> { try (InputStream in = getAssets().open("hassium-license.txt")) { dialog("License").setMessage(Net.read(in, 1 << 20)).setPositiveButton("Close", null).show(); } catch (IOException e) { say("Couldn’t open it."); } }).setPositiveButton("Close", null).show());
        return l;
    }
    private void signInOther(boolean friends) {
        ProgressBar p = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal); p.setIndeterminate(true); LinearLayout l = (LinearLayout) pad(p); Drive.Other[] o = new Drive.Other[1]; boolean[] gone = new boolean[1];
        AlertDialog d = dialog("Scan with another phone").setView(l).setNegativeButton("Cancel", null).setOnDismissListener(x -> { gone[0] = true; if (o[0] != null) o[0].off = true; }).show();
        Drive.other(friends, x -> {
            o[0] = x; if (gone[0] || isFinishing()) { x.off = true; return; }
            LinearLayout r = column(); r.setGravity(Gravity.CENTER_HORIZONTAL); r.addView(new QrView(this, x.link), lp(WRAP, WRAP, 0)); TextView n = text("Pick " + x.number, 28, BLUE); n.setPadding(0, dp(8), 0, dp(4)); r.addView(n);
            r.addView(text("The other phone asks which number is on your TV. That means this phone.", 14, 0xFFAAAAAA)); l.addView(r, 0, lp(FILL, WRAP, 0));
        }, e -> { gone[0] = true; if (!isDestroyed() && d.isShowing()) d.dismiss(); if (e != null) say(e); });
    }
    private void choose(String title, String[] names, int at, Index f) { dialog(title).setSingleChoiceItems(names, at, (d, i) -> { d.dismiss(); f.at(i); }).setNegativeButton("Cancel", null).show(); }
    private NumberPicker picker(int v, int lo, int hi, int by) {
        NumberPicker p = new NumberPicker(this); p.setMinValue(0); p.setMaxValue((hi - lo) / by); String[] s = new String[(hi - lo) / by + 1]; for (int i = 0; i < s.length; i++) s[i] = String.valueOf(lo + i * by); p.setDisplayedValues(s); p.setValue((v - lo) / by); p.setWrapSelectorWheel(false); p.setDescendantFocusability(ViewGroup.FOCUS_BLOCK_DESCENDANTS); return p;
    }
    private void number(String title, int v, int lo, int hi, int by, Index f) { NumberPicker p = picker(v, lo, hi, by); FrameLayout b = new FrameLayout(this); b.addView(p, new FrameLayout.LayoutParams(WRAP, WRAP, Gravity.CENTER)); dialog(title).setView(b).setNegativeButton("Cancel", null).setPositiveButton("OK", (d, i) -> f.at(lo + p.getValue() * by)).show(); }
    private void lengths() {
        String[] n = { "Focus", "Break", "Long break" }; int[] v = { Set.focus, Set.brk, Set.lng }, hi = { 180, 60, 90 }; NumberPicker[] p = new NumberPicker[3]; LinearLayout r = new LinearLayout(this);
        for (int i = 0; i < 3; i++) { LinearLayout c = column(); c.setGravity(Gravity.CENTER_HORIZONTAL); TextView t = text(n[i], 14, BLUE); t.setPadding(0, dp(12), 0, 0); t.setGravity(Gravity.CENTER); c.addView(t); c.addView(p[i] = picker(v[i], 1, hi[i], 1), lp(dp(72), WRAP, 0)); r.addView(c, lp(0, WRAP, 1)); }
        dialog("Minutes").setView(r).setNegativeButton("Cancel", null).setPositiveButton("OK", (d, i) -> { String[] k = { "focus", "short", "long" }; for (int j = 0; j < 3; j++) if (p[j].getValue() + 1 != v[j]) Set.put(k[j], p[j].getValue() + 1, true); if (!Engine.idle()) say("New lengths start from the next round."); }).show();
    }
    @SuppressLint("BatteryLife")
    private void battery() {
        try { startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName()))); }
        catch (ActivityNotFoundException e) { startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); }
    }

    /* ---------- backup files ---------- */
    private void files(Intent i, int code) { try { startActivityForResult(i.addCategory(Intent.CATEGORY_OPENABLE), code); } catch (ActivityNotFoundException e) { say("This phone has no file picker."); } }
    @Override protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data); Uri u = result == RESULT_OK && data != null ? data.getData() : null; if (u == null) return;
        if (code == SAVE) {
            String text; try { text = Core.write(Engine.db, Set.shared() == null ? new JSONObject().put("dv", 2).put("focus", Set.focus).put("short", Set.brk).put("long", Set.lng).put("cycles", Set.cycles).put("goal", Set.goal).put("week", Set.week) : Set.shared(), Set.at); } catch (Exception e) { return; }
            App.work(() -> { try (OutputStream o = getContentResolver().openOutputStream(u)) { o.write(text.getBytes(Engine.UTF8)); } }, e -> say(e == null ? "Backup saved." : "Couldn’t save the backup there."));
        } else if (code == OPEN) {
            Core.Db[] got = new Core.Db[1];
            App.work(() -> { try (InputStream in = getContentResolver().openInputStream(u)) { got[0] = Core.clean(new JSONObject(Net.read(in, 30 << 20)), Engine.now()); } }, e -> {
                if (e != null) { say("That file isn’t a Meh Focus or Mid Focus backup."); return; }
                int before = Engine.db.sessions.size(); boolean empty = before == 0 && Engine.db.subjects.isEmpty(); Core.merge(Engine.db, got[0], Engine.now()); Engine.saveDb(true);
                if (empty && got[0].settings != null) Set.receive(got[0].settings, Engine.now(), true); else Engine.sync();
                int n = Engine.db.sessions.size() - before; say(n > 0 ? "Backup added." : "Nothing new in that backup.");
            });
        }
    }

    /* ---------- updates ---------- */
    private boolean checking;
    private void autoUpdate() { long last = App.prefs().getLong("checked", 0), now = Engine.now(); if (Set.updates && Engine.idle() && (now - last > Core.DAY || last > now)) check(false); }
    private void check(boolean byHand) {
        if (checking) return; checking = true; if (byHand) say("Checking…"); Updater.Found[] got = new Updater.Found[1];
        App.work(() -> got[0] = Updater.check(), e -> {
            checking = false; if (e == null) App.prefs().edit().putLong("checked", Engine.now()).apply();
            if (isFinishing() || Engine.screen != this) return;
            if (e != null || got[0] == null) { if (byHand) say(e != null ? e : "You have the newest version."); return; }
            if (!byHand && (!Engine.idle() || !focused)) return; offer(got[0]);
        });
    }
    private void offer(Updater.Found u) {
        String notes = u.notes.replaceAll("[#*`>]", "").trim();
        dialog("Version " + u.version + " is out").setMessage((notes.length() > 2000 ? notes.substring(0, 2000) : notes) + "\n\n" + Math.max(1, u.size / 1024) + " KB").setNegativeButton("Later", null).setPositiveButton("Update", (d, i) -> {
            if (Engine.run) { say("Your timer is running. Update when it’s done."); return; }
            if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) { say("Allow Meh Focus to install updates, then come back."); startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName()))); return; }
            ProgressBar p = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal); p.setMax(100); AlertDialog b = dialog("Downloading").setView(pad(p)).setCancelable(false).show();
            App.work(() -> Updater.install(u, p::setProgress), e -> { if (!isDestroyed()) { b.dismiss(); if (e != null) say(e); } });
        }).show();
    }

    /* ---------- the black screen ---------- */
    private FrameLayout black; private ClockView blackClock; private long shiftAt;
    private final Runnable dark = () -> { if (focused && Engine.run && page == 0) enterBlack(); };
    private void restDark() { App.MAIN.removeCallbacks(dark); if (Engine.run && Set.black > 0 && black == null && page == 0) App.MAIN.postDelayed(dark, Set.black * 1000L); }
    @Override public void onUserInteraction() { super.onUserInteraction(); if (Ringer.playing()) { Ringer.stop(); TimerService.refresh(); } restDark(); }
    @Override public void onWindowFocusChanged(boolean on) { super.onWindowFocusChanged(on); focused = on; if (on) { restDark(); if (black != null) hideBars(); } }

    @SuppressLint("ClickableViewAccessibility")
    private void enterBlack() {
        if (black != null) return;
        black = new FrameLayout(this); black.setBackgroundColor(Color.BLACK); black.setClickable(true); black.setOnClickListener(v -> leaveBlack());
        blackClock = new ClockView(this, 0xFFC8C8C8, 0xFF2A93BA, 190); FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(FILL, WRAP, Gravity.CENTER); p.leftMargin = p.rightMargin = dp(24); black.addView(blackClock, p);
        /* over everything, action bar included, and what's underneath isn't drawn at all */
        ((ViewGroup) getWindow().getDecorView()).addView(black, new FrameLayout.LayoutParams(FILL, FILL)); root.setVisibility(View.INVISIBLE); hideBars(); shift(Engine.now()); awake(); draw();
    }
    private void hideBars() { getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE); }
    /** Moves the time a little every minute so no pixel stays lit in one place. */
    private void shift(long now) { shiftAt = now / 60000; double a = shiftAt % 60 * 2.4; blackClock.setTranslationX((float) (Math.cos(a) * dp(14))); blackClock.setTranslationY((float) (Math.sin(a * 1.7) * dp(40))); }
    private void leaveBlack() {
        if (black == null) return; ((ViewGroup) getWindow().getDecorView()).removeView(black); black = null; blackClock = null; root.setVisibility(View.VISIBLE); getWindow().getDecorView().setSystemUiVisibility(0); refresh();
    }
    @Override public void onBackPressed() { if (black != null) leaveBlack(); else moveTaskToBack(true); }
    @Override public boolean onKeyDown(int code, KeyEvent e) { if (black != null && code == KeyEvent.KEYCODE_ENTER) { leaveBlack(); return true; } return super.onKeyDown(code, e); }
}
