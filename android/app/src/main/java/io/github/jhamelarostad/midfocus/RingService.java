package io.github.jhamelarostad.midfocus;

import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

import org.json.JSONObject;

/** Plays the ring of a reminder while the app is out of sight. Android 17 mutes a background app that has no such service.
    It is over in a few seconds, before Android would show its notification. */
public class RingService extends Service {
    private static final int ID = 6;

    static void ring() {
        /* Android refuses this only without the exact alarm permission. */
        try { App.it.startForegroundService(new Intent(App.it, RingService.class)); } catch (IllegalStateException | SecurityException e) { play(); }
    }

    private static void play() {
        JSONObject p = TimerService.plan();
        Ringer.play(p.optString("ring", "hassium"), p.optInt("vol", 80), p.optBoolean("vibrate", true));
    }

    @Override public int onStartCommand(Intent i, int flags, int id) {
        try { if (Build.VERSION.SDK_INT >= 34) startForeground(ID, TimerService.quiet("Reminder"), ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE); else startForeground(ID, TimerService.quiet("Reminder")); }
        catch (IllegalStateException e) { stopSelf(); return START_NOT_STICKY; }
        play();
        if (Ringer.playing()) Ringer.after = this::stopSelf; else stopSelf();
        return START_NOT_STICKY;
    }

    @Override public void onDestroy() { stopForeground(STOP_FOREGROUND_REMOVE); super.onDestroy(); }
    @Override public IBinder onBind(Intent i) { return null; }
}
