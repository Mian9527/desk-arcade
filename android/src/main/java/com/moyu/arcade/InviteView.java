package com.moyu.arcade;

import android.app.Activity;
import android.app.Dialog;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.ColorDrawable;
import android.os.Build;
import android.view.Gravity;
import android.view.Window;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;

import com.google.zxing.common.BitMatrix;

import static android.view.ViewGroup.LayoutParams.MATCH_PARENT;
import static android.view.ViewGroup.LayoutParams.WRAP_CONTENT;
import static com.moyu.arcade.Ui.*;

final class InviteView extends LinearLayout {
    private final Invitation invite;
    private final ImageView code;

    InviteView(Context c, Invitation invite, int side) {
        super(c);
        this.invite = invite;
        setOrientation(VERTICAL);
        setGravity(Gravity.CENTER);
        addView(label(c, invite.room.isEmpty() ? "扫码加入大厅" : "加入房间 " + invite.room, 24, WHITE, true));
        stack(this, label(c, "请先连接同一 Wi-Fi", 14, MUTED, false), 7);
        code = new ImageView(c);
        code.setClipToOutline(true);
        code.setBackground(round(c, 20, Color.WHITE, 0));
        code.setContentDescription(invite.room.isEmpty() ? "大厅二维码" : "房间二维码");
        LayoutParams p = new LayoutParams(side, side);
        p.topMargin = dp(c, 20);
        addView(code, p);
        resize(side);

        TextView address = label(c, invite.url, 15, WHITE, false);
        address.setTypeface(Typeface.MONOSPACE);
        address.setPadding(0, dp(c, 14), 0, dp(c, 12));
        address.setOnClickListener(v -> copy(c, invite));
        address.setContentDescription("复制地址 " + invite.url);
        address.setCompoundDrawables(null, null, icon(c, R.drawable.ic_copy, 17, MINT), null);
        address.setCompoundDrawablePadding(dp(c, 8));
        address.setFocusable(true);
        address.setSingleLine(true);
        address.setAutoSizeTextTypeUniformWithConfiguration(10, 15, 1, android.util.TypedValue.COMPLEX_UNIT_SP);
        addView(address, new LayoutParams(WRAP_CONTENT, WRAP_CONTENT));
    }

    void resize(int side) {
        LayoutParams p = (LayoutParams) code.getLayoutParams();
        if (p.width == side && code.getDrawable() != null) return;
        p.height = p.width = side;
        code.setLayoutParams(p);
        code.setImageBitmap(qrBitmap(invite, side));
    }

    static Bitmap qrBitmap(Invitation invite, int side) {
        BitMatrix qr = invite.qr(side);
        Bitmap image = Bitmap.createBitmap(side, side, Bitmap.Config.ARGB_8888);
        int[] line = new int[side];
        for (int y = 0; y < side; y++) {
            for (int x = 0; x < side; x++) line[x] = qr.get(x, y) ? 0xff081532 : Color.WHITE;
            image.setPixels(line, 0, side, 0, y, side, 1);
        }
        return image;
    }

    private static void copy(Context context, Invitation invite) {
        context.getSystemService(ClipboardManager.class).setPrimaryClip(
                ClipData.newPlainText("摸鱼街机厅", invite.url));
        if (Build.VERSION.SDK_INT < 33) Toast.makeText(context, "已复制地址", Toast.LENGTH_SHORT).show();
    }

    static Dialog present(Activity activity, Invitation invite) {
        Dialog dialog = new Dialog(activity);
        dialog.requestWindowFeature(Window.FEATURE_NO_TITLE);
        ScrollView scroll = new ScrollView(activity);
        LinearLayout body = row(activity);
        body.setOrientation(VERTICAL);
        body.setPadding(dp(activity, 20), dp(activity, 24), dp(activity, 20), dp(activity, 20));
        body.setBackground(round(activity, 26, 0xff101935, 0xff30446b));
        int width = Math.min(dp(activity, 412), activity.getResources().getDisplayMetrics().widthPixels - dp(activity, 28));
        int side = Math.min(width - dp(activity, 60), dp(activity, 280));
        body.addView(new InviteView(activity, invite, side), MATCH_PARENT, WRAP_CONTENT);
        stack(body, button(activity, "分享二维码", R.drawable.ic_share, true, v -> Share.send(activity, invite)), 10);
        FrameLayout frame = new FrameLayout(activity);
        frame.addView(body);
        frame.addView(tool(activity, "", R.drawable.ic_close, "关闭邀请", v -> dialog.dismiss()),
                new FrameLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT, Gravity.END | Gravity.TOP));
        scroll.addView(frame);
        dialog.setContentView(scroll);
        Window window = dialog.getWindow();
        window.setBackgroundDrawable(new ColorDrawable(Color.TRANSPARENT));
        window.setDimAmount(.76f);
        window.setLayout(width, WRAP_CONTENT);
        dialog.show();
        return dialog;
    }
}
