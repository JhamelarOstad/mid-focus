package io.github.jhamelarostad.midfocus;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.os.PowerManager;
import android.text.format.DateFormat;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/** Keeps the page alive while a timer runs, shows the countdown, and wakes the phone at the end.
    The page decides everything; this only knows the last plan it sent. */
public class TimerService extends Service {
    private static final int LIVE = 1, UP = 2;
    private static final String C_LIVE = "timer", C_UP = "up";
    static boolean running;
    private static boolean waking;
    private static JSONObject plan;

    static JSONObject plan() {
        if (plan == null) try { plan = new JSONObject(App.prefs().getString("plan", "{}")); } catch (JSONException e) { plan = new JSONObject(); }
        return plan;
    }

    static void plan(String json) {
        try { plan = new JSONObject(json); } catch (JSONException e) { return; }
        App.prefs().edit().putString("plan", json).apply();
        if (plan.optBoolean("run")) waking = false;
        alarm();
        Dnd.sync();
        Discord.sync();
        refresh();
        Widgets.refresh();
        Tube.plan(plan);
    }

    /** A button on a widget. The page may have to start first. Android lets a tap start the service only right away, so it waits for the page here. */
    static void wake(String js) {
        if (!Web.loaded() && !running) {
            waking = true;
            try { App.it.startForegroundService(new Intent(App.it, TimerService.class)); } catch (IllegalStateException | SecurityException e) { /* the page still starts, only less safely */ }
            Web.MAIN.postDelayed(() -> { if (waking) { waking = false; refresh(); } }, 20000);
        }
        Web.js(js);
    }

    /** A paused timer keeps its notification only while the app is out of sight, so it can be resumed from there. */
    static void refresh() {
        if (waking) return;
        JSONObject p = plan();
        boolean want = p.optBoolean("run") || p.optBoolean("paused") && running && !MainActivity.visible;
        Intent i = new Intent(App.it, TimerService.class);
        /* The service itself stops a moment later. If a new round starts before that, it has to be started again. */
        if (!want) { running = false; App.it.stopService(i); return; }
        if (running) { manager().notify(LIVE, live()); move(); return; }
        /* Android refuses this only from the background; the alarm still rings then. */
        try { App.it.startForegroundService(i); } catch (IllegalStateException | SecurityException e) { manager().notify(LIVE, live()); }
    }

    /** Alarms are forgotten on a restart, so set it again. */
    static void resume() { if (plan().optBoolean("run")) { alarm(); refresh(); } }

