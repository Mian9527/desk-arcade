package com.moyu.arcade;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.WriterException;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel;

import java.util.Collections;

final class Invitation {
    final String url;
    final String room;

    private Invitation(String url, String room) {
        this.url = url;
        this.room = room;
    }

    static Invitation hall(String origin) {
        return new Invitation(origin, "");
    }

    // Rebuild from the local origin and the live seat, never from a stale invitation URL.
    Invitation forPage(String page, String code) {
        if (page == null || !page.startsWith(url) || !code.matches("[0-9]{4}")) return this;
        String game = page.substring(url.length()).split("[?#]", 2)[0];
        if (!game.matches("[a-z]+/")) return this;
        return new Invitation(url + game + "?room=" + code, code);
    }

    BitMatrix qr(int size) {
        try {
            return new QRCodeWriter().encode(url, BarcodeFormat.QR_CODE, size, size,
                    Collections.singletonMap(EncodeHintType.ERROR_CORRECTION, ErrorCorrectionLevel.Q));
        } catch (WriterException e) {
            throw new IllegalArgumentException(e);
        }
    }
}
