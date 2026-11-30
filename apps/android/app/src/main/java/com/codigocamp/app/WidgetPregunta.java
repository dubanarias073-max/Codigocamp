package com.codigocamp.app;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Pregunta rápida: una pregunta de tu curso que respondes TOCANDO la opción, en el mismo widget.
 * Te dice al instante si acertaste (verde/rojo), Codi celebra o se pone triste, y cuenta tus aciertos seguidos.
 * «Otra pregunta» trae una nueva. Es solo práctica: no gasta vidas.
 */
public class WidgetPregunta extends WidgetBase {
    static final String RESPONDER = "com.codigocamp.app.PREGUNTA_RESPONDER";
    static final String OTRA = "com.codigocamp.app.PREGUNTA_OTRA";
    private static final int[] OPCIONES = { R.id.op0, R.id.op1, R.id.op2, R.id.op3 };
    private static final String P_JSON = "preg_json", P_CUANDO = "preg_cuando", P_ELEGIDA = "preg_elegida",
            P_SEGUIDAS = "preg_seguidas", P_MEJOR = "preg_mejor", P_PIDIENDO = "preg_pidiendo", P_OTRA = "preg_otra";
    private static final long MEDIA_HORA = 30L * 60 * 1000;

    @Override
    boolean manejar(Context app, Intent intent) {
        String accion = intent.getAction();
        SharedPreferences p = Datos.prefs(app);
        if (RESPONDER.equals(accion)) {
            int i = intent.getIntExtra("i", -1);
            JSONObject q = guardada(p);
            if (q == null || p.getInt(P_ELEGIDA, -1) >= 0 || i < 0) return true;   // ya respondida
            JSONArray ops = q.optJSONArray("opciones");
            boolean bien = ops != null && i < ops.length() && ops.optString(i).equals(q.optString("respuesta"));
            int seguidas = bien ? p.getInt(P_SEGUIDAS, 0) + 1 : 0;
            p.edit().putInt(P_ELEGIDA, i).putInt(P_SEGUIDAS, seguidas)
                    .putInt(P_MEJOR, Math.max(seguidas, p.getInt(P_MEJOR, 0))).apply();
            redibujar(app, Datos.ultimo(app));
            return true;
        }
        if (OTRA.equals(accion)) {
            final PendingResult pendiente = goAsync();
            int n = p.getInt(P_OTRA, 0) + 1;
            p.edit().putInt(P_OTRA, n).putBoolean(P_PIDIENDO, true).apply();
            redibujar(app, Datos.ultimo(app));      // «Buscando otra…»
            new Thread(() -> {
                JSONObject d = null;
                try {
                    d = Datos.descargar(app, "otra=" + n);
                    JSONObject q = d.optJSONObject("pregunta");
                    if (q != null) poner(p, q);
                } catch (Exception ignorada) {
                    d = Datos.ultimo(app);
                } finally {
                    p.edit().putBoolean(P_PIDIENDO, false).apply();
                    redibujar(app, d);
                    pendiente.finish();
                }
            }).start();
            return true;
        }
        return false;
    }

    private static JSONObject guardada(SharedPreferences p) {
        try {
            String s = p.getString(P_JSON, null);
            return s == null ? null : new JSONObject(s);
        } catch (Exception e) {
            return null;
        }
    }

    private static void poner(SharedPreferences p, JSONObject q) {
        p.edit().putString(P_JSON, q.toString()).putLong(P_CUANDO, System.currentTimeMillis()).putInt(P_ELEGIDA, -1).apply();
    }

    /** La pregunta que se muestra: se queda fija mientras la respondes (no cambia bajo tu dedo) y se renueva cada 30 min. */
    private static JSONObject actual(Context c, JSONObject d) {
        SharedPreferences p = Datos.prefs(c);
        JSONObject q = guardada(p);
        JSONObject nueva = d != null ? d.optJSONObject("pregunta") : null;
        boolean vieja = System.currentTimeMillis() - p.getLong(P_CUANDO, 0) > MEDIA_HORA;
        if (nueva != null && (q == null || vieja)) {
            poner(p, nueva);
            return nueva;
        }
        return q;
    }

