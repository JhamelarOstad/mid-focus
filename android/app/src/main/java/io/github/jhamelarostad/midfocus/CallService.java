package io.github.jhamelarostad.midfocus;

import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

/** Keeps the microphone on in a room's call when another app is on the screen. Runs only while the person has their microphone turned on. */
public class CallService extends Service {
    private static final int ID = 44;

    static void set(boolean on) {
        Intent i = new Intent(App.it, CallService.class);
        if (!on) { App.it.stopService(i); return; }
        /* Without it the call still works while the app is open. */
        try { App.it.startForegroundService(i); } catch (IllegalStateException | SecurityException e) { /* stays without */ }
    }

    @Override public int onStartCommand(Intent i, int flags, int id) {
        try { if (Build.VERSION.SDK_INT >= 30) startForeground(ID, TimerService.quiet("Your microphone is on in the room’s call"), ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE); else startForeground(ID, TimerService.quiet("Your microphone is on in the room’s call")); }
        catch (IllegalStateException | SecurityException e) { stopSelf(); }
        return START_NOT_STICKY;
    }

    @Override public IBinder onBind(Intent i) { return null; }
}
