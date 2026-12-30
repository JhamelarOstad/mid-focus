package io.github.jhamelarostad.midfocus;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.NotificationManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

import org.json.JSONException;
import org.json.JSONObject;

/** The permissions the app asks for, and where to grant each one. */
final class Setup {
    private Setup() {}

    static JSONObject state() throws JSONException {
        return new JSONObject()
                .put("notify", App.it.getSystemService(NotificationManager.class).areNotificationsEnabled())
                .put("alarm", exact())
                .put("full", full())
                .put("dnd", Dnd.allowed())
                .put("battery", App.it.getSystemService(PowerManager.class).isIgnoringBatteryOptimizations(App.it.getPackageName()))
                .put("install", App.it.getPackageManager().canRequestPackageInstalls());
    }

    static boolean exact() { return Build.VERSION.SDK_INT < 31 || App.it.getSystemService(AlarmManager.class).canScheduleExactAlarms(); }

    /** Without this Android 14 and later show a ringing alarm only as a notification on the locked screen, not as a full screen with Stop and Snooze. */
    static boolean full() { return Build.VERSION.SDK_INT < 34 || App.it.getSystemService(NotificationManager.class).canUseFullScreenIntent(); }

    @SuppressLint("BatteryLife")
    static void ask(Activity a, String what) {
        Uri me = Uri.parse("package:" + a.getPackageName());
        switch (what) {
            case "notify" -> { if (Build.VERSION.SDK_INT >= 33) a.requestPermissions(new String[] { Manifest.permission.POST_NOTIFICATIONS }, MainActivity.NOTIFY); else notificationSettings(a); }
            case "alarm" -> { if (Build.VERSION.SDK_INT >= 31) go(a, new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, me)); }
            case "full" -> { if (Build.VERSION.SDK_INT >= 34) go(a, new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, me)); }
            case "dnd" -> go(a, new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS));
            case "tune" -> go(a, Build.VERSION.SDK_INT >= 30 ? new Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS).putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, Tune.access().flattenToString()) : new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
            case "info" -> go(a, new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, me));
            case "battery" -> go(a, new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, me));
            case "install" -> go(a, new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, me));
            default -> { }
        }
    }

    static void notificationSettings(Activity a) { go(a, new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, a.getPackageName())); }

    private static void go(Activity a, Intent i) {
        try { a.startActivity(i); }
        catch (ActivityNotFoundException e) { a.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + a.getPackageName()))); }
    }
}
