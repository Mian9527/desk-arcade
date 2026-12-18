package com.moyu.arcade;

import android.content.Context;
import android.content.res.ColorStateList;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.view.Gravity;
import android.view.View;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;

import static android.view.ViewGroup.LayoutParams.MATCH_PARENT;
import static android.view.ViewGroup.LayoutParams.WRAP_CONTENT;

final class Ui {
    static final int WHITE = 0xfff4f8ff, MUTED = 0xffb8c7e4, MINT = 0xff51f4de, INK = 0xff061d34;

    static int dp(Context context, int value) {
        return Math.round(value * context.getResources().getDisplayMetrics().density);
    }

    static GradientDrawable round(Context c, int radius, int color, int line) {
        GradientDrawable bg = new GradientDrawable();
        bg.setCornerRadius(dp(c, radius));
        bg.setColor(color);
        if (line != 0) bg.setStroke(dp(c, 1), line);
        return bg;
    }

    static LinearLayout row(Context c) {
        LinearLayout layout = new LinearLayout(c);
        layout.setGravity(Gravity.CENTER);
        return layout;
    }

    static TextView label(Context c, String text, int size, int color, boolean bold) {
        TextView label = new TextView(c);
        label.setGravity(Gravity.CENTER);
        label.setTextColor(color);
        label.setTextSize(size);
        label.setText(text);
        label.setIncludeFontPadding(false);
        if (bold) label.setTypeface(Typeface.DEFAULT_BOLD);
        return label;
    }

    static Drawable icon(Context c, int id, int size, int tint) {
        Drawable image = c.getDrawable(id).mutate();
        image.setBounds(0, 0, dp(c, size), dp(c, size));
        image.setTint(tint);
        return image;
    }

    static View button(Context c, String text, int icon, boolean primary, View.OnClickListener tap) {
        int ink = primary ? INK : WHITE;
        LinearLayout b = row(c);
        b.setMinimumHeight(dp(c, primary ? 60 : 54));
        b.setContentDescription(text);
        GradientDrawable bg = round(c, 18, 0xe71a2644, 0x665b759d);
        if (primary) {
            bg = round(c, 18, MINT, 0x999afffc);
            bg.setOrientation(GradientDrawable.Orientation.TL_BR);
            bg.setColors(new int[]{0xff78ffe1, 0xff43edec, 0xff41c9ff});
            b.setElevation(dp(c, 5));
        }
        b.setBackground(new RippleDrawable(ColorStateList.valueOf(0x4dffffff), bg, null));
        b.setPadding(dp(c, 18), dp(c, 10), dp(c, 18), dp(c, 10));
        ImageView symbol = new ImageView(c);
        symbol.setImageResource(icon);
        symbol.setColorFilter(ink);
        int size = dp(c, primary ? 23 : 20);
        b.addView(symbol, size, size);
        TextView title = label(c, text, primary ? 19 : 17, ink, true);
        title.setPadding(dp(c, 10), 0, 0, 0);
        b.addView(title);
        b.setOnClickListener(tap);
        b.setFocusable(true);
        return b;
    }

    static TextView tool(Context c, String text, int id, String description, View.OnClickListener tap) {
        TextView tool = label(c, text, 15, WHITE, true);
        tool.setPadding(dp(c, 12), 0, dp(c, 12), 0);
        tool.setMinHeight(dp(c, 48));
        tool.setMinWidth(dp(c, 48));
        tool.setContentDescription(description);
        tool.setCompoundDrawablePadding(text.isEmpty() ? 0 : dp(c, 7));
        tool.setCompoundDrawables(icon(c, id, 21, WHITE), null, null, null);
        tool.setBackground(new RippleDrawable(ColorStateList.valueOf(0x42ffffff), null,
                round(c, 16, WHITE, 0)));
        tool.setOnClickListener(tap);
        tool.setFocusable(true);
        return tool;
    }

    static void stack(LinearLayout parent, View child, int top) {
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT);
        p.topMargin = dp(parent.getContext(), top);
        parent.addView(child, p);
    }
}
