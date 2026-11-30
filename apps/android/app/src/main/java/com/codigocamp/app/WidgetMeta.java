package com.codigocamp.app;

import android.content.Context;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

/** Meta de hoy: ventana de terminal con la XP de hoy (número grande y barra), tus encargos y el borde según tu avance. */
public class WidgetMeta extends WidgetBase {
    @Override
    RemoteViews vistas(Context c, JSONObject d, String error, boolean cerrada) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_meta);
        v.setOnClickPendingIntent(R.id.raiz, Widgets.abrirApp(c, d != null ? d.optString("url_cofres", "") : "", 3));
        v.setOnClickPendingIntent(R.id.practicar, Widgets.abrirApp(c, d != null ? d.optString("url_practicar", "") : "", 4));
        v.setOnClickPendingIntent(R.id.hablar, Widgets.abrirApp(c, d != null ? d.optString("url_codi", "") : "", 5));
        v.setOnClickPendingIntent(R.id.codi, Reaccion.alTocar(c, WidgetMeta.class, 12));
        String[] r = Reaccion.actual(c);
        if (cerrada || d == null) {
            v.setInt(R.id.raiz, "setBackgroundResource", R.drawable.term_gris);
            v.setTextViewText(R.id.xp, "—");
            v.setTextViewText(R.id.encargos, error != null ? error : "Abre CódigoCamp e inicia sesión.");
            v.setImageViewResource(R.id.codi, Codi.imagen("dormido"));
            return v;
        }
        int pct = d.optInt("progreso_hoy", 0);
        v.setTextViewText(R.id.xp, d.optInt("xp_hoy", 0) + " / " + d.optInt("meta_xp", 0) + " XP");
        v.setTextViewText(R.id.pct, pct + "%");
        v.setProgressBar(R.id.barra, 100, Math.min(100, pct), false);
        v.setImageViewResource(R.id.codi, Codi.imagen(pct >= 100 ? "celebra" : d.optString("animo", "feliz")));
        // Borde y medalla según cuánto llevas: cian empezando, ámbar a mitad, lima meta cumplida
        v.setInt(R.id.raiz, "setBackgroundResource", pct >= 100 ? R.drawable.term_lima : pct >= 50 ? R.drawable.term_ambar : R.drawable.term_cian);
        v.setTextViewText(R.id.medalla, pct >= 100 ? "🏆" : pct >= 50 ? "🔥" : "🎯");
        v.setFloat(R.id.medalla, "setTextSize", pct >= 100 ? 34f : 30f);
        v.setTextColor(R.id.pct, pct >= 100 ? WidgetRacha.LIMA : pct >= 50 ? WidgetRacha.AMBAR : WidgetRacha.CIAN);
        int faltan = Math.max(0, d.optInt("meta_xp", 0) - d.optInt("xp_hoy", 0));
        v.setTextViewText(R.id.titulo, pct >= 100 ? "~/meta-de-hoy · ✔ cumplida" : "~/meta-de-hoy · faltan " + faltan + " XP");
        StringBuilder sb = new StringBuilder();
        JSONArray enc = d.optJSONArray("encargos");
        if (enc != null) {
            for (int i = 0; i < enc.length() && i < 3; i++) {
                JSONObject e = enc.optJSONObject(i);
                if (e == null) continue;
                if (sb.length() > 0) sb.append('\n');
                sb.append(e.optBoolean("completado") ? "✔ " : "▸ ").append(e.optString("titulo"))
                  .append("  ").append(e.optInt("progreso")).append('/').append(e.optInt("meta"));
            }
        }
        v.setTextViewText(R.id.encargos, sb.length() > 0 ? sb.toString() : "Sin encargos hoy");
        v.setTextViewText(R.id.practicar, pct >= 100 ? "⭐ Sumar más XP" : "▶ Practicar");
        if (r != null) {
            v.setImageViewResource(R.id.codi, Codi.imagen(r[0]));
            v.setTextViewText(R.id.encargos, "💬 " + r[1]);
        }
        return v;
    }
}
