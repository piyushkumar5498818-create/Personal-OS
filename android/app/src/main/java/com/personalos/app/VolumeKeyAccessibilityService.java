package com.personalos.app;

import android.accessibilityservice.AccessibilityService;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.view.KeyEvent;
import android.view.accessibility.AccessibilityEvent;

/**
 * Optional accessibility service for users who explicitly enable a hardware
 * Volume Down or Volume Up (>= 0.3s) hold gesture in Settings.
 * Defaults to "off" so it never conflicts with OEM screenshot/camera shortcuts.
 */
public class VolumeKeyAccessibilityService extends AccessibilityService {
    public static final String PREFS_NAME = "knowted_gesture_prefs";
    public static final String KEY_GESTURE_MODE = "volume_gesture_mode";
    public static final String ACTION_PTT_STOP = "com.personalos.app.ACTION_PTT_STOP";
    public static final String EXTRA_PTT_START = "com.personalos.app.EXTRA_PTT_START";
    private static final long HOLD_THRESHOLD_MS = 300L;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private boolean holding = false;
    private boolean pttActive = false;

    private final Runnable triggerPtt = () -> {
        if (!holding) return;
        pttActive = true;
        Intent launch = new Intent(this, MainActivity.class);
        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        launch.putExtra(EXTRA_PTT_START, true);
        startActivity(launch);
    };

    private int getConfiguredKeyCode() {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        String mode = prefs.getString(KEY_GESTURE_MODE, "off");
        if ("volume_down".equals(mode)) return KeyEvent.KEYCODE_VOLUME_DOWN;
        if ("volume_up".equals(mode)) return KeyEvent.KEYCODE_VOLUME_UP;
        return -1;
    }

    @Override
    protected boolean onKeyEvent(KeyEvent event) {
        int targetKey = getConfiguredKeyCode();
        if (targetKey == -1 || event.getKeyCode() != targetKey) {
            return super.onKeyEvent(event);
        }

        if (event.getAction() == KeyEvent.ACTION_DOWN) {
            if (event.getRepeatCount() == 0 && !holding) {
                holding = true;
                pttActive = false;
                handler.postDelayed(triggerPtt, HOLD_THRESHOLD_MS);
            }
            return pttActive;
        }

        if (event.getAction() == KeyEvent.ACTION_UP) {
            handler.removeCallbacks(triggerPtt);
            boolean wasActive = pttActive;
            holding = false;
            pttActive = false;
            if (wasActive) {
                Intent stopIntent = new Intent(ACTION_PTT_STOP);
                stopIntent.setPackage(getPackageName());
                sendBroadcast(stopIntent);
                return true;
            }
        }

        return super.onKeyEvent(event);
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        // Not needed; only key events are filtered.
    }

    @Override
    public void onInterrupt() {
        handler.removeCallbacks(triggerPtt);
        holding = false;
        pttActive = false;
    }
}