    private static void alarm() {
        AlarmManager m = App.it.getSystemService(AlarmManager.class);
        PendingIntent end = Events.intent("end");
        JSONObject p = plan();
        m.cancel(end);
        if (!p.optBoolean("run") || p.optBoolean("watch")) return;
        long at = p.optLong("at");
        /* The only kind of alarm that is never delayed in deep sleep, even when short rounds follow each other. */
        if (Setup.exact()) m.setAlarmClock(new AlarmManager.AlarmClockInfo(at, screen()), end);
        else m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, end);
    }

    /** The end was reached. The page rings and moves on; if it doesn't answer, ring from here. */
    static void end() {
        App.it.getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "midfocus:end").acquire(20000);
        JSONObject p = plan();
        long at = p.optLong("at");
        Web.js("tick()");
        Web.MAIN.postDelayed(() -> {
            if (Ringer.last >= at - 1000 || plan().optLong("at") != at || !plan().optBoolean("run")) return;
            Discord.off();
            Dnd.off(); /* the round is over, whatever became of the page */
            Ringer.play(p.optString("ring", "hassium"), p.optInt("vol", 80), p.optBoolean("vibrate", true));
            alert(p.optBoolean("focus") ? "Focus done." : "Break’s over.", "Open the app to go on.");
        }, 6000);
    }

    static void alert(String title, String text) {
        if (MainActivity.visible) return;
        channels();
        manager().notify(UP, new Notification.Builder(App.it, C_UP).setSmallIcon(R.drawable.note).setColor(App.it.getColor(R.color.purple)).setContentTitle(title).setContentText(text)
                .setCategory(Notification.CATEGORY_ALARM).setVisibility(Notification.VISIBILITY_PUBLIC).setContentIntent(screen()).setDeleteIntent(Events.intent("hush")).setAutoCancel(true).setTimeoutAfter(15 * 60000).build());
    }

    /** A silent notification for a service that is over in seconds. Android 12 and later wait ten seconds before they show it. */
    static Notification quiet(String title) {
        channels();
        return new Notification.Builder(App.it, C_LIVE).setSmallIcon(R.drawable.note).setColor(App.it.getColor(R.color.purple)).setContentTitle(title).setContentIntent(screen()).build();
    }

    static void clearAlert() { manager().cancel(UP); }

    private static NotificationManager manager() { return App.it.getSystemService(NotificationManager.class); }

    private static void channels() {
        NotificationChannel live = new NotificationChannel(C_LIVE, "Running timer", NotificationManager.IMPORTANCE_LOW), up = new NotificationChannel(C_UP, "Time’s up", NotificationManager.IMPORTANCE_HIGH);
        live.setShowBadge(false);
        up.setSound(null, null); /* the app plays the chosen ring itself */
        up.enableVibration(false);
        for (NotificationChannel c : new NotificationChannel[] { live, up }) { c.setBypassDnd(true); /* our own countdown and end; Android heeds it only with the Do Not Disturb permission */ c.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC); manager().createNotificationChannel(c); }
    }

    static PendingIntent screen() {
        Intent i = App.it.getPackageManager().getLaunchIntentForPackage(App.it.getPackageName());
        if (i == null) i = App.it.getPackageManager().getLeanbackLaunchIntentForPackage(App.it.getPackageName());
        return PendingIntent.getActivity(App.it, 0, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** 16:55, or 1:02:03. Rounded up like the app's own clock when it counts down. */
    static String clock(long ms) {
        long s = (Math.max(0, ms) + (plan().optBoolean("watch") ? 0 : 999)) / 1000;
        return s < 3600 ? String.format(Locale.ROOT, "%02d:%02d", s / 60, s % 60) : String.format(Locale.ROOT, "%d:%02d:%02d", s / 3600, s / 60 % 60, s % 60);
    }

    /** How far the round is, of 1000. Android 16 has a bar made for this, with the app's logo moving along it. */
    private static void bar(Notification.Builder b, int at, String color) {
        if (Build.VERSION.SDK_INT < 36) { b.setProgress(1000, at, false); return; }
        int c = App.it.getColor(R.color.purple);
        try { if (!color.isEmpty()) c = Color.parseColor(color); } catch (IllegalArgumentException e) { /* stays purple */ }
        b.setStyle(new Notification.ProgressStyle().addProgressSegment(new Notification.ProgressStyle.Segment(1000).setColor(c)).setProgress(at).setProgressTrackerIcon(Icon.createWithResource(App.it, R.mipmap.icon)));
    }

    /** The bar doesn't move by itself. This rests while the phone sleeps and wakes nothing. */
    private static final Runnable MOVE = () -> { if (!running) return; JSONObject p = plan(); if (p.optBoolean("run") && !p.optBoolean("watch")) { manager().notify(LIVE, live()); Widgets.timer(); } move(); };
    private static void move() {
        Web.MAIN.removeCallbacks(MOVE);
        if (running && plan().optBoolean("run")) Web.MAIN.postDelayed(MOVE, Math.max(5000, Math.min(30000, plan().optLong("len") / 100)));
    }

    private static Notification live() {
        channels();
        JSONObject p = plan();
        boolean run = p.optBoolean("run"), watch = p.optBoolean("watch");
        Notification.Builder b = new Notification.Builder(App.it, C_LIVE).setSmallIcon(R.drawable.note).setColor(App.it.getColor(R.color.purple))
                .setContentTitle(p.optString("name", "Mid Focus")).setContentIntent(screen()).setOngoing(true).setOnlyAlertOnce(true)
                .setCategory(Build.VERSION.SDK_INT >= 31 ? Notification.CATEGORY_STOPWATCH : Notification.CATEGORY_PROGRESS).setVisibility(Notification.VISIBILITY_PUBLIC);
        long len = p.optLong("len"), left = run ? p.optLong("at") - System.currentTimeMillis() : p.optLong("left");
        if (!run) b.setContentTitle(p.optString("name", "Mid Focus") + " paused");
        List<String> says = new ArrayList<>();
        if (!run) says.add(clock(left) + (watch ? "" : " left"));
        else if (!watch) says.add("Until " + DateFormat.getTimeFormat(App.it).format(new Date(p.optLong("at"))));
        for (String k : new String[] { "sub", "cycle" }) if (!p.optString(k).isEmpty()) says.add(p.optString(k));
        b.setContentText(String.join(" · ", says));
        if (!watch && len > 0) bar(b, (int) Math.max(0, Math.min(1000, 1000 - left * 1000 / len)), p.optString("color"));
        /* The chip in the status bar: Android counts down by itself, but a paused time has to be written. */
        if (!run && Build.VERSION.SDK_INT >= 36) b.setShortCriticalText(clock(left));
        if (run) b.setWhen(p.optLong("at")).setShowWhen(true).setUsesChronometer(true).setChronometerCountDown(!watch); else b.setShowWhen(false);
        b.addAction(new Notification.Action.Builder(Icon.createWithResource(App.it, R.drawable.note), run ? "Pause" : "Resume", Events.intent(run ? "pause" : "resume")).build());
        b.addAction(new Notification.Action.Builder(Icon.createWithResource(App.it, R.drawable.note), watch ? "Finish" : p.optBoolean("focus") ? "Skip to break" : "Skip to focus", Events.intent("skip")).build());
        if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        /* Asks for a Live Update on Android 16 and later. Older versions ignore it. */
        Bundle x = new Bundle(); x.putBoolean("android.requestPromotedOngoing", true); b.addExtras(x);
        return b.build();
    }

    @Override public int onStartCommand(Intent i, int flags, int id) {
        running = true;
        Notification n = waking ? quiet("Starting") : live();
        try { if (Build.VERSION.SDK_INT >= 34) startForeground(LIVE, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE); else startForeground(LIVE, n); }
        catch (IllegalStateException e) { running = false; stopSelf(); return START_NOT_STICKY; }
        if (!waking && !plan().optBoolean("run") && !plan().optBoolean("paused")) { running = false; stopSelf(); return START_NOT_STICKY; }
        move();
        Web.get(); /* after the system restarted us there is no page yet */
        return START_STICKY;
    }

    @Override public void onDestroy() { stopForeground(STOP_FOREGROUND_REMOVE); super.onDestroy(); }
    @Override public IBinder onBind(Intent i) { return null; }
}
