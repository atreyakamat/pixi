package com.atreyakamat.pixi;

import android.content.Intent;
import android.os.SystemClock;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    private long openedAt;

    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        // Registered before super so the bridge knows the plugin when the web layer first calls it.
        registerPlugin(SaveTargetPlugin.class);
        registerPlugin(CameraProbePlugin.class);
        registerPlugin(FeelPlugin.class);
        super.onCreate(savedInstanceState);
        openedAt = SystemClock.elapsedRealtime();
        // When memory runs out Android may close the part that draws Pixi. Left alone, the whole app then
        // crashes. Open it again instead; every photo taken is already in the roll. If it happens again
        // within moments of opening, let Android handle it rather than going round in circles.
        getBridge().addWebViewListener(new WebViewListener() {
            @Override
            public boolean onRenderProcessGone(WebView webView, RenderProcessGoneDetail detail) {
                if (SystemClock.elapsedRealtime() - openedAt < 15_000) return false;
                Intent again = getPackageManager().getLaunchIntentForPackage(getPackageName());
                if (again == null) return false;
                startActivity(Intent.makeRestartActivityTask(again.getComponent()));
                Runtime.getRuntime().exit(0);
                return true;
            }
        });
    }
}
