package io.github.jhamelarostad.midfocus;

import com.google.android.gms.tasks.Tasks;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.concurrent.TimeUnit;

/** Google's push service. It wakes the app for invites, friend requests and room messages while it is closed. */
public class Push extends FirebaseMessagingService {
    /** False until the Firebase project's values are in build.gradle. */
    static boolean start() {
        if (BuildConfig.FCM_APP.isEmpty()) return false;
        if (FirebaseApp.getApps(App.it).isEmpty()) FirebaseApp.initializeApp(App.it, new FirebaseOptions.Builder().setApplicationId(BuildConfig.FCM_APP).setApiKey(BuildConfig.FCM_API).setProjectId(BuildConfig.FCM_PROJECT).setGcmSenderId(BuildConfig.FCM_SENDER).build());
        return true;
    }

    /** This phone's address for the server. Empty where Google's services are missing. */
    static String token() {
        try { return start() ? Tasks.await(FirebaseMessaging.getInstance().getToken(), 30, TimeUnit.SECONDS) : ""; } catch (Exception e) { return ""; }
    }
    static void forget() { if (start()) FirebaseMessaging.getInstance().deleteToken(); }

    @Override public void onMessageReceived(RemoteMessage m) { String t = m.getData().get("t"), from = m.getData().get("from"); Web.MAIN.post(() -> RoomNotes.pushed(t, from)); }
    @Override public void onNewToken(String t) { Web.tell("Native.rooms.ready(true)"); }
}
