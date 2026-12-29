package io.github.jhamelarostad.mehfocus;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** A timer that was running when the phone restarted, or when the app was updated, goes on. */
public class Boot extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        String a = String.valueOf(i.getAction());
        if (!a.equals(Intent.ACTION_BOOT_COMPLETED) && !a.equals(Intent.ACTION_MY_PACKAGE_REPLACED)) return;
        if (Engine.run) { Engine.tick(); if (Engine.run) Engine.sync(); }
    }
}
