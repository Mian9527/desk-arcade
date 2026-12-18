package com.moyu.arcade;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.LinkAddress;
import android.net.LinkProperties;
import android.net.Network;
import android.net.NetworkCapabilities;

import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.SocketException;
import java.util.Collections;
import java.util.Enumeration;
import java.util.Locale;

final class Lan {
    static final int PORT = 8000;
    final String ip;
    final String origin;
    final String type;

    private Lan(InetAddress address, String type) {
        this.ip = address.getHostAddress();
        this.origin = "http://" + ip + ":" + PORT + "/";
        this.type = type;
    }

    private static boolean usable(InetAddress address) {
        return address instanceof Inet4Address && address.isSiteLocalAddress();
    }

    // Don't require internet validation: the router can be completely offline.
    @SuppressWarnings("deprecation")
    static Lan find(Context context) {
        ConnectivityManager cm = context.getSystemService(ConnectivityManager.class);
        Network active = cm.getActiveNetwork();
        Lan wifi = null, ethernet = null;
        for (Network net : cm.getAllNetworks()) {
            NetworkCapabilities caps = cm.getNetworkCapabilities(net);
            LinkProperties props = cm.getLinkProperties(net);
            if (props == null || caps == null || caps.hasTransport(NetworkCapabilities.TRANSPORT_VPN)) continue;
            for (LinkAddress link : props.getLinkAddresses()) {
                InetAddress ip = link.getAddress();
                if (!usable(ip)) continue;
                if (caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) {
                    wifi = new Lan(ip, "Wi-Fi");
                    if (net.equals(active)) return wifi;
                } else if (caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)) {
                    ethernet = new Lan(ip, "有线网络");
                }
            }
        }
        if (wifi != null) return wifi;
        // A phone sharing its hotspot can have cellular as the default network.
        // Only consider LAN interfaces, never tun*, rmnet* or the cellular default.
        try {
            Enumeration<NetworkInterface> interfaces = NetworkInterface.getNetworkInterfaces();
            if (interfaces != null) for (NetworkInterface nic : Collections.list(interfaces)) {
                String name = nic.getName().toLowerCase(Locale.ROOT);
                if (!name.matches("(wlan|swlan|softap|ap|br|ap_br_wlan)[0-9]+")) continue;
                for (InetAddress ip : Collections.list(nic.getInetAddresses())) {
                    if (usable(ip)) return new Lan(ip, "无线局域网");
                }
            }
        } catch (SocketException | SecurityException ignored) {
            // Some Android builds hide tethered interfaces from third-party apps.
        }
        return ethernet;
    }
}
