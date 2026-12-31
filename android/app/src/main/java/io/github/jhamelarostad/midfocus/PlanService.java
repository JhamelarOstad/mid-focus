package io.github.jhamelarostad.midfocus;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

/** The day plan that makes itself, at sunrise or at a set time, if the person chose that. The page asks the AI (planner.js); this wakes it up
    and stays until it's done, because without such a service a sleeping phone gives an app no internet. */
public class PlanService extends Service {
    private static final int ID = 7, READY = 8;
    private static final long LIMIT = 150000;
    private static PlanService now;
    private static final Runnable GIVE_UP = () -> done(false);

    static void at(long at) {
        if (App.prefs().getLong("planAt", 0) == at) return;
        App.prefs().edit().putLong("planAt", at).apply();
        set(at);
    }

    /** Alarms are forgotten on a restart. */
    static void resume() { long at = App.prefs().getLong("planAt", 0); if (at > 0) set(Math.max(at, System.currentTimeMillis() + 60000)); }

    private static void set(long at) {
        AlarmManager m = App.it.getSystemService(AlarmManager.class);
        PendingIntent i = Events.intent("plan");
        m.cancel(i);
        if (at <= 0) return;
        if (Setup.exact()) m.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, i); else m.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, i);
    }

    static void fire() {
        App.prefs().edit().remove("planAt").apply();
        App.it.getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "midfocus:plan").acquire(LIMIT);
        /* Without the exact alarm permission Android refuses this. The page still tries, and again when the app is opened. */
        try { App.it.startForegroundService(new Intent(App.it, PlanService.class)); } catch (IllegalStateException | SecurityException e) { Web.js("Native.planWake()"); }
    }

    static void done(boolean made) {
        Web.MAIN.removeCallbacks(GIVE_UP);
        if (now != null) now.stopSelf();
        if (!made || MainActivity.visible) return;
        NotificationManager m = App.it.getSystemService(NotificationManager.class);
        m.createNotificationChannel(new NotificationChannel("plan", "Day plan", NotificationManager.IMPORTANCE_DEFAULT));
        PendingIntent open = PendingIntent.getActivity(App.it, READY, new Intent(App.it, MainActivity.class).putExtra("card", "plan").putExtra("id", ""), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        m.notify(READY, new Notification.Builder(App.it, "plan").setSmallIcon(R.drawable.note).setColor(App.it.getColor(R.color.purple)).setContentTitle("Your plan for today is ready.").setContentText("Look through it and add what you like.").setContentIntent(open).setAutoCancel(true).build());
    }

    @Override public int onStartCommand(Intent i, int flags, int id) {
        now = this;
        Notification n = TimerService.quiet("Making your plan for today");
        try { if (Build.VERSION.SDK_INT >= 34) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE); else startForeground(ID, n); }
        catch (IllegalStateException e) { stopSelf(); return START_NOT_STICKY; }
        Web.MAIN.postDelayed(GIVE_UP, LIMIT);
        Web.js("Native.planWake()");
        return START_NOT_STICKY;
    }

    @Override public void onDestroy() { now = null; stopForeground(STOP_FOREGROUND_REMOVE); super.onDestroy(); }
    @Override public IBinder onBind(Intent i) { return null; }
}
