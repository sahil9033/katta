package dev.vppkatta.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import androidx.browser.customtabs.CustomTabsIntent;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

@CapacitorPlugin(name = "KattaAuth")
public class KattaAuthPlugin extends Plugin {
    private static final String REDIRECT_URI = "dev.vppkatta.app://oauth/callback";
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private PluginCall pendingCall;
    private String pendingState;
    private String pendingVerifier;
    private String pendingClientId;
    private boolean launchedCustomTab = false;

    @PluginMethod
    public void signInWithGoogle(PluginCall call) {
        String clientId = call.getString("clientId", "");
        if (clientId == null || clientId.trim().isEmpty()) {
            JSObject res = new JSObject();
            res.put("error", "Google Android OAuth client ID (VITE_GOOGLE_ANDROID_CLIENT_ID) is not configured yet.");
            call.resolve(res);
            return;
        }
        try {
            SecureRandom rng = new SecureRandom();
            byte[] verifierBytes = new byte[32];
            rng.nextBytes(verifierBytes);
            String verifier = base64Url(verifierBytes);
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(verifier.getBytes(StandardCharsets.US_ASCII));
            String challenge = base64Url(digest);

            byte[] stateBytes = new byte[24];
            rng.nextBytes(stateBytes);
            String state = base64Url(stateBytes);

            pendingCall = call;
            pendingState = state;
            pendingVerifier = verifier;
            pendingClientId = clientId.trim();
            launchedCustomTab = true;

            String authUrl = "https://accounts.google.com/o/oauth2/v2/auth"
                + "?client_id=" + enc(pendingClientId)
                + "&redirect_uri=" + enc(REDIRECT_URI)
                + "&response_type=code"
                + "&scope=" + enc("openid email profile")
                + "&code_challenge=" + enc(challenge)
                + "&code_challenge_method=S256"
                + "&state=" + enc(state)
                + "&hd=" + enc("pvppcoe.ac.in")
                + "&prompt=select_account";

            CustomTabsIntent tabs = new CustomTabsIntent.Builder().build();
            tabs.launchUrl(getActivity(), Uri.parse(authUrl));
        } catch (Exception e) {
            clearPending();
            JSObject res = new JSObject();
            res.put("error", e.getMessage() != null ? e.getMessage() : "Could not start Google sign-in.");
            call.resolve(res);
        }
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        if (intent == null || intent.getData() == null || pendingCall == null) return;
        Uri uri = intent.getData();
        if (!"dev.vppkatta.app".equals(uri.getScheme()) || !"oauth".equals(uri.getHost())) return;

        launchedCustomTab = false;
        PluginCall call = pendingCall;
        String expectedState = pendingState;
        String verifier = pendingVerifier;
        String clientId = pendingClientId;
        clearPending();

        String err = uri.getQueryParameter("error");
        if (err != null) {
            JSObject res = new JSObject();
            res.put("cancelled", true);
            call.resolve(res);
            return;
        }
        String code = uri.getQueryParameter("code");
        String state = uri.getQueryParameter("state");
        if (code == null || expectedState == null || !expectedState.equals(state)) {
            JSObject res = new JSObject();
            res.put("error", "OAuth state validation failed.");
            call.resolve(res);
            return;
        }

        executor.execute(() -> {
            JSObject out = new JSObject();
            try {
                String idToken = exchangeCode(clientId, code, verifier);
                out.put("idToken", idToken);
            } catch (Exception e) {
                out.put("error", e.getMessage() != null ? e.getMessage() : "OAuth token exchange failed.");
            }
            mainHandler.post(() -> call.resolve(out));
        });
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        if (launchedCustomTab && pendingCall != null) {
            mainHandler.postDelayed(() -> {
                if (launchedCustomTab && pendingCall != null) {
                    PluginCall call = pendingCall;
                    clearPending();
                    JSObject res = new JSObject();
                    res.put("cancelled", true);
                    call.resolve(res);
                }
            }, 600);
        }
    }

    private String exchangeCode(String clientId, String code, String verifier) throws Exception {
        URL url = new URL("https://oauth2.googleapis.com/token");
        HttpsURLConnection conn = (HttpsURLConnection) url.openConnection();
        conn.setRequestMethod("POST");
        conn.setRequestProperty("Content-Type", "application/x-www-form-urlencoded");
        conn.setDoOutput(true);
        String body = "client_id=" + enc(clientId)
            + "&code=" + enc(code)
            + "&code_verifier=" + enc(verifier)
            + "&redirect_uri=" + enc(REDIRECT_URI)
            + "&grant_type=authorization_code";
        try (OutputStream os = conn.getOutputStream()) {
            os.write(body.getBytes(StandardCharsets.UTF_8));
        }
        int status = conn.getResponseCode();
        InputStream stream = status >= 200 && status < 300 ? conn.getInputStream() : conn.getErrorStream();
        StringBuilder sb = new StringBuilder();
        try (BufferedReader br = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
            String line;
            while ((line = br.readLine()) != null) sb.append(line);
        }
        JSONObject json = new JSONObject(sb.toString());
        if (status < 200 || status >= 300 || !json.has("id_token")) {
            throw new Exception(json.optString("error_description", "Token exchange failed (" + status + ")"));
        }
        return json.getString("id_token");
    }

    private void clearPending() {
        pendingCall = null;
        pendingState = null;
        pendingVerifier = null;
        pendingClientId = null;
        launchedCustomTab = false;
    }

    private static String base64Url(byte[] bytes) {
        return Base64.encodeToString(bytes, Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
    }

    private static String enc(String val) throws Exception {
        return URLEncoder.encode(val, "UTF-8");
    }
}
