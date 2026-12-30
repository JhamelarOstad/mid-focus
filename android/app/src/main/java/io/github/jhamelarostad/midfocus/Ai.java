package io.github.jhamelarostad.midfocus;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.SocketTimeoutException;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/** Carries the day planner's questions to the AI the person chose. A web page may not talk to every server, the app may.
    It follows no redirects, so the key never travels to another address. */
final class Ai {
    private static final int MAX = 2 << 20;
    private Ai() {}

    /** {s: status, t: text} */
    static JSONObject call(String method, String url, String key, String body) throws Exception {
        HttpURLConnection c;
        try {
            URL u = new URL(url);
            if (!"https".equals(u.getProtocol()) && !("http".equals(u.getProtocol()) && home(u.getHost()))) throw new Updater.Say("Use an address that starts with https, so your key travels safely.");
            c = (HttpURLConnection) u.openConnection();
        } catch (IOException e) { throw new Updater.Say("Your AI can’t be reached. Check the address and your internet."); }
        try {
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(15000);
            c.setReadTimeout(120000);
            c.setRequestMethod(method);
            c.setRequestProperty("Accept", "application/json");
            c.setRequestProperty("User-Agent", "study-planner");
            if (!key.isEmpty()) c.setRequestProperty("Authorization", "Bearer " + key);
            if (!body.isEmpty()) {
                c.setRequestProperty("Content-Type", "application/json");
                c.setDoOutput(true);
                try (OutputStream o = c.getOutputStream()) { o.write(body.getBytes(StandardCharsets.UTF_8)); }
            }
            int s = c.getResponseCode();
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            try (InputStream in = s >= 400 ? c.getErrorStream() : c.getInputStream()) {
                byte[] b = new byte[1 << 14];
                for (int n; in != null && (n = in.read(b)) > 0; ) { o.write(b, 0, n); if (o.size() > MAX) throw new Updater.Say("Your AI’s answer was far too long."); }
            }
            return new JSONObject().put("s", s).put("t", new String(o.toByteArray(), StandardCharsets.UTF_8));
        } catch (SocketTimeoutException e) { throw new Updater.Say("Your AI took too long. Try again.");
        } catch (IllegalArgumentException e) { throw new Updater.Say("That key has a character in it that keys don’t have. Copy it again.");
        } catch (IOException e) { throw new Updater.Say("Your AI can’t be reached. Check the address and your internet.");
        } finally { c.disconnect(); }
    }

    /** An AI on the person's own computer may be reached without https. */
    private static boolean home(String host) throws IOException { InetAddress a = InetAddress.getByName(host); return a.isSiteLocalAddress() || a.isLoopbackAddress() || a.isLinkLocalAddress(); }
}
