package com.codigocamp.app;

import android.content.Context;
import android.widget.RemoteViews;

import org.json.JSONObject;

/** Codi en tu pantalla de inicio: cambia de ánimo con tu racha y la hora, y te dice cuánto queda del día. */
public class WidgetCodi extends WidgetBase {
    @Override
    RemoteViews vistas(Context c, JSONObject d, String error, boolean cerrada) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_codi);
        v.setOnClickPendingIntent(R.id.raiz, Widgets.abrirApp(c, d != null ? d.optString("url_practicar", "") : "", 2));
        v.setOnClickPendingIntent(R.id.codi, Reaccion.alTocar(c, WidgetCodi.class, 11));   // tócalo: te responde
        String[] r = Reaccion.actual(c);
        if (cerrada || d == null) {
            v.setInt(R.id.raiz, "setBackgroundResource", R.drawable.term_gris);
            v.setImageViewResource(R.id.codi, Codi.imagen("dormido"));
            v.setTextViewText(R.id.racha, "—");
            v.setTextViewText(R.id.hoy, "");
            v.setTextViewText(R.id.frase, error != null ? error : "Abre CódigoCamp e inicia sesión.");
            if (r != null) { v.setImageViewResource(R.id.codi, Codi.imagen(r[0])); v.setTextViewText(R.id.frase, r[1]); }
            return v;
        }
        String animo = d.optString("animo", "feliz");
        boolean practicado = d.optBoolean("practicado_hoy");
        boolean urgente = !practicado && Widgets.finDelDia() - System.currentTimeMillis() <= Widgets.TRES_HORAS;
        int racha = d.optInt("racha", 0);
        v.setInt(R.id.raiz, "setBackgroundResource", practicado ? R.drawable.term_lima : urgente ? R.drawable.term_rojo
                : racha > 0 ? R.drawable.term_ambar : R.drawable.term_cian);
        v.setTextViewText(R.id.titulo, practicado ? "codi.sh · ✔ hoy listo" : urgente ? "codi.sh · ⚠ urgente" : "codi.sh");
        v.setImageViewResource(R.id.codi, Codi.imagen(animo));
        v.setTextViewText(R.id.fuego, racha > 0 ? "🔥" : "🧊");
        v.setFloat(R.id.fuego, "setTextSize", practicado ? 26f : 22f);
        v.setTextViewText(R.id.racha, racha + (racha == 1 ? " día" : " días"));
        v.setTextViewText(R.id.hoy, practicado ? "✔ hoy" : urgente ? "⚠ ¡ya!" : "⏳ hoy");
        v.setTextColor(R.id.hoy, practicado ? WidgetRacha.LIMA : urgente ? WidgetRacha.ROJO : WidgetRacha.AMBAR);
        v.setTextViewText(R.id.frase, Codi.frase(animo, practicado, racha));
        if (r != null) {
            v.setImageViewResource(R.id.codi, Codi.imagen(r[0]));
            v.setTextViewText(R.id.frase, r[1]);
        }
        return v;
    }

    @Override
    void despues(Context c, JSONObject d) {
        long fin = Widgets.finDelDia();
        Widgets.programar(c, WidgetCodi.class, fin - Widgets.TRES_HORAS + 1000, 41);
        Widgets.programar(c, WidgetCodi.class, fin + 5000, 42);
    }
}
