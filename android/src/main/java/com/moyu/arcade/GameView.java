package com.moyu.arcade;

import android.annotation.SuppressLint;
import android.graphics.Bitmap;
import android.view.Gravity;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import java.io.ByteArrayInputStream;

import static com.moyu.arcade.Ui.*;

/** One persistent player tab. Opening the host panel or sharing never reloads a seat. */
final class GameView extends LinearLayout {
    private final MainActivity owner;
    private final Invitation hall;
    private final WebView page;
    private final LinearLayout bar;
    private final TextView title;

    @SuppressLint("SetJavaScriptEnabled")
    GameView(MainActivity owner, Invitation hall) {
        super(owner);
        this.owner = owner;
        this.hall = hall;
        setOrientation(VERTICAL);
        setBackgroundColor(0xff090d22);
        setKeepScreenOn(true);
        bar = row(owner);
        bar.addView(tool(owner, "", R.drawable.ic_back, "返回开服页", v -> owner.home()));
        title = label(owner, "正在进入…", 16, WHITE, true);
        title.setSingleLine(true);
        title.setGravity(Gravity.CENTER_VERTICAL);
        title.setEllipsize(android.text.TextUtils.TruncateAt.END);
        bar.addView(title, new LayoutParams(0, LayoutParams.WRAP_CONTENT, 1));
        bar.addView(tool(owner, "邀请", R.drawable.ic_qr, "邀请好友", v -> invite()));
        bar.addView(tool(owner, "", R.drawable.ic_expand, "全屏游戏", v -> owner.fullscreen(true)));
        addView(bar, LayoutParams.MATCH_PARENT, dp(owner, 48));

        page = new WebView(owner);
        page.setBackgroundColor(0xff090d22);
        WebSettings settings = page.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setLoadWithOverviewMode(true);
        settings.setUseWideViewPort(true);
        page.setWebChromeClient(new WebChromeClient() {
            @Override public void onReceivedTitle(WebView view, String text) {
                if (text != null && !text.isEmpty()) title.setText(text);
            }
        });
        page.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !request.getUrl().toString().startsWith(hall.url);
            }

            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (url.startsWith(hall.url) || url.startsWith("blob:" + hall.url) || url.startsWith("data:"))
                    return null;
                return new WebResourceResponse("text/plain", "UTF-8", new ByteArrayInputStream(new byte[0]));
            }

            @Override public void onPageStarted(WebView view, String url, Bitmap favicon) {
                title.setText("正在进入…");
            }

            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) post(() -> owner.gameFailed(GameView.this));
            }

            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                owner.gameFailed(GameView.this);
                return true;
            }
        });
        addView(page, new LayoutParams(LayoutParams.MATCH_PARENT, 0, 1));
        page.loadUrl(hall.url);
    }

    private void invite() {
        String current = page.getUrl();
        page.evaluateJavascript("String(window.ArcadeChat?.room || '')", value -> {
            if (!isShown() || current == null || !current.equals(page.getUrl())) return;
            String room = value != null && value.matches("\"[0-9]{4}\"") ? value.substring(1, 5) : "";
            owner.invite(hall.forPage(current, room));
        });
    }

    void hideBar(boolean hide) {
        bar.setVisibility(hide ? GONE : VISIBLE);
        if (hide) Toast.makeText(owner, "按返回键退出全屏", Toast.LENGTH_SHORT).show();
    }

    void resumeGame() { page.onResume(); }
    void pauseGame() { page.onPause(); }

    void dispose() {
        removeView(page);
        page.destroy();
    }
}
