package io.github.jhamelarostad.midfocus;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.text.format.DateFormat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Date;

/** An alarm that is ringing. It goes on until it is stopped or snoozed, for five minutes at most. */
public class AlarmService extends Service {
    private static final int ID = 4, MISSED = 5, SNOOZE = 5;
    private static JSONArray now;
    private static MediaPlayer player;
    private static final Runnable GIVE_UP = () -> { JSONArray a = now; stop(); if (a != null) missed(a); };

    static boolean ringing() { return now != null; }

    static void ring(JSONArray alarms) {
        if (now == null) now = new JSONArray();
        for (int i = 0; i < alarms.length(); i++) now.put(alarms.opt(i));
        Web.MAIN.removeCallbacks(GIVE_UP);
        Web.MAIN.postDelayed(GIVE_UP, 5 * 60000);
        Cards.manager().cancel(MISSED);
        /* Android refuses this only without the exact alarm permission. The notification and the sound come anyway. */
        try { App.it.startForegroundService(new Intent(App.it, AlarmService.class)); } catch (IllegalStateException | SecurityException e) { Cards.manager().notify(ID, note()); sound(); }
        show();
    }

    /** Over the app itself Android would only show a small note, so the app opens the alarm screen. */
    static void show() { if (now != null && MainActivity.visible && MainActivity.current != null) MainActivity.current.startActivity(new Intent(MainActivity.current, AlarmActivity.class)); }

    static void stop() {
        now = null;
        Web.MAIN.removeCallbacks(GIVE_UP);
        if (player != null) { player.release(); player = null; }
        App.it.getSystemService(Vibrator.class).cancel();
        App.it.stopService(new Intent(App.it, AlarmService.class));
        Cards.manager().cancel(ID);
        if (AlarmActivity.current != null) AlarmActivity.current.finish();
    }

    static void snooze() {
        JSONArray a = now;
        stop();
        if (a != null) for (int i = 0; i < a.length(); i++) Cards.later(a.optJSONObject(i), SNOOZE);
    }

    /** Always as loud as an alarm, also in silent mode, and never fully quiet. */
    @SuppressLint("MissingPermission")
    @SuppressWarnings("deprecation")
    private static void sound() {
        Ringer.stop();
        if (player != null) return;
        JSONObject p = TimerService.plan();
        String ring = p.optString("ring", "hassium");
        float vol = Math.max(50, p.optInt("vol", 80)) / 100f;
        AudioAttributes at = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
        if (p.optBoolean("vibrate", true)) App.it.getSystemService(Vibrator.class).vibrate(VibrationEffect.createWaveform(new long[] { 0, 500, 500, 500, 1500 }, 0), at);
        MediaPlayer m = new MediaPlayer();
        try (AssetFileDescriptor f = App.it.getAssets().openFd("www/rings/" + (ring.matches("[a-z]+") ? ring : "hassium") + ".mp3")) {
            m.setAudioAttributes(at);
            m.setDataSource(f.getFileDescriptor(), f.getStartOffset(), f.getLength());
            m.setWakeMode(App.it, PowerManager.PARTIAL_WAKE_LOCK);
            m.setVolume(vol, vol);
            m.setLooping(true);
            m.prepare();
            m.start();
            player = m;
            App.prefs().edit().putLong("alarmRang", System.currentTimeMillis()).apply();
        } catch (Exception e) { m.release(); }
    }

    static String time() { return now == null || now.length() == 0 ? "" : DateFormat.getTimeFormat(App.it).format(new Date(now.optJSONObject(now.length() - 1).optLong("at"))); }
    static String names(JSONArray a) {
        StringBuilder s = new StringBuilder();
        for (int i = 0; a != null && i < a.length(); i++) { String t = a.optJSONObject(i).optString("text"); if (!t.isEmpty()) s.append(s.length() > 0 ? "\n" : "").append(t); }
        return s.length() > 0 ? s.toString() : "Alarm";
    }
    static String names() { return names(now); }

    private static Notification.Builder base(String title, String text) {
        Cards.channel();
        return new Notification.Builder(App.it, Cards.CHANNEL).setSmallIcon(R.drawable.note).setColor(App.it.getColor(R.color.purple)).setContentTitle(title).setContentText(text).setCategory(Notification.CATEGORY_ALARM).setVisibility(Notification.VISIBILITY_PUBLIC);
    }

    /** With this Android opens the alarm screen by itself when the phone is locked. */
    private static Notification note() {
        PendingIntent full = PendingIntent.getActivity(App.it, 1, new Intent(App.it, AlarmActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification.Builder b = base(names(), time()).setOngoing(true).setContentIntent(full).setFullScreenIntent(full, true)
                .addAction(new Notification.Action.Builder(null, "Snooze", Events.intent("alarmSnooze")).build()).addAction(new Notification.Action.Builder(null, "Stop", Events.intent("alarmStop")).build());
        if (Build.VERSION.SDK_INT >= 31) b.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        return b.build();
    }

    private static void missed(JSONArray a) {
        String at = DateFormat.getTimeFormat(App.it).format(new Date(a.optJSONObject(0).optLong("at")));
        Cards.manager().notify(MISSED, base(names(a), "Missed alarm, " + at).setContentIntent(TimerService.screen()).setAutoCancel(true).build());
    }

    @Override public int onStartCommand(Intent i, int flags, int id) {
        try { if (Build.VERSION.SDK_INT >= 34) startForeground(ID, note(), ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE); else startForeground(ID, note()); }
        catch (IllegalStateException e) { stopSelf(); return START_NOT_STICKY; }
        /* Only now: sound that starts before the service counts as background noise, which newer Androids mute. */
        if (now == null) { stopForeground(STOP_FOREGROUND_REMOVE); stopSelf(); } else sound();
        return START_NOT_STICKY;
    }

    @Override public IBinder onBind(Intent i) { return null; }
}
