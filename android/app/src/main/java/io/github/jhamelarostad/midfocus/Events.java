package io.github.jhamelarostad.midfocus;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;

/** The alarm, the notification buttons and the installer's answers. Not reachable by other apps. */
public class Events extends BroadcastReceiver {
    static PendingIntent intent(String what) {
        return PendingIntent.getBroadcast(App.it, 0, new Intent(App.it, Events.class).setAction(what).addFlags(Intent.FLAG_RECEIVER_FOREGROUND), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    @SuppressWarnings("deprecation")
    @Override public void onReceive(Context c, Intent i) {
        switch (String.valueOf(i.getAction())) {
            case "end" -> TimerService.end();
            case "pause" -> Web.js("pause()");
            case "resume" -> Web.js("start()");
            case "skip" -> Web.js("Native.skip()");
            case "hush" -> Ringer.stop();
            case "cards" -> Cards.fire();
            case "plan" -> PlanService.fire();
            case "cardDone" -> Cards.pressed(i.getStringExtra("card"), true);
            case "cardLater" -> Cards.pressed(i.getStringExtra("card"), false);
            case "alarmStop" -> AlarmService.stop();
            case "alarmSnooze" -> AlarmService.snooze();
            case "wStart" -> TimerService.wake("start()");
            case "wPause" -> TimerService.wake("pause()");
            case "wSkip" -> TimerService.wake("Native.skip()");
            case "widget" -> Widgets.tap(i);
            case "widgets" -> Widgets.refresh();
            case "installed" -> {
                int s = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
                if (s == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                    Intent ask = i.getParcelableExtra(Intent.EXTRA_INTENT);
                    if (ask != null && MainActivity.current != null) MainActivity.current.startActivity(ask);
                } else if (s != PackageInstaller.STATUS_SUCCESS) Web.js("Native.installFailed(" + (s == PackageInstaller.STATUS_FAILURE_ABORTED) + ")");
            }
            default -> { }
        }
    }
}