    private static PendingIntent accion(Context c, String accion, int codigo, int i) {
        Intent intent = new Intent(c, WidgetPregunta.class).setAction(accion).putExtra("i", i);
        return PendingIntent.getBroadcast(c, codigo, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    @Override
    RemoteViews vistas(Context c, JSONObject d, String error, boolean cerrada) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_pregunta);
        SharedPreferences p = Datos.prefs(c);
        v.setOnClickPendingIntent(R.id.abrir, Widgets.abrirApp(c, d != null ? d.optString("url_practicar", "") : "", 6));
        v.setOnClickPendingIntent(R.id.otra, accion(c, OTRA, 200, 0));
        v.setOnClickPendingIntent(R.id.codi, Reaccion.alTocar(c, WidgetPregunta.class, 13));
        int seguidas = p.getInt(P_SEGUIDAS, 0);
        v.setTextViewText(R.id.aciertos, seguidas > 0 ? "🎯 " + seguidas + " seguidas" : "🎯 Mejor: " + p.getInt(P_MEJOR, 0));
        boolean pidiendo = p.getBoolean(P_PIDIENDO, false);
        v.setTextViewText(R.id.otra, pidiendo ? "Buscando…" : "↻ Otra pregunta");

        JSONObject q = cerrada ? null : actual(c, d);
        if (q == null) {
            for (int id : OPCIONES) v.setViewVisibility(id, View.GONE);
            v.setViewVisibility(R.id.codigo, View.GONE);
            v.setViewVisibility(R.id.resultado, View.GONE);
            v.setImageViewResource(R.id.codi, Codi.imagen(cerrada ? "dormido" : "pensando"));
            v.setTextViewText(R.id.enunciado, cerrada || d == null ? (error != null ? error : "Abre CódigoCamp e inicia sesión.")
                    : "Elige un curso en la app y aquí te llegan preguntas.");
            return v;
        }

        v.setTextViewText(R.id.enunciado, q.optString("enunciado"));
        String codigo = q.optString("codigo", "").trim();
        v.setViewVisibility(R.id.codigo, codigo.isEmpty() ? View.GONE : View.VISIBLE);
        v.setTextViewText(R.id.codigo, codigo);
        JSONArray ops = q.optJSONArray("opciones");
        String respuesta = q.optString("respuesta");
        int elegida = p.getInt(P_ELEGIDA, -1);
        boolean respondida = elegida >= 0;
        for (int i = 0; i < OPCIONES.length; i++) {
            String texto = ops != null && i < ops.length() ? ops.optString(i) : null;
            if (texto == null) {
                v.setViewVisibility(OPCIONES[i], View.GONE);
                continue;
            }
            boolean correcta = texto.equals(respuesta);
            v.setViewVisibility(OPCIONES[i], View.VISIBLE);
            v.setTextViewText(OPCIONES[i], (respondida && correcta ? "✓ " : respondida && i == elegida ? "✗ " : "") + texto);
            int fondo = !respondida ? R.drawable.opcion : correcta ? R.drawable.opcion_bien : i == elegida ? R.drawable.opcion_mal : R.drawable.opcion_apagada;
            v.setInt(OPCIONES[i], "setBackgroundResource", fondo);
            v.setTextColor(OPCIONES[i], respondida && !correcta && i != elegida ? 0xFF6B7499 : 0xFFE5EAFF);
            v.setOnClickPendingIntent(OPCIONES[i], accion(c, RESPONDER, 100 + i, i));
        }

        if (!respondida) {
            v.setInt(R.id.raiz, "setBackgroundResource", R.drawable.term_cian);
            v.setViewVisibility(R.id.resultado, View.GONE);
            v.setImageViewResource(R.id.codi, Codi.imagen("pensando"));
            v.setTextViewText(R.id.titulo, "❯ quiz --rapido");
            v.setTextColor(R.id.titulo, 0xFF22D3EE);
        } else {
            boolean bien = ops != null && elegida < ops.length() && ops.optString(elegida).equals(respuesta);
            String exp = q.optString("explicacion", "").trim();
            v.setViewVisibility(R.id.resultado, View.VISIBLE);
            v.setTextViewText(R.id.resultado, exp.isEmpty() ? (bien ? "¡Así se hace!" : "La correcta está en verde.") : exp);
            v.setImageViewResource(R.id.codi, Codi.imagen(bien ? (seguidas >= 5 ? "fuego" : "celebra") : "triste"));
            v.setTextViewText(R.id.titulo, bien ? (seguidas >= 5 ? "✔ ¡" + seguidas + " seguidas! 🔥" : "✔ ¡Correcto! 🎉") : "✗ Casi… ¡a la próxima! 💪");
            v.setTextColor(R.id.titulo, bien ? 0xFFB6F23C : 0xFFFF4D6D);
            v.setInt(R.id.raiz, "setBackgroundResource", bien ? R.drawable.term_lima : R.drawable.term_rojo);
        }
        String[] r = Reaccion.actual(c);
        if (r != null) v.setImageViewResource(R.id.codi, Codi.imagen(r[0]));
        return v;
    }
}
