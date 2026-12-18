package com.moyu.arcade;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.os.Binder;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.util.Log;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeUnit;

/** One foreground session per device. UI changes never own the Node process. */
public final class HostService extends Service {
    enum Phase { IDLE, STARTING, RUNNING, STOPPING }
    interface Listener { void changed(Phase phase, Lan lan, String error); }
    final class Local extends Binder {
        HostService service() { return HostService.this; }
    }

    private static final String CHANNEL = "lan";
    private static final String TAG = "ArcadeHost";
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Local binder = new Local();
    private Listener listener;
    private volatile Phase phase = Phase.IDLE;
    private volatile Process process;
    private Lan network;
    private PowerManager.WakeLock cpu;
    private String error = "";
    private boolean destroyed;

    @Override public IBinder onBind(Intent intent) { return binder; }

    void observe(Listener listener) {
        this.listener = listener;
        publish();
    }

    private void publish() {
        if (listener != null) listener.changed(phase, network, error);
    }

    private void notifyHost(String text) {
        NotificationManager nm = getSystemService(NotificationManager.class);
        nm.createNotificationChannel(new NotificationChannel(CHANNEL, "局域网开服",
                NotificationManager.IMPORTANCE_LOW));
        PendingIntent home = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification notification = new Notification.Builder(this, CHANNEL)
                .setSmallIcon(R.drawable.ic_host).setContentTitle(getString(R.string.app_name))
                .setContentText(text).setContentIntent(home).setOnlyAlertOnce(true)
                .setOngoing(true).setVisibility(Notification.VISIBILITY_PRIVATE).build();
        startForeground(1, notification);
    }

    @SuppressLint("WakelockTimeout") // Paired with finish() and onDestroy(), for the user-led session only.
    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (phase != Phase.IDLE) return START_NOT_STICKY;
        notifyHost("正在启动局域网服务");
        network = Lan.find(this);
        if (network == null) {
            finish("请连接 Wi-Fi 或开启手机热点");
            return START_NOT_STICKY;
        }
        error = "";
        phase = Phase.STARTING;
        cpu = getSystemService(PowerManager.class).newWakeLock(
                PowerManager.PARTIAL_WAKE_LOCK, "moyu:lan");
        cpu.acquire();
        publish();
        Lan lan = network;
        main.postDelayed(timeout, 45000);
        new Thread(() -> runServer(lan), TAG).start();
        return START_NOT_STICKY;
    }

    private final Runnable timeout = () -> {
        if (phase == Phase.STARTING) stopHosting("启动超时，请重新开服");
    };

    private void runServer(Lan lan) {
        String failure = "服务器已退出，请重新开服";
        Process child = null;
        try {
            child = Engine.launch(this, lan);
            process = child;
            if (phase != Phase.STARTING) return;
            boolean ready = false;
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                    child.getInputStream(), StandardCharsets.UTF_8))) {
                for (String line; (line = reader.readLine()) != null; ) {
                    if (!ready && Engine.ready(line, lan)) {
                        Engine.verify(lan);
                        ready = true;
                        main.post(this::listening);
                    } else {
                        Log.w(TAG, line);
                        if (line.contains("端口已有")) failure = "8000 端口已占用，请先关闭其他服务";
                        if (line.contains("EACCES")) failure = "请检查应用的本地网络权限";
                    }
                }
            }
        } catch (Exception e) {
            Log.e(TAG, "Cannot start LAN host", e);
            failure = "开服失败，请检查无线网络和可用空间";
        } finally {
            if (child != null && child.isAlive()) {
                child.destroy();
                try {
                    if (!child.waitFor(2, TimeUnit.SECONDS)) child.destroyForcibly();
                } catch (InterruptedException e) {
                    child.destroyForcibly();
                    Thread.currentThread().interrupt();
                }
            }
            process = null;
            String message = failure;
            main.post(() -> finish(phase == Phase.STOPPING ? error : message));
        }
    }

    private void listening() {
        if (destroyed || phase != Phase.STARTING) return;
        main.removeCallbacks(timeout);
        phase = Phase.RUNNING;
        notifyHost("已开服 · " + network.ip + ":" + Lan.PORT + "  轻触管理");
        publish();
        checkAddress();
    }

    private void checkAddress() {
        if (destroyed || phase != Phase.RUNNING) return;
        Lan current = Lan.find(this);
        if (current == null || !current.ip.equals(network.ip)) {
            stopHosting("网络地址已变化，请重新开服");
        } else {
            main.postDelayed(this::checkAddress, 4000);
        }
    }

    void stopHosting(String reason) {
        if (phase == Phase.IDLE || phase == Phase.STOPPING) return;
        phase = Phase.STOPPING;
        error = reason;
        publish();
        Process p = process;
        if (p != null) {
            p.destroy();
            main.postDelayed(() -> { if (p.isAlive()) p.destroyForcibly(); }, 2500);
        }
    }

    private void release() {
        main.removeCallbacksAndMessages(null);
        if (cpu != null && cpu.isHeld()) cpu.release();
        cpu = null;
    }

    private void finish(String message) {
        if (destroyed) return;
        release();
        error = message;
        phase = Phase.IDLE;
        network = null;
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
        publish();
    }

    @Override public void onDestroy() {
        destroyed = true;
        phase = Phase.STOPPING;
        listener = null;
        Process p = process;
        if (p != null) p.destroy();
        release();
        super.onDestroy();
    }
}
