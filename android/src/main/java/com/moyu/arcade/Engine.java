package com.moyu.arcade;

import android.content.Context;

import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.BufferedReader;
import java.io.File;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.Proxy;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/** Loads only the signed APK's assets. The installed libraries stay read-only. */
final class Engine {
    private static final String READY = "摸鱼街机厅  ";

    static Process launch(Context context, Lan lan) throws IOException {
        File nativeDir = new File(context.getApplicationInfo().nativeLibraryDir);
        Path base = context.getNoBackupFilesDir().toPath();
        Path game = unpack(context, base);
        ProcessBuilder command = new ProcessBuilder(
                new File(nativeDir, "libarcadenode.so").getPath(), "--no-warnings",
                "--require", "./android.cjs", "server.cjs", lan.ip, Integer.toString(Lan.PORT));
        command.directory(game.toFile()).redirectErrorStream(true);
        Map<String, String> env = command.environment();
        env.remove("ARCADE_PUBLIC_ORIGIN");
        env.remove("NODE_OPTIONS");
        env.put("HOME", base.toString());
        env.put("TMPDIR", context.getCacheDir().getPath());
        env.put("LD_LIBRARY_PATH", nativeDir.toString());
        return command.start();
    }

    // Store saves separately, so changing the bundled games cannot erase them.
    private static Path unpack(Context context, Path base) throws IOException {
        String id;
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                context.getAssets().open("arcade.sha256"), StandardCharsets.US_ASCII))) {
            id = reader.readLine();
        }
        if (id == null || !id.matches("[0-9a-f]{64}")) throw new IOException("Invalid game manifest");
        Path game = base.resolve("arcade");
        Path marker = game.resolve("installed");
        if (Files.isRegularFile(marker) &&
                id.equals(new String(Files.readAllBytes(marker), StandardCharsets.US_ASCII))) return game;

        Path data = Files.createDirectories(base.resolve("saves"));
        if (Files.exists(game)) {
            // Files.walk does not follow the data symlink.
            try (var paths = Files.walk(game)) {
                for (Path p : paths.sorted(Comparator.reverseOrder()).toArray(Path[]::new))
                    Files.delete(p);
            }
        }
        Files.createDirectories(game);
        try (ZipInputStream zip = new ZipInputStream(new BufferedInputStream(
                context.getAssets().open("arcade.zip")))) {
            for (ZipEntry entry; (entry = zip.getNextEntry()) != null;) {
                Path dest = game.resolve(entry.getName()).normalize();
                if (!dest.startsWith(game) || dest.startsWith(game.resolve("data")))
                    throw new IOException("Invalid asset path");
                Files.createDirectories(dest.getParent());
                Files.copy(zip, dest);
            }
        }
        Files.createSymbolicLink(game.resolve("data"), data);
        Files.write(marker, id.getBytes(StandardCharsets.US_ASCII));
        return game;
    }

    static boolean ready(String line, Lan lan) {
        return line.equals(READY + lan.origin);
    }

    static void verify(Lan lan) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(lan.origin + "health").openConnection(Proxy.NO_PROXY);
        try {
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(3500);
            c.setReadTimeout(4000);
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(c.getInputStream(),
                    StandardCharsets.UTF_8))) {
                JSONObject body = new JSONObject(reader.readLine());
                if (!body.optBoolean("ok") || !"arcade".equals(body.optString("game")))
                    throw new IOException("Invalid response");
            } catch (org.json.JSONException e) {
                throw new IOException(e);
            }
        } finally {
            c.disconnect();
        }
    }
}
