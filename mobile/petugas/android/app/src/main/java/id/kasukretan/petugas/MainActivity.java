package id.kasukretan.petugas;

import android.os.Bundle;
import android.util.Log;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import java.lang.reflect.Method;
import java.util.Arrays;
import java.util.HashSet;

public class MainActivity extends BridgeActivity {

    private static final String TAG = "KasukretanPetugas";

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        injectBridgeKeDesa();
    }

    /**
     * Capacitor hanya menyuntik jembatan plugin (daftar plugin native) ke origin aplikasi
     * (https://localhost). Setelah petugas memilih desa, WebView membuka https://*.vercel.app,
     * sehingga plugin (printer Bluetooth, bagikan berkas) dianggap "not implemented".
     * Suntikkan skrip yang sama ke origin desa agar plugin tersedia di sana.
     */
    private void injectBridgeKeDesa() {
        try {
            if (!WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
                Log.w(TAG, "DOCUMENT_START_SCRIPT tidak didukung WebView ini");
                return;
            }
            Bridge bridge = getBridge();
            Method getInjector = Bridge.class.getDeclaredMethod("getJSInjector");
            getInjector.setAccessible(true);
            Object injector = getInjector.invoke(bridge);
            Method getScript = injector.getClass().getDeclaredMethod("getScriptString");
            getScript.setAccessible(true);
            String script = (String) getScript.invoke(injector);
            WebViewCompat.addDocumentStartJavaScript(
                bridge.getWebView(),
                script,
                new HashSet<>(Arrays.asList(
                    "https://*.vercel.app",
                    "https://kasukretan.net",
                    "https://*.kasukretan.net"
                ))
            );
        } catch (Throwable t) {
            Log.e(TAG, "Gagal menyuntik jembatan plugin ke origin desa", t);
        }
    }
}
