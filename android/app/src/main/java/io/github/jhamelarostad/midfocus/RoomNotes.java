package io.github.jhamelarostad.midfocus;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.provider.Settings;

import java.util.ArrayDeque;
import java.util.Deque;

/** Study together: messages, invites and friend requests as notifications, from the page or from Google's push service. */
final class RoomNotes {
    private static final String LOUD = "rooms", SOFT = "rooms-open";
    private static final int ID = 40;
    private static final Deque<String> lines = new ArrayDeque<>();

    private RoomNotes() {}

    private static NotificationManager manager() { return App.it.getSystemService(NotificationManager.class); }
    private static int id(String kind) { return ID + switch (kind) { case "msg" -> 0; case "invite" -> 1; case "ask" -> 2; default -> 3; }; }

    /** While the app is on the screen it plays its own soft sound, so the notification itself stays quiet then. */
    static void show(String title, String text, String kind) {
        manager().createNotificationChannel(new NotificationChannel(LOUD, "Study together", NotificationManager.IMPORTANCE_HIGH));
        manager().createNotificationChannel(new NotificationChannel(SOFT, "Study together, while the app is open", NotificationManager.IMPORTANCE_LOW));
        Notification.Builder b = new Notification.Builder(App.it, MainActivity.visible ? SOFT : LOUD).setSmallIcon(R.drawable.note).setColor(App.it.getColor(R.color.purple)).setContentTitle(title).setContentText(text)
                .setCategory(kind.equals("msg") ? Notification.CATEGORY_MESSAGE : Notification.CATEGORY_SOCIAL).setAutoCancel(true).setContentIntent(screen(kind));
        if (kind.equals("msg")) {
            lines.addLast(title + ": " + text);
            while (lines.size() > 6) lines.removeFirst();
            if (lines.size() > 1) { Notification.InboxStyle s = new Notification.InboxStyle(); for (String l : lines) s.addLine(l); b.setStyle(s); }
        } else b.setStyle(new Notification.BigTextStyle().bigText(text));
        if (kind.equals("invite")) b.setTimeoutAfter(10 * 60000);
        manager().notify(id(kind), b.build());
    }

    static void clear() { lines.clear(); for (int i = 0; i < 4; i++) manager().cancel(ID + i); }

    private static PendingIntent screen(String kind) {
        Intent i = App.it.getPackageManager().getLaunchIntentForPackage(App.it.getPackageName());
        if (i == null) i = new Intent();
        return PendingIntent.getActivity(App.it, id(kind), i.putExtra("room", kind).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** What arrives by push. The words are made here: the push itself says only who and what. */
    static void pushed(String kind, String from) {
        if (MainActivity.visible || from == null) return;
        String who = "@" + from.substring(0, Math.min(20, from.length()));
        switch (String.valueOf(kind)) {
            case "invite" -> show(who, "Invites you to study together.", "invite");
            case "ask" -> show(who, "Wants to be friends.", "ask");
            case "msg" -> show(who, "Sent a message in your room.", "msg");
            default -> { }
        }
    }

    /** The phone's own silent or vibrate switch. The setting is read directly, because Do Not Disturb makes AudioManager say "silent" too. */
    static boolean quiet() { return Settings.Global.getInt(App.it.getContentResolver(), Settings.Global.MODE_RINGER, 2) != 2; }

    static void open(String name, String type, byte[] data) throws Exception {
        try { App.it.startActivity(Files.view(name, type, data)); }
        catch (ActivityNotFoundException e) { Files.save(name, type, data); throw new Updater.Say("No app here opens that kind of file, so it was saved to your downloads."); }
    }
}
