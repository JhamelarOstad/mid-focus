package io.github.jhamelarostad.mehfocus;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;

/** Only in the test build: lets test/e2e.js set things up. */
public class Debug extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        String d = i.getStringExtra("do"); if (d == null) return; long now = Engine.now();
        switch (d) {
            /* the running round ends in ms */
            case "len": Engine.len = Engine.elapsed(now) + i.getIntExtra("ms", 5000); Engine.sync(); break;
            case "set": String k = i.getStringExtra("k"); if (i.hasExtra("b")) Set.put(k, i.getBooleanExtra("b", false), true); else Set.put(k, i.getIntExtra("n", 0), true); break;
            case "seed":
                String[] names = { "Physics", "Chemistry", "Bangla" };
                for (String n : names) { Core.Subj s = new Core.Subj(); s.id = "sub" + n; s.name = n; s.u = now - 40 * Core.DAY; Engine.db.subjects.add(s); }
                for (int j = 0; j < i.getIntExtra("n", 60); j++) { long s = now - (j / 3 + 1) * Core.DAY + j % 3 * 40 * Core.MIN; Core.Ses x = new Core.Ses("seed" + j + "-0", "seed" + j, s, s + (15 + j * 7 % 26) * Core.MIN, "sub" + names[j % 3]); x.u = x.e; Engine.db.sessions.add(x); }
                java.util.Collections.sort(Engine.db.sessions, (a, b) -> Long.compare(a.s, b.s)); Engine.saveDb(true); Engine.sync(); break;
            case "fake": Drive.GOOGLE = Drive.SERVER = i.getStringExtra("url"); Drive.REVOKE = i.getStringExtra("url") + "/revoke"; break;
            case "fresh": Engine.mode(true); Engine.mode(false); break;
            case "mobile": Tube.anyNetwork = true; break;
            case "sync": Drive.now(); break;
            case "net": for (String u : new String[] { "https://api.github.com/", "https://github.com/", "https://mid-focus.jhost.workers.dev/key", "https://www.googleapis.com/discovery/v1/apis", "https://jhamelarostad.github.io/mid-focus/signin.html" }) App.work(() -> {
                String plain; try { java.net.HttpURLConnection h = (java.net.HttpURLConnection) new java.net.URL(u).openConnection(); plain = String.valueOf(h.getResponseCode()); } catch (java.io.IOException e) { plain = e.toString(); }
                Log.i("MehTest", "net " + u + " app=" + Net.call("GET", u, null, null, null).code + " phone=" + plain);
            }, e -> { if (e != null) Log.i("MehTest", "net " + u + " app=FAIL " + e); }); break;
            default:
        }
        Log.i("MehTest", i.getStringExtra("id") + " did " + d + " run=" + Engine.run + " phase=" + Engine.phase + " n=" + Engine.db.sessions.size() + " idle=" + Engine.idle() + " ring=" + Ringer.playing() + " left=" + (Engine.len - Engine.elapsed(Engine.now())));
    }
}
