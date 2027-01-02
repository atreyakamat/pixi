package com.atreyakamat.pixi;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.media.AudioManager;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.HapticFeedbackConstants;
import android.view.View;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Touch feedback and the silent switch.
 *
 * A plain vibration is a buzz. Android also has effects the phone maker tuned for its own motor: the
 * click of a key, the notch of a dial. Those are asked for through the view, which also means the
 * phone's own "touch feedback" setting is respected and no extra permission is needed. Only the
 * shutter uses the vibrator directly, for a firmer hit.
 */
@CapacitorPlugin(name = "Feel")
public class FeelPlugin extends Plugin {

    private BroadcastReceiver ringerWatch;

    @Override
    public void load() {
        ringerWatch = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                notifyListeners("ringer", ringerState());
            }
        };
        IntentFilter filter = new IntentFilter(AudioManager.RINGER_MODE_CHANGED_ACTION);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            getContext().registerReceiver(ringerWatch, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            getContext().registerReceiver(ringerWatch, filter);
        }
    }

    @Override
    protected void handleOnDestroy() {
        if (ringerWatch != null) {
            try {
                getContext().unregisterReceiver(ringerWatch);
            } catch (IllegalArgumentException e) {
                // Already gone.
            }
            ringerWatch = null;
        }
    }

    private JSObject ringerState() {
        AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        int mode = am == null ? AudioManager.RINGER_MODE_NORMAL : am.getRingerMode();
        JSObject out = new JSObject();
        out.put("mode", mode == AudioManager.RINGER_MODE_SILENT ? "silent"
                : mode == AudioManager.RINGER_MODE_VIBRATE ? "vibrate" : "normal");
        return out;
    }

    @PluginMethod
    public void ringer(PluginCall call) {
        call.resolve(ringerState());
    }

    @PluginMethod
    public void touch(PluginCall call) {
        final String kind = call.getString("kind", "tap");
        getActivity().runOnUiThread(() -> {
            if ("heavy".equals(kind) && heavy()) {
                call.resolve();
                return;
            }
            View view = getBridge().getWebView();
            view.performHapticFeedback(effectFor(kind));
            call.resolve();
        });
    }

    private boolean heavy() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return false;
        Vibrator v = (Vibrator) getContext().getSystemService(Context.VIBRATOR_SERVICE);
        if (v == null || !v.hasVibrator()) return false;
        v.vibrate(VibrationEffect.createPredefined(VibrationEffect.EFFECT_HEAVY_CLICK));
        return true;
    }

    private static int effectFor(String kind) {
        switch (kind) {
            case "tick":
                return Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE
                        ? HapticFeedbackConstants.SEGMENT_FREQUENT_TICK : HapticFeedbackConstants.CLOCK_TICK;
            case "confirm":
                return Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                        ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.VIRTUAL_KEY;
            case "reject":
                return Build.VERSION.SDK_INT >= Build.VERSION_CODES.R
                        ? HapticFeedbackConstants.REJECT : HapticFeedbackConstants.LONG_PRESS;
            case "press":
                return HapticFeedbackConstants.VIRTUAL_KEY;
            case "heavy":
                return HapticFeedbackConstants.LONG_PRESS;
            default:
                return HapticFeedbackConstants.KEYBOARD_TAP;
        }
    }
}
