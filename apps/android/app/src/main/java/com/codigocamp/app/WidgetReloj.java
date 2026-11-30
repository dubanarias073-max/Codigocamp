package com.codigocamp.app;

import android.content.Context;
import android.os.SystemClock;
import android.widget.RemoteViews;

import org.json.JSONObject;

/**
 * Reloj del día: ventana de terminal con la cuenta regresiva hasta medianoche para salvar la racha, un 🔥 grande
 * y el borde que cambia de color (lima a salvo, ámbar pendiente, rojo cuando faltan menos de 3 horas, cian sin racha).
 */
public class WidgetReloj extends WidgetBase {
    @Override
    RemoteViews vistas(Context c, JSONObject d, String error, boolean cerrada) {
        long ahora = System.currentTimeMillis();
        long fin = Widgets.finDelDia();
        long quedan = fin - ahora;
        boolean practicado = d != null && d.optBoolean("practicado_hoy");
        int racha = d != null ? d.optInt("racha", 0) : 0;
        boolean urgente = !practicado && quedan <= Widgets.TRES_HORAS;

        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_reloj);
        v.setOnClickPendingIntent(R.id.raiz, Widgets.abrirApp(c, d != null ? d.optString("url_practicar", "") : "", 1));
        // Borde según el día: lima (a salvo), rojo (últimas 3 horas), ámbar (pendiente), cian (aún sin racha)
        v.setInt(R.id.raiz, "setBackgroundResource", practicado ? R.drawable.term_lima : urgente ? R.drawable.term_rojo
                : racha > 0 ? R.drawable.term_ambar : R.drawable.term_cian);

        // Cronómetro hacia atrás: Android lo hace avanzar solo, sin gastar batería en actualizaciones.
        v.setChronometer(R.id.cronometro, SystemClock.elapsedRealtime() + quedan, null, true);
        v.setChronometerCountDown(R.id.cronometro, true);
        int color = practicado ? WidgetRacha.LIMA : urgente ? WidgetRacha.ROJO : racha > 0 ? WidgetRacha.AMBAR : WidgetRacha.CIAN;
        v.setTextColor(R.id.cronometro, color);
        v.setProgressBar(R.id.barra, 1000, (int) Math.min(1000, Math.max(0, 1000 - quedan * 1000 / (24L * 3600 * 1000))), false);

        String animo = practicado ? (racha >= 7 ? "fuego" : "feliz") : urgente ? "alarma" : racha > 0 ? "preocupado" : "saludo";
        v.setImageViewResource(R.id.codi, Codi.imagen(animo));
        if (cerrada || d == null) {
            v.setInt(R.id.raiz, "setBackgroundResource", R.drawable.term_gris);
            v.setTextViewText(R.id.prompt, "$ codigocamp login");
            v.setTextViewText(R.id.racha, "");
            v.setTextViewText(R.id.fuego, "⏰");
            v.setTextViewText(R.id.estado, "✗ " + (error != null ? error : "Abre CódigoCamp e inicia sesión."));
            v.setTextColor(R.id.estado, WidgetRacha.AMBAR);
            return v;
        }
        v.setTextViewText(R.id.racha, "🔥 " + racha);
        v.setTextViewText(R.id.prompt, practicado ? "$ racha --estado  # a salvo" : racha > 0 ? "$ tiempo --para-salvar-la-racha" : "$ tiempo --para-empezar");
        // El 🔥 grande: encendido y más grande si ya practicaste; ⏳ si aún no hay racha
        v.setTextViewText(R.id.fuego, racha > 0 || practicado ? "🔥" : "⏳");
        v.setFloat(R.id.fuego, "setTextSize", practicado ? 40f : urgente ? 30f : 32f);
        v.setTextViewText(R.id.estado, practicado ? "✔ ya practicaste · mañana sigue tu racha"
                : urgente ? "⚠ ¡menos de 3 horas! haz una lección ya" : racha > 0 ? "▸ el día termina a medianoche" : "▸ una lección enciende tu 🔥");
        v.setTextColor(R.id.estado, color);
        return v;
    }

    @Override
    void despues(Context c, JSONObject d) {
        long fin = Widgets.finDelDia();
        // Redibujar justo al entrar en las últimas 3 horas (rojo) y al empezar el día siguiente.
        Widgets.programar(c, WidgetReloj.class, fin - Widgets.TRES_HORAS + 1000, 31);
        Widgets.programar(c, WidgetReloj.class, fin + 5000, 32);
    }
}
