package com.personalos.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.view.KeyEvent;
import android.view.View;
import android.webkit.JavascriptInterface;
import androidx.activity.EdgeToEdge;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    public static final String ACTION_VOICE_CAPTURE = "com.personalos.app.VOICE_CAPTURE";
    private static final long VOLUME_HOLD_MS = 300L;
    private final Handler pttHandler = new Handler(Looper.getMainLooper());
    private boolean volumeHolding = false;
    private boolean volumePttActive = false;

    private final Runnable inAppVolumeHold = () -> {
        if (!volumeHolding) return;
        volumePttActive = true;
        dispatchPttEvent("knowted:ptt-start");
    };

    private final BroadcastReceiver pttStopReceiver = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            if (VolumeKeyAccessibilityService.ACTION_PTT_STOP.equals(intent.getAction())) {
                dispatchPttEvent("knowted:ptt-stop");
            }
        }
    };

    private int getConfiguredKeyCode() {
        SharedPreferences prefs = getSharedPreferences(
            VolumeKeyAccessibilityService.PREFS_NAME,
            MODE_PRIVATE
        );
        String mode = prefs.getString(VolumeKeyAccessibilityService.KEY_GESTURE_MODE, "off");
        if ("volume_down".equals(mode)) return KeyEvent.KEYCODE_VOLUME_DOWN;
        if ("volume_up".equals(mode)) return KeyEvent.KEYCODE_VOLUME_UP;
        return -1;
    }

    private class NativeBridge {
        @JavascriptInterface
        public void openExternalUrl(String url) {
            if (url == null || url.isEmpty()) return;
            runOnUiThread(() -> {
                Intent browserIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                browserIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(browserIntent);
            });
        }

        @JavascriptInterface
        public void openAccessibilitySettings() {
            runOnUiThread(() -> {
                Intent intent = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(intent);
            });
        }

        @JavascriptInterface
        public void setVolumeGestureMode(String mode) {
            String safeMode = ("volume_down".equals(mode) || "volume_up".equals(mode))
                ? mode
                : "off";
            SharedPreferences prefs = getSharedPreferences(
                VolumeKeyAccessibilityService.PREFS_NAME,
                MODE_PRIVATE
            );
            prefs.edit()
                .putString(VolumeKeyAccessibilityService.KEY_GESTURE_MODE, safeMode)
                .apply();
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        View contentView = findViewById(android.R.id.content);
        if (contentView != null) {
            ViewCompat.setOnApplyWindowInsetsListener(contentView, (view, windowInsets) -> {
                Insets bars = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                );
                view.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsetsCompat.CONSUMED;
            });
        }

        if (getBridge() != null && getBridge().getWebView() != null) {
            NativeBridge bridge = new NativeBridge();
            getBridge().getWebView().addJavascriptInterface(bridge, "PersonalOSNative");
            getBridge().getWebView().addJavascriptInterface(bridge, "KnowtedPermissions");
        }

        IntentFilter filter = new IntentFilter(VolumeKeyAccessibilityService.ACTION_PTT_STOP);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            registerReceiver(pttStopReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(pttStopReceiver, filter);
        }

        handleOAuthIntent(getIntent());
        handlePttIntent(getIntent());
    }

    @Override
    public void onDestroy() {
        try {
            unregisterReceiver(pttStopReceiver);
        } catch (IllegalArgumentException ignored) {
            // receiver not registered
        }
        super.onDestroy();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleOAuthIntent(intent);
        handlePttIntent(intent);
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int targetKey = getConfiguredKeyCode();
        if (targetKey != -1 && event.getKeyCode() == targetKey) {
            if (event.getAction() == KeyEvent.ACTION_DOWN) {
                if (event.getRepeatCount() == 0 && !volumeHolding) {
                    volumeHolding = true;
                    volumePttActive = false;
                    pttHandler.postDelayed(inAppVolumeHold, VOLUME_HOLD_MS);
                }
                if (volumePttActive) return true;
            } else if (event.getAction() == KeyEvent.ACTION_UP) {
                pttHandler.removeCallbacks(inAppVolumeHold);
                boolean wasActive = volumePttActive;
                volumeHolding = false;
                volumePttActive = false;
                if (wasActive) {
                    dispatchPttEvent("knowted:ptt-stop");
                    return true;
                }
            }
        }
        return super.dispatchKeyEvent(event);
    }

    private void dispatchPttEvent(String eventName) {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        String js = "window.dispatchEvent(new CustomEvent('" + eventName + "'));";
        getBridge().getWebView().post(() ->
            getBridge().getWebView().evaluateJavascript(js, null)
        );
    }

    private void handlePttIntent(Intent intent) {
        if (intent == null) return;
        boolean fromTile = intent.getBooleanExtra(VolumeKeyAccessibilityService.EXTRA_PTT_START, false);
        boolean fromShortcut = ACTION_VOICE_CAPTURE.equals(intent.getAction());
        if (fromTile || fromShortcut) {
            dispatchPttEvent("knowted:ptt-start");
        }
    }

    private void handleOAuthIntent(Intent intent) {
        if (intent == null) return;
        Uri data = intent.getData();
        if (data == null || !"com.personalos.app".equals(data.getScheme())) return;

        final String quoted = JSONObject.quote(data.toString());
        if (getBridge() == null || getBridge().getWebView() == null) return;

        String js = "window.__pendingOAuthCallbackUrl = " + quoted + ";"
            + "window.dispatchEvent(new CustomEvent('personalos-oauth-callback', { detail: { url: "
            + quoted
            + " } }));";
        getBridge().getWebView().post(() ->
            getBridge().getWebView().evaluateJavascript(js, null)
        );
    }
}
