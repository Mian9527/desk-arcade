package com.moyu.arcade;

import com.google.zxing.BinaryBitmap;
import com.google.zxing.RGBLuminanceSource;
import com.google.zxing.common.HybridBinarizer;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeReader;
import org.junit.Test;

import static org.junit.Assert.assertEquals;

public final class InvitationTest {
    private static final String HOME = "http://192.168.124.198:8000/";

    @Test public void scanningTheDisplayedCodeOpensThePhoneAddress() throws Exception {
        BitMatrix qr = Invitation.hall(HOME).qr(480);
        int[] pixels = new int[480 * 480];
        for (int y = 0; y < 480; y++)
            for (int x = 0; x < 480; x++)
                pixels[y * 480 + x] = qr.get(x, y) ? 0xff060d24 : 0xffffffff;
        var source = new RGBLuminanceSource(480, 480, pixels);
        var bitmap = new BinaryBitmap(new HybridBinarizer(source));
        assertEquals(HOME, new QRCodeReader().decode(bitmap).getText());
    }

    @Test public void roomInvitesKeepTheGameAndCodeButNoPrivateQueryParameters() {
        Invitation hall = Invitation.hall(HOME);
        assertEquals(HOME + "mahjong/?room=0246",
                hall.forPage(HOME + "mahjong/?key=secret#old", "0246").url);
        assertEquals(HOME + "island/?room=8765", hall.forPage(HOME + "island/", "8765").url);
        assertEquals(HOME, hall.forPage(HOME + "mahjong/?room=1111", "").url);
        assertEquals(HOME, hall.forPage(HOME + "mahjong/", "1&foo").url);
        assertEquals(HOME, hall.forPage("https://example.org/mahjong/", "1234").url);
        assertEquals(HOME, hall.forPage(HOME + "../other", "1234").url);
        assertEquals(HOME, hall.forPage(HOME, "1234").url);
    }
}
