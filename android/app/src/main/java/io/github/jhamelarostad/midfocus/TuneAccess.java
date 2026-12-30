package io.github.jhamelarostad.midfocus;

import android.service.notification.NotificationListenerService;

/** Only here to be allowed: ArchiveTune takes commands from apps that Android trusts with this access. It leaves at once and reads nothing. */
public class TuneAccess extends NotificationListenerService {
    @Override public void onListenerConnected() { requestUnbind(); }
}
