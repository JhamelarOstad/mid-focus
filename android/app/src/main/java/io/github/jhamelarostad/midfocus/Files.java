package io.github.jhamelarostad.midfocus;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.ParcelFileDescriptor;
import android.provider.MediaStore;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

/** Saves to Downloads, and hands one shared file at a time to other apps. */
public class Files extends ContentProvider {
    private static final String TYPE = "type";

    static void save(String name, String type, byte[] data) throws IOException {
        if (Build.VERSION.SDK_INT < 29) {
            try (OutputStream o = new FileOutputStream(new File(App.it.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), clean(name)))) { o.write(data); }
            return;
        }
        ContentValues v = new ContentValues();
        v.put(MediaStore.Downloads.DISPLAY_NAME, clean(name));
        v.put(MediaStore.Downloads.MIME_TYPE, type);
        Uri u = App.it.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
        if (u == null) throw new IOException();
        try (OutputStream o = App.it.getContentResolver().openOutputStream(u)) { if (o == null) throw new IOException(); o.write(data); }
    }

    private static String clean(String n) { return n.replaceAll("[^A-Za-z0-9._-]", "_"); }
    private static File shared(Context c) { return new File(c.getCacheDir(), "shared"); }

    static void share(String name, String type, byte[] data, String text) {
        Intent i = new Intent(Intent.ACTION_SEND).setType(data == null ? "text/plain" : type);
        if (!text.isEmpty()) i.putExtra(Intent.EXTRA_TEXT, text);
        if (data != null) {
            try (OutputStream o = new FileOutputStream(shared(App.it))) { o.write(data); } catch (IOException e) { return; }
            Uri u = new Uri.Builder().scheme("content").authority(App.it.getPackageName() + ".files").appendPath(clean(name)).appendQueryParameter(TYPE, type).build();
            i.putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            i.setClipData(android.content.ClipData.newRawUri("", u));
        }
        App.it.startActivity(Intent.createChooser(i, null).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }

    /** For opening a file from a study room in another app. */
    static Intent view(String name, String type, byte[] data) throws IOException {
        try (OutputStream o = new FileOutputStream(shared(App.it))) { o.write(data); }
        Uri u = new Uri.Builder().scheme("content").authority(App.it.getPackageName() + ".files").appendPath(clean(name)).appendQueryParameter(TYPE, type).build();
        return new Intent(Intent.ACTION_VIEW).setDataAndType(u, type).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
    }

    @Override public boolean onCreate() { return true; }
    @Override public String getType(Uri u) { return u.getQueryParameter(TYPE); }
    @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException {
        return ParcelFileDescriptor.open(shared(getContext()), ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Override public Cursor query(Uri u, String[] cols, String s, String[] a, String o) {
        MatrixCursor c = new MatrixCursor(new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE });
        c.addRow(new Object[] { u.getLastPathSegment(), shared(getContext()).length() });
        return c;
    }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
