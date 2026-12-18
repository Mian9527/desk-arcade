package com.moyu.arcade;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.LinearGradient;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Shader;
import android.view.Gravity;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import static android.view.ViewGroup.LayoutParams.MATCH_PARENT;
import static android.view.ViewGroup.LayoutParams.WRAP_CONTENT;
import static com.moyu.arcade.Ui.*;

final class LauncherView extends FrameLayout {
    private final Artwork art;
    private final MainActivity owner;
    private final LinearLayout panel, header;
    private final TextView stop;
    private final ScrollView scroll;
    private HostService.Phase phase = HostService.Phase.IDLE;
    private Invitation invitation;
    private String message = "";

    LauncherView(MainActivity owner) {
        super(owner);
        this.owner = owner;
        art = new Artwork(owner);
        addView(art, MATCH_PARENT, MATCH_PARENT);
        scroll = new ScrollView(owner);
        scroll.setFillViewport(true);
        scroll.setVerticalScrollBarEnabled(false);
        addView(scroll, MATCH_PARENT, MATCH_PARENT);
        panel = row(owner);
        panel.setOrientation(LinearLayout.VERTICAL);
        scroll.addView(panel, MATCH_PARENT, WRAP_CONTENT);

        header = row(owner);
        TextView title = label(owner, getResources().getString(R.string.app_name), 23, WHITE, true);
        title.setCompoundDrawablesWithIntrinsicBounds(R.drawable.gamepad, 0, 0, 0);
        title.setCompoundDrawablePadding(dp(owner, 10));
        title.setGravity(Gravity.CENTER_VERTICAL);
        title.setTextScaleX(1.01f);
        title.setShadowLayer(12, 0, 2, 0x99000000);
        header.addView(title, new LinearLayout.LayoutParams(0, WRAP_CONTENT, 1));
        stop = tool(owner, "关服", R.drawable.ic_power, "停止开服", v -> owner.confirmStop());
        header.addView(stop);
        addView(header, new LayoutParams(MATCH_PARENT, dp(owner, 64), Gravity.TOP));
        stop.setVisibility(GONE);
        setBackgroundColor(0xff080d21);
    }

    void insets(int left, int top, int right, int bottom) {
        LayoutParams params = (LayoutParams) header.getLayoutParams();
        params.topMargin = top;
        int pad = dp(owner, 20);
        header.setLayoutParams(params);
        header.setPadding(left + pad, 0, right + pad / 2, 0);
        scroll.setPadding(left + pad, top + dp(owner, 64), right + pad, bottom + dp(owner, 18));
    }

    void show(HostService.Phase next, Lan lan, String error) {
        phase = next;
        message = error;
        boolean live = phase == HostService.Phase.RUNNING;
        invitation = live ? Invitation.hall(lan.origin) : null;
        art.setLive(live);
        stop.setVisibility(live ? VISIBLE : GONE);
        compose(getWidth(), getHeight());
    }

    @Override protected void onSizeChanged(int w, int h, int oldW, int oldH) {
        super.onSizeChanged(w, h, oldW, oldH);
        compose(w, h);
    }

    private void compose(int w, int h) {
        if (w == 0 || h == 0) return;
        int width = w - scroll.getPaddingLeft() - scroll.getPaddingRight();
        int height = h - scroll.getPaddingTop() - scroll.getPaddingBottom();
        int actionWidth = Math.min(dp(owner, 396), width - dp(owner, 12));
        panel.removeAllViews();
        panel.setOrientation(LinearLayout.VERTICAL);
        if (invitation == null) {
            panel.setGravity(Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
            panel.setPadding(0, 0, 0, Math.min(h / 18, dp(owner, 60)));
            LinearLayout controls = row(owner);
            controls.setOrientation(LinearLayout.VERTICAL);
            boolean idle = phase == HostService.Phase.IDLE;
            String tip = !message.isEmpty() ? message : "同一 Wi-Fi 下，朋友扫码即可加入";
            if (phase == HostService.Phase.STARTING) tip = "正在准备游戏和局域网服务";
            TextView subtitle = label(owner, tip, 16, message.isEmpty() ? WHITE : 0xffffc1a6, false);
            subtitle.setShadowLayer(8, 0, 1, 0xff020519);
            controls.addView(subtitle);
            View start = button(owner, idle ? "一键开服" :
                    phase == HostService.Phase.STOPPING ? "正在关服…" : "正在开服…",
                    R.drawable.ic_power, true, v -> owner.startHost());
            start.setEnabled(idle);
            if (!idle) start.setAlpha(.7f);
            stack(controls, start, 22);
            panel.addView(controls, actionWidth, WRAP_CONTENT);
            return;
        }
        boolean wide = w > h && width >= dp(owner, 540);
        panel.setGravity(Gravity.CENTER);
        panel.setPadding(0, 0, 0, 0);
        if (wide) panel.setOrientation(LinearLayout.HORIZONTAL);
        int side = Math.min(dp(owner, 282), Math.min(wide ? width / 2 - dp(owner, 44) : width - dp(owner, 34),
                Math.max(dp(owner, 154), height - dp(owner, wide ? 142 : 302))));
        InviteView invite = new InviteView(owner, invitation, side);
        panel.addView(invite, wide ? Math.min(width / 2, dp(owner, 370)) : MATCH_PARENT, WRAP_CONTENT);

        LinearLayout buttons = row(owner);
        buttons.setOrientation(LinearLayout.VERTICAL);
        stack(buttons, button(owner, "进入游戏", R.drawable.ic_play, true, v -> owner.enter()), 0);
        stack(buttons, button(owner, "分享二维码", R.drawable.ic_share, false, v -> Share.send(owner, invitation)), 14);
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                wide ? Math.min(width / 2 - dp(owner, 32), dp(owner, 300)) : actionWidth, WRAP_CONTENT);
        if (wide) params.leftMargin = dp(owner, 24);
        else params.topMargin = Math.max(dp(owner, 16), Math.min(height / 18, dp(owner, 48)));
        panel.addView(buttons, params);
    }

    private static final class Artwork extends View {
        private final Paint paint = new Paint(Paint.FILTER_BITMAP_FLAG);
        private final RectF bounds = new RectF();
        private Bitmap picture;
        private boolean live;

        Artwork(Context context) {
            super(context);
            setLive(false);
        }

        void setLive(boolean active) {
            if (live == active && picture != null) return;
            live = active;
            picture = BitmapFactory.decodeResource(getResources(), active ? R.drawable.city : R.drawable.launch);
            invalidate();
        }

        @Override protected void onDraw(Canvas canvas) {
            int w = getWidth(), h = getHeight();
            float scale = Math.max(w / (float) picture.getWidth(), h / (float) picture.getHeight());
            float width = scale * picture.getWidth(), height = scale * picture.getHeight();
            if (live) {
                bounds.set(0, 0, w, h);
            } else {
                float x = Math.max(w - width, Math.min(0, w * .5f - width * .675f));
                float y = (h - height) / 2;
                bounds.set(x, y, x + width, y + height);
            }
            paint.setShader(null);
            canvas.drawBitmap(picture, null, bounds, paint);
            int[] colors = live ? new int[]{0xe0080d20, 0x70102145, 0x99101938, 0xf0080c20}
                    : new int[]{0xe8030920, 0x19061634, 0x00091127, 0xff080d21};
            paint.setShader(new LinearGradient(0, 0, 0, h, colors,
                    new float[]{0, .22f, .51f, .96f}, Shader.TileMode.CLAMP));
            canvas.drawRect(0, 0, w, h, paint);
        }
    }
}
