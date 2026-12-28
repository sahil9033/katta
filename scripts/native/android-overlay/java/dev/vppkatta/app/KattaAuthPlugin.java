package dev.vppkatta.app;

import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import androidx.annotation.NonNull;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.NoCredentialException;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "KattaAuth")
public class KattaAuthPlugin extends Plugin {
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    @PluginMethod
    public void signInWithGoogle(PluginCall call) {
        String serverClientId = call.getString("serverClientId", "");
        if (serverClientId == null || serverClientId.trim().isEmpty()) {
            serverClientId = call.getString("clientId", "");
        }
        if (serverClientId == null || serverClientId.trim().isEmpty()) {
            JSObject res = new JSObject();
            res.put("error", "Google Web Client ID (VITE_GOOGLE_WEB_CLIENT_ID) is not configured yet.");
            call.resolve(res);
            return;
        }

        try {
            GetGoogleIdOption googleIdOption = new GetGoogleIdOption.Builder()
                .setFilterByAuthorizedAccounts(false)
                .setServerClientId(serverClientId.trim())
                .build();

            GetCredentialRequest request = new GetCredentialRequest.Builder()
                .addCredentialOption(googleIdOption)
                .build();

            CredentialManager credentialManager = CredentialManager.create(getActivity());
            CancellationSignal cancellationSignal = new CancellationSignal();

            credentialManager.getCredentialAsync(
                getActivity(),
                request,
                cancellationSignal,
                executor,
                new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                    @Override
                    public void onResult(@NonNull GetCredentialResponse response) {
                        JSObject out = new JSObject();
                        try {
                            Credential credential = response.getCredential();
                            if (credential instanceof CustomCredential
                                && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
                                GoogleIdTokenCredential idCred = GoogleIdTokenCredential.createFrom(credential.getData());
                                out.put("idToken", idCred.getIdToken());
                            } else {
                                out.put("error", "Unexpected Google credential type returned.");
                            }
                        } catch (Exception e) {
                            out.put("error", e.getMessage() != null ? e.getMessage() : "Could not parse Google credential.");
                        }
                        mainHandler.post(() -> call.resolve(out));
                    }

                    @Override
                    public void onError(@NonNull GetCredentialException e) {
                        JSObject out = new JSObject();
                        if (e instanceof GetCredentialCancellationException) {
                            out.put("cancelled", true);
                        } else if (e instanceof NoCredentialException) {
                            out.put("error", "No eligible Google account found on this device. Add your @pvppcoe.ac.in account in Android Settings or sign in with college email.");
                        } else {
                            out.put("error", e.getMessage() != null ? e.getMessage() : "Google sign-in failed.");
                        }
                        mainHandler.post(() -> call.resolve(out));
                    }
                }
            );
        } catch (Exception e) {
            JSObject res = new JSObject();
            res.put("error", e.getMessage() != null ? e.getMessage() : "Could not start Google sign-in.");
            call.resolve(res);
        }
    }
}
