package com.moyu.arcade;

import android.app.Activity;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.net.Uri;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.Executor;
import java.util.concurrent.Executors;

import static com.moyu.arcade.Ui.*;

final class Share {
    private static final Executor IMAGES = Executors.newSingleThreadExecutor();

    static void send(Activity activity, Invitation invite) {
        IMAGES.execute(() -> {
            try {
                Uri image = poster(activity.getApplicationContext(), invite);
                activity.runOnUiThread(() -> {
                    if (activity.isDestroyed() || activity.isFinishing()) return;
                    Intent send = new Intent(Intent.ACTION_SEND).setType("image/png")
                            .putExtra(Intent.EXTRA_STREAM, image)
                            .putExtra(Intent.EXTRA_TEXT, "摸鱼街机厅  " + invite.url)
                            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    send.setClipData(ClipData.newUri(activity.getContentResolver(), "摸鱼街机厅", image));
                    activity.startActivity(Intent.createChooser(send, "分享二维码"));
                });
            } catch (IOException | RuntimeException e) {
                activity.runOnUiThread(() -> Toast.makeText(activity, "图片生成失败，可以点地址复制链接",
                        Toast.LENGTH_LONG).show());
            }
        });
    }

    private static Uri poster(Context c, Invitation invite) throws IOException {
        File folder = new File(c.getCacheDir(), "invitations");
        if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("No cache");
        String id = UUID.nameUUIDFromBytes(invite.url.getBytes(StandardCharsets.UTF_8)).toString();
        File dest = new File(folder, id + ".png");
        if (!dest.exists()) {
            Bitmap image = Bitmap.createBitmap(1080, 1370, Bitmap.Config.ARGB_8888);
            Canvas canvas = new Canvas(image);
            canvas.drawColor(0xff0b1532);
            Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
            paint.setTextAlign(Paint.Align.CENTER);
            paint.setTextSize(62);
            paint.setTypeface(Typeface.DEFAULT_BOLD);
            paint.setColor(WHITE);
            canvas.drawText(c.getString(R.string.app_name), 540, 128, paint);
            paint.setColor(MINT);
            paint.setTextSize(45);
            canvas.drawText(invite.room.isEmpty() ? "扫码加入大厅" : "房间 " + invite.room, 540, 212, paint);
            paint.setColor(Color.WHITE);
            canvas.drawRoundRect(90, 270, 990, 1170, 56, 56, paint);
            canvas.drawBitmap(InviteView.qrBitmap(invite, 880), 100, 280, null);
            paint.setTextSize(36);
            paint.setTypeface(Typeface.DEFAULT);
            canvas.drawText("连接同一局域网后扫码", 540, 1250, paint);
            paint.setColor(MUTED);
            paint.setTextSize(32);
            paint.setTypeface(Typeface.MONOSPACE);
            if (paint.measureText(invite.url) > 980) paint.setTextSize(32 * 980 / paint.measureText(invite.url));
            canvas.drawText(invite.url, 540, 1310, paint);
            File tmp = File.createTempFile("invite", ".png", folder);
            try (FileOutputStream stream = new FileOutputStream(tmp)) {
                if (!image.compress(Bitmap.CompressFormat.PNG, 100, stream)) throw new IOException("PNG");
            }
            if (!tmp.renameTo(dest)) throw new IOException("Save invitation");
        }
        return FileProvider.getUriForFile(c, c.getPackageName() + ".invites", dest);
    }
}
