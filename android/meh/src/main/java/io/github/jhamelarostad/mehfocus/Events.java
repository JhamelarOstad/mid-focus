package io.github.jhamelarostad.mehfocus;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.PowerManager;

/** The alarm, the notification buttons and the installer's answers. Not reachable by other apps. */
public class Events extends BroadcastReceiver {
    static PendingIntent intent(String what) {
        return PendingIntent.getBroadcast(App.it, 0, new Intent(App.it, Events.class).setAction(what).addFlags(Intent.FLAG_RECEIVER_FOREGROUND), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    @SuppressWarnings("deprecation")
    @Override public void onReceive(Context c, Intent i) {
        switch (String.valueOf(i.getAction())) {
            case "end":
                /* long enough to load the ring; the player keeps the phone awake after that */
                App.<PowerManager>service(Context.POWER_SERVICE).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "mehfocus:end").acquire(10000);
                /* some phones deliver a few milliseconds early */
                long early = Engine.endAt() - Engine.now();
                if (Engine.run && early > 0 && early < 2000) App.MAIN.postDelayed(Engine::tick, early + 1); else Engine.tick();
                break;
            case "pause": Engine.pause(); break;
            case "start": TimerService.clearAlert(); Engine.start(); break;
            case "hush": Ringer.stop(); TimerService.refresh(); break;
            case "installed":
                int s = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
                if (s == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                    Intent ask = i.getParcelableExtra(Intent.EXTRA_INTENT);
                    if (ask != null && MainActivity.current != null) MainActivity.current.startActivity(ask);
                } else if (s != PackageInstaller.STATUS_SUCCESS && Engine.screen != null) Engine.screen.say(s == PackageInstaller.STATUS_FAILURE_ABORTED ? "Update cancelled." : "Android couldn’t install the update.");
                break;
            default:
        }
    }
}
