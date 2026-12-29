package io.github.jhamelarostad.mehfocus;

import android.os.Build;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.KeyStore;
import java.security.cert.Certificate;
import java.security.cert.CertificateException;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;

import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLSocketFactory;
import javax.net.ssl.TrustManager;
import javax.net.ssl.TrustManagerFactory;
import javax.net.ssl.X509TrustManager;

/** Web requests. Old phones don't know the authorities that sign today's websites, so the app brings those along (assets/roots.pem)
    and accepts a site if either the phone or that list can vouch for it. Names and dates are checked as always. */
final class Net {
    private static SSLSocketFactory sockets;

    private Net() {}

    static final class Answer { int code; String text; }

    static Answer call(String method, String url, String token, String type, String body) throws App.Say {
        Answer a = new Answer(); HttpURLConnection c = null;
        try {
            c = open(url);
            /* PATCH isn't allowed on every Android; Google reads the real method from this header */
            if (method.equals("PATCH")) { c.setRequestMethod("POST"); c.setRequestProperty("X-HTTP-Method-Override", "PATCH"); } else c.setRequestMethod(method);
            if (token != null) c.setRequestProperty("Authorization", "Bearer " + token);
            if (body != null) {
                byte[] b = body.getBytes(Engine.UTF8); c.setDoOutput(true); c.setRequestProperty("Content-Type", type); c.setFixedLengthStreamingMode(b.length);
                try (OutputStream o = c.getOutputStream()) { o.write(b); }
            }
            a.code = c.getResponseCode();
            InputStream in = a.code >= 400 ? c.getErrorStream() : c.getInputStream(); a.text = in == null ? "" : read(in, 30 << 20);
            return a;
        } catch (IOException e) { android.util.Log.w("MehFocus", "no answer from " + url.split("\\?")[0], e); throw offline(e); }
        finally { if (c != null) c.disconnect(); }
    }
    static App.Say offline(IOException e) { return new App.Say(e instanceof javax.net.ssl.SSLException ? "Couldn’t connect safely. Check your phone’s date and time." : "No internet. Your history is safe on this phone."); }

    static HttpURLConnection open(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        if (Build.VERSION.SDK_INT < 29 && c instanceof HttpsURLConnection) ((HttpsURLConnection) c).setSSLSocketFactory(sockets());
        c.setConnectTimeout(20000); c.setReadTimeout(30000); c.setRequestProperty("User-Agent", "meh-focus-app");
        /* A kept connection may have died while the app waited, and Android can't send a form twice by itself. */
        c.setRequestProperty("Connection", "close");
        return c;
    }
    static String read(InputStream in, int max) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[16384]; int n;
        while ((n = in.read(b)) > 0) { o.write(b, 0, n); if (o.size() > max) throw new IOException("too big"); }
        return new String(o.toByteArray(), Engine.UTF8);
    }

    private static X509TrustManager manager(KeyStore k) throws Exception {
        TrustManagerFactory f = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm()); f.init(k);
        for (TrustManager t : f.getTrustManagers()) if (t instanceof X509TrustManager) return (X509TrustManager) t;
        throw new IllegalStateException();
    }
    private static synchronized SSLSocketFactory sockets() throws IOException {
        if (sockets != null) return sockets;
        try {
            KeyStore k = KeyStore.getInstance(KeyStore.getDefaultType()); k.load(null, null); int i = 0;
            try (InputStream in = App.it.getAssets().open("roots.pem")) { for (Certificate c : CertificateFactory.getInstance("X.509").generateCertificates(in)) k.setCertificateEntry("r" + i++, c); }
            X509TrustManager phone = manager(null), ours = manager(k);
            SSLContext s = SSLContext.getInstance("TLS");
            s.init(null, new TrustManager[] { new X509TrustManager() {
                @Override public void checkClientTrusted(X509Certificate[] c, String a) throws CertificateException { throw new CertificateException(); }
                @Override public void checkServerTrusted(X509Certificate[] c, String a) throws CertificateException { try { phone.checkServerTrusted(c, a); } catch (CertificateException e) { ours.checkServerTrusted(c, a); } }
                @Override public X509Certificate[] getAcceptedIssuers() { return new X509Certificate[0]; }
            } }, null);
            return sockets = s.getSocketFactory();
        } catch (IOException e) { throw e; } catch (Exception e) { throw new IOException(e); }
    }
}
