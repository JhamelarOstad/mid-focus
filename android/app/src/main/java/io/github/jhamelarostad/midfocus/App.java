package io.github.jhamelarostad.midfocus;

import android.app.Application;
import android.content.Context;
import android.content.SharedPreferences;

public class App extends Application {
    static App it;

    @Override public void onCreate() { super.onCreate(); it = this; }

    static SharedPreferences prefs() { return it.getSharedPreferences("native", Context.MODE_PRIVATE); }
}
