package io.github.jhamelarostad.midfocus;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** After a restart or an update a running timer goes on and the alarms are set again. When the clock changes, so do they. */
public class Boot extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        String a = String.valueOf(i.getAction());
        if (a.equals(Intent.ACTION_TIME_CHANGED) || a.equals(Intent.ACTION_TIMEZONE_CHANGED)) { Cards.moved(); Widgets.refresh(); return; }
        if (!a.equals(Intent.ACTION_BOOT_COMPLETED) && !a.equals(Intent.ACTION_MY_PACKAGE_REPLACED)) return;
        Dnd.again();
        TimerService.resume();
        Cards.resume();
        PlanService.resume();
        Widgets.refresh();
    }
}
