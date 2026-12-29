package io.github.jhamelarostad.mehfocus;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.IBinder;

/** Shows the running timer as a notification, which also keeps Android from closing the app. It does nothing in between: no ticking, no wake lock.
    The end comes as an alarm-clock alarm, the only kind that is never late in deep sleep. */
public class TimerService extends Service {
    private static final int LIVE = 1, UP = 2;
    private static final String C_LIVE = "timer", C_UP = "up";
    private static boolean running, starting;

    static void alarm() {
        AlarmManager m = App.service(Context.ALARM_SERVICE); PendingIntent end = Events.intent("end");
        m.cancel(end);
        if (!Engine.run || Engine.watch) return;
        m.setAlarmClock(new AlarmManager.AlarmClockInfo(Engine.endAt(), screen()), end);
    }

    /** A paused timer keeps its notification only while the app is out of sight, so it can be resumed from there. */
    static void refresh() {
        Intent i = new Intent(App.it, TimerService.class);
        /* Android closes an app that stops a service it has just asked for, so one that is still starting stops itself in onStartCommand. */
        if (starting) return;
        if (!wanted()) { if (running) { running = false; App.it.stopService(i); } manager().cancel(LIVE); return; }
        if (running) { manager().notify(LIVE, live()); return; }
        /* Newer Androids may refuse this from the background; the alarm still rings then. */
        try { if (Build.VERSION.SDK_INT >= 26) App.it.startForegroundService(i); else App.it.startService(i); starting = true; } catch (IllegalStateException | SecurityException e) { manager().notify(LIVE, live()); }
    }

    private static boolean wanted() { return Engine.run || Ringer.playing() || !Engine.idle() && running && Engine.screen == null; }

    static void alert(String title, String text) {
        Notification.Builder b = builder(C_UP).setContentTitle(title).setContentText(text).setCategory(Notification.CATEGORY_ALARM).setDeleteIntent(Events.intent("hush")).setAutoCancel(true);
        /* before channels, only something that buzzes may drop down over other apps */
        if (Build.VERSION.SDK_INT < 26) b.setPriority(Notification.PRIORITY_HIGH).setVibrate(new long[0]); else b.setTimeoutAfter(15 * 60000);
        manager().notify(UP, b.build());
    }
    static void clearAlert() { manager().cancel(UP); }

    private static NotificationManager manager() { return App.service(Context.NOTIFICATION_SERVICE); }

    @SuppressWarnings("deprecation")
    private static Notification.Builder builder(String channel) {
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel c = new NotificationChannel(channel, channel.equals(C_UP) ? "Time’s up" : "Running timer", channel.equals(C_UP) ? NotificationManager.IMPORTANCE_HIGH : NotificationManager.IMPORTANCE_LOW);
            c.setSound(null, null); c.enableVibration(false); c.setShowBadge(false); /* the app plays the chosen ring itself */
            manager().createNotificationChannel(c); b = new Notification.Builder(App.it, channel);
        } else b = new Notification.Builder(App.it);
        return b.setSmallIcon(R.drawable.note).setColor(0xFF0099CC).setVisibility(Notification.VISIBILITY_PUBLIC).setContentIntent(screen());
    }

    static PendingIntent screen() { return PendingIntent.getActivity(App.it, 0, new Intent(App.it, MainActivity.class).setAction(Intent.ACTION_MAIN).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }

    @SuppressWarnings("deprecation")
    private static Notification live() {
        boolean run = Engine.run, watch = Engine.watch; String sub = Engine.phase.equals(Engine.FOCUS) && !Engine.sub.isEmpty() ? Engine.subName(Engine.sub) : "", text;
        Notification.Builder b = builder(C_LIVE).setOngoing(true).setOnlyAlertOnce(true).setCategory(Notification.CATEGORY_PROGRESS);
        if (run) {
            long at = watch ? Engine.now() - Engine.elapsed(Engine.now()) : Engine.endAt();
            /* Android 7 and newer count down by themselves. Older ones can only count up, so they get the end time. */
            boolean counts = watch || Build.VERSION.SDK_INT >= 24;
            text = watch ? sub : "Ends at " + Engine.time(at) + (sub.isEmpty() ? "" : ", " + sub);
            b.setShowWhen(counts); if (counts) b.setWhen(at).setUsesChronometer(true); if (Build.VERSION.SDK_INT >= 24) b.setChronometerCountDown(!watch);
        } else { b.setShowWhen(false); text = Engine.idle() ? "Ready when you are" : "Paused at " + Engine.face(Engine.now()) + (sub.isEmpty() ? "" : ", " + sub); }
        b.setContentTitle(Engine.phaseName()).setContentText(text);
        b.addAction(run ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play, run ? "Pause" : Engine.idle() ? "Start" : "Resume", Events.intent(run ? "pause" : "start"));
        return b.build();
    }

    @Override public int onStartCommand(Intent i, int flags, int id) {
        startForeground(LIVE, live()); running = true; starting = false;
        /* restarted by the system: catch up; stop if nothing runs any more */
        if (i == null) Engine.tick();
        if (!wanted()) { running = false; stopForeground(true); stopSelf(); }
        return START_STICKY;
    }
    @Override public void onDestroy() { stopForeground(true); super.onDestroy(); }
    @Override public IBinder onBind(Intent i) { return null; }
}
