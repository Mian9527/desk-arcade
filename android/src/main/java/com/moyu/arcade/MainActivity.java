package com.moyu.arcade;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.Dialog;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.ServiceConnection;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.provider.Settings;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

public final class MainActivity extends Activity {
    private HostService service;
    private FrameLayout root;
    private LauncherView launcher;
    private GameView game;
    private Invitation hall;
    private Dialog popup;
    private boolean full;

    private final ServiceConnection connection = new ServiceConnection() {
        @Override public void onServiceConnected(ComponentName name, IBinder binder) {
            service = ((HostService.Local) binder).service();
            service.observe(MainActivity.this::update);
        }
        @Override public void onServiceDisconnected(ComponentName name) {
            service = null;
            update(HostService.Phase.IDLE, null, "服务已退出");
        }
    };

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        root = new FrameLayout(this);
        launcher = new LauncherView(this);
        root.addView(launcher);
        setContentView(root);
        ViewCompat.setOnApplyWindowInsetsListener(root, (v, info) -> {
            Insets pad = info.getInsets(WindowInsetsCompat.Type.systemBars() |
                    WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime());
            launcher.insets(pad.left, pad.top, pad.right, pad.bottom);
            if (game != null) game.setPadding(pad.left, pad.top, pad.right, pad.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }
        bindService(new Intent(this, HostService.class), connection, Context.BIND_AUTO_CREATE);
    }

    private void update(HostService.Phase phase, Lan network, String error) {
        boolean live = phase == HostService.Phase.RUNNING;
        hall = live ? Invitation.hall(network.origin) : null;
        if (!live) {
            if (popup != null) popup.dismiss();
            home();
            discardGame();
        }
        launcher.show(phase, network, error);
    }

    void startHost() {
        if (Lan.find(this) == null) {
            popup = new AlertDialog.Builder(this).setTitle("请连接 Wi-Fi 或开启热点")
                    .setPositiveButton("网络设置", (d, w) -> startActivity(new Intent(Settings.ACTION_WIFI_SETTINGS)))
                    .setNegativeButton("取消", null).show();
            return;
        }
        startForegroundService(new Intent(this, HostService.class));
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED && !getPreferences(MODE_PRIVATE).getBoolean("asked", false)) {
            getPreferences(MODE_PRIVATE).edit().putBoolean("asked", true).apply();
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
        }
    }

    void confirmStop() {
        popup = new AlertDialog.Builder(this).setTitle("停止开服？").setMessage("所有玩家将断开连接，当前对局会结束。")
                .setNegativeButton("取消", null).setPositiveButton("停止开服", (d, w) -> {
                    if (service != null) service.stopHosting("");
                }).show();
    }

    void enter() {
        if (hall == null) return;
        if (game == null) {
            game = new GameView(this, hall);
            root.addView(game);
        }
        launcher.setVisibility(View.GONE);
        game.setVisibility(View.VISIBLE);
        game.resumeGame();
        ViewCompat.requestApplyInsets(root);
    }

    void invite(Invitation invite) {
        if (hall != null && !isFinishing()) popup = InviteView.present(this, invite);
    }

    void fullscreen(boolean active) {
        full = active;
        game.hideBar(active);
        WindowInsetsControllerCompat ctrl = WindowCompat.getInsetsController(getWindow(), root);
        ctrl.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        if (active) ctrl.hide(WindowInsetsCompat.Type.systemBars());
        else ctrl.show(WindowInsetsCompat.Type.systemBars());
    }

    void home() {
        if (full) fullscreen(false);
        if (game != null) game.setVisibility(View.GONE);
        launcher.setVisibility(View.VISIBLE);
    }

    void gameFailed(GameView source) {
        if (source != game) return;
        home();
        discardGame();
        Toast.makeText(this, "游戏加载失败，请重新进入", Toast.LENGTH_SHORT).show();
    }

    private void discardGame() {
        if (game == null) return;
        root.removeView(game);
        game.dispose();
        game = null;
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        home();
    }

    private void back() {
        if (full) fullscreen(false);
        else if (game != null && game.getVisibility() == View.VISIBLE) home();
        else moveTaskToBack(true);
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { back(); }

    @Override protected void onPause() {
        if (game != null) game.pauseGame();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        if (game != null && game.getVisibility() == View.VISIBLE) game.resumeGame();
    }

    @Override protected void onDestroy() {
        if (popup != null) popup.dismiss();
        discardGame();
        if (service != null) service.observe(null);
        unbindService(connection);
        super.onDestroy();
    }
}
