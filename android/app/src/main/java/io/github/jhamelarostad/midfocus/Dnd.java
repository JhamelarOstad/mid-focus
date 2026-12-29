package io.github.jhamelarostad.midfocus;

import android.app.AutomaticZenRule;
import android.app.NotificationManager;
import android.content.ComponentName;
import android.net.Uri;
import android.os.Build;
import android.service.notification.Condition;
import android.service.notification.ZenPolicy;

import org.json.JSONObject;

/** Do Not Disturb while a focus round or the stopwatch runs: only calls and alarms come through. Phone app only.
    It is a rule of our own, never the phone's own switch, so a Do Not Disturb the person turned on stays on when ours ends.
    Android 15 and later allow nothing else, and list the rule under Modes. */
final class Dnd {
    private static final String NAME = "Mid Focus", WHEN = "While you focus";
    private static final Uri ID = new Uri.Builder().scheme(Condition.SCHEME).authority(BuildConfig.APPLICATION_ID).appendPath("focus").build();
    private Dnd() {}

    static boolean allowed() { return !BuildConfig.FLAVOR.equals("tv") && manager().isNotificationPolicyAccessGranted(); }
    private static boolean on() { return "1".equals(App.prefs().getString("js.dnd", "0")); }

    private static boolean focusing() {
        JSONObject p = TimerService.plan();
        return p.optBoolean("run") && (p.optBoolean("watch") || p.optBoolean("focus"));
    }

    /** After every change of the timer. Android hears only of real changes, so somebody who ends the mode by hand is left alone until the next round. */
    static void sync() { tell(on() && focusing(), false); }
    /** Android may have forgotten: after a restart, an update, or a new permission. */
    static void again() { tell(on() && focusing(), true); }
    static void off() { tell(false, false); }

    /** The switch in the app. Without it no rule stays behind in the phone's settings. */
    static void switched() {
        again();
        String id = App.prefs().getString("dndRule", null);
        if (on() || id == null || !allowed()) return;
        try { manager().removeAutomaticZenRule(id); } catch (RuntimeException e) { return; }
        App.prefs().edit().remove("dndRule").apply();
    }

    private static void tell(boolean want, boolean anyway) {
        if (!anyway && want == App.prefs().getBoolean("dndOn", false) || !allowed()) return;
        try {
            String id = rule(want);
            if (id != null) manager().setAutomaticZenRuleState(id, new Condition(ID, want ? WHEN : "", want ? Condition.STATE_TRUE : Condition.STATE_FALSE));
            App.prefs().edit().putBoolean("dndOn", want).apply();
        } catch (RuntimeException e) { /* a phone without Do Not Disturb, or the permission has just gone. The timer goes on. */ }
    }

    /** Our rule, made when it is first needed or when somebody has deleted it. What the person changes on it in the phone's settings stays. */
    private static String rule(boolean make) {
        String id = App.prefs().getString("dndRule", null);
        if (id != null && manager().getAutomaticZenRule(id) != null) return id;
        if (!make) return null;
        /* Media stays, or the music somebody studies with would go silent. */
        ZenPolicy.Builder p = new ZenPolicy.Builder().disallowAllSounds().allowCalls(ZenPolicy.PEOPLE_TYPE_ANYONE).allowAlarms(true).allowMedia(true)
                .showPeeking(false).showFullScreenIntent(false).showInAmbientDisplay(false).showLights(false);
        if (Build.VERSION.SDK_INT >= 30) p.allowConversations(ZenPolicy.CONVERSATION_SENDERS_NONE);
        ComponentName app = new ComponentName(App.it, MainActivity.class);
        AutomaticZenRule r = Build.VERSION.SDK_INT >= 35
                ? new AutomaticZenRule.Builder(NAME, ID).setConfigurationActivity(app).setZenPolicy(p.build()).setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY).setIconResId(R.drawable.note).setTriggerDescription(WHEN).build()
                : new AutomaticZenRule(NAME, null, app, ID, p.build(), NotificationManager.INTERRUPTION_FILTER_PRIORITY, true);
        id = manager().addAutomaticZenRule(r);
        App.prefs().edit().putString("dndRule", id).apply();
        return id;
    }

    private static NotificationManager manager() { return App.it.getSystemService(NotificationManager.class); }
}
