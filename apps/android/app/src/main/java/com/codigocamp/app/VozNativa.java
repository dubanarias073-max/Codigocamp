package com.codigocamp.app;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.webkit.WebView;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Locale;

/**
 * Voz para la videollamada de entrevista con Codi dentro de la app (el WebView no trae voz del navegador):
 *  · Codi habla con el motor de voz del teléfono (TextToSpeech) → avisa a la página con ccVozInicio()/ccVozFin().
 *  · Tú respondes hablando (SpeechRecognizer) → ccEscuchado(texto, esFinal) y ccEscuchaFin(error).
 */
final class VozNativa {
    static final int PEDIR_MICROFONO = 78;
    private final Activity act;
    private final WebView web;
    private TextToSpeech tts;
    private boolean ttsListo;
    private String pendiente;
    private SpeechRecognizer rec;
    private boolean escuchaPendiente;

    VozNativa(Activity act, WebView web) {
        this.act = act;
        this.web = web;
    }

    private void js(String codigo) {
        act.runOnUiThread(() -> web.evaluateJavascript(codigo, null));
    }

    // ------------------------------------------------------------------------------------------ hablar ----
    void hablar(String texto) {
        act.runOnUiThread(() -> {
            if (tts == null) {
                pendiente = texto;
                tts = new TextToSpeech(act, estado -> {
                    ttsListo = estado == TextToSpeech.SUCCESS;
                    if (!ttsListo) { js("window.ccVozFin&&window.ccVozFin()"); return; }
                    int r = tts.setLanguage(new Locale("es", "CO"));
                    if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) tts.setLanguage(new Locale("es"));
                    tts.setSpeechRate(1.02f);
                    tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                        @Override public void onStart(String id) { js("window.ccVozInicio&&window.ccVozInicio()"); }
                        @Override public void onDone(String id) { js("window.ccVozFin&&window.ccVozFin()"); }
                        @Override public void onError(String id) { js("window.ccVozFin&&window.ccVozFin()"); }
                    });
                    if (pendiente != null) { decir(pendiente); pendiente = null; }
                });
                return;
            }
            if (ttsListo) decir(texto); else pendiente = texto;
        });
    }

    private void decir(String texto) {
        tts.speak(texto, TextToSpeech.QUEUE_FLUSH, null, "codi" + System.currentTimeMillis());
    }

    void callar() {
        act.runOnUiThread(() -> { if (tts != null) tts.stop(); });
    }

    // ----------------------------------------------------------------------------------------- escuchar ----
    boolean puedeEscuchar() {
        return SpeechRecognizer.isRecognitionAvailable(act);
    }

    void escuchar() {
        act.runOnUiThread(() -> {
            if (Build.VERSION.SDK_INT >= 23 && act.checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                escuchaPendiente = true;
                act.requestPermissions(new String[] { Manifest.permission.RECORD_AUDIO }, PEDIR_MICROFONO);
                return;
            }
            empezar();
        });
    }

    /** Respuesta del permiso del micrófono (desde MainActivity.onRequestPermissionsResult). */
    void permiso(boolean concedido) {
        if (!escuchaPendiente) return;
        escuchaPendiente = false;
        if (concedido) empezar(); else js("window.ccEscuchaFin&&window.ccEscuchaFin('permiso')");
    }

    private void empezar() {
        if (!SpeechRecognizer.isRecognitionAvailable(act)) { js("window.ccEscuchaFin&&window.ccEscuchaFin('no-disponible')"); return; }
        if (rec == null) {
            rec = SpeechRecognizer.createSpeechRecognizer(act);
            rec.setRecognitionListener(new RecognitionListener() {
                @Override public void onReadyForSpeech(Bundle b) { js("window.ccEscuchaInicio&&window.ccEscuchaInicio()"); }
                @Override public void onBeginningOfSpeech() { }
                @Override public void onRmsChanged(float v) { }
                @Override public void onBufferReceived(byte[] b) { }
                @Override public void onEndOfSpeech() { }
                @Override public void onError(int e) { js("window.ccEscuchaFin&&window.ccEscuchaFin('" + e + "')"); }
                @Override public void onResults(Bundle b) { enviar(b, true); js("window.ccEscuchaFin&&window.ccEscuchaFin('')"); }
                @Override public void onPartialResults(Bundle b) { enviar(b, false); }
                @Override public void onEvent(int t, Bundle b) { }
            });
        }
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "es-CO");
        i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L);
        rec.startListening(i);
    }

    private void enviar(Bundle b, boolean fin) {
        ArrayList<String> r = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        if (r == null || r.isEmpty()) return;
        js("window.ccEscuchado&&window.ccEscuchado(" + JSONObject.quote(r.get(0)) + "," + fin + ")");
    }

    void pararEscucha() {
        act.runOnUiThread(() -> { if (rec != null) rec.stopListening(); });
    }

    void destruir() {
        if (tts != null) { tts.stop(); tts.shutdown(); tts = null; }
        if (rec != null) { rec.destroy(); rec = null; }
    }
}
