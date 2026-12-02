package com.codigocamp.app;

import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Racha de CódigoCamp como una ventana de terminal (diseño propio):
 *  · el borde cambia de color según tu día: cian (empieza), ámbar (te falta practicar), rojo (últimas 3 horas), lima (a salvo);
 *  · «$ racha --hoy» con el número grande en verde terminal;
 *  · un 🔥 grande junto al número y un 🔥 por cada día practicado (⏳ hoy pendiente, · sin practicar);
 *  · barra de XP de hoy y una línea de estado como la salida de un comando;
 *  · toca a Codi y escribe en la terminal («codi> …»). Toca el resto y abre la lección.
 */
public class WidgetRacha extends WidgetBase {
    private static final int[] COL = { R.id.c0, R.id.c1, R.id.c2, R.id.c3, R.id.c4, R.id.c5, R.id.c6 };
    private static final int[] LETRAS = { R.id.l0, R.id.l1, R.id.l2, R.id.l3, R.id.l4, R.id.l5, R.id.l6 };
    private static final int[] CUADROS = { R.id.i0, R.id.i1, R.id.i2, R.id.i3, R.id.i4, R.id.i5, R.id.i6 };
    static final int CIAN = 0xFF22D3EE, AMBAR = 0xFFFFB020, ROJO = 0xFFFF4D6D, LIMA = 0xFFB6F23C, TEXTO = 0xFFE5EAFF, GRIS = 0xFF8B95B8;

    @Override
    RemoteViews vistas(Context c, JSONObject d, String error, boolean cerrada) {
        return vistas(c, d, error, cerrada, 300, 200);
    }

    @Override
    RemoteViews vistas(Context c, JSONObject d, String error, boolean cerrada, int ancho, int alto) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_racha);
        v.setOnClickPendingIntent(R.id.raiz, Widgets.abrirApp(c, d != null ? d.optString("url_practicar", "") : "", 0));
        v.setOnClickPendingIntent(R.id.codi, Reaccion.alTocar(c, WidgetRacha.class, 10));
        boolean angosto = ancho < 260, bajo = alto < 165;
        v.setViewVisibility(R.id.barra, bajo ? View.GONE : View.VISIBLE);

        if (cerrada || d == null) {
            v.setInt(R.id.raiz, "setBackgroundResource", R.drawable.term_gris);
            v.setTextViewText(R.id.prompt, "$ codigocamp login");
            v.setTextViewText(R.id.racha, "—");
            v.setTextColor(R.id.racha, GRIS);
            v.setTextViewText(R.id.unidad, "");
            v.setTextViewText(R.id.fuego, "🔥");
            v.setTextViewText(R.id.mensaje, "✗ " + (error != null ? error : "Abre la app e inicia sesión."));
            v.setTextColor(R.id.mensaje, AMBAR);
            v.setViewVisibility(R.id.vidas, View.GONE);
            v.setViewVisibility(R.id.semana, View.GONE);
            v.setViewVisibility(R.id.barra, View.GONE);
            v.setImageViewResource(R.id.codi, Codi.imagen("dormido"));
            linea(v, Reaccion.actual(c));
            return v;
        }

        int racha = d.optInt("racha", 0);
        boolean practicado = d.optBoolean("practicado_hoy");
        boolean urgente = d.optBoolean("urgente");
        String nombre = d.optString("nombre", "").toLowerCase().replaceAll("[^a-z0-9ñáéíóú]", "");
        int borde, color;
        String animo, estado;
        if (practicado) {
            borde = R.drawable.term_lima; color = LIMA; animo = racha >= 7 ? "fuego" : "celebra";
            estado = racha > 0 && racha % 10 == 0 ? "✔ " + racha + " días: racha legendaria 🏆" : "✔ commit de hoy listo · racha a salvo";
        } else if (urgente) {
            borde = R.drawable.term_rojo; color = ROJO; animo = "alarma";
            int s = d.optInt("segundos_restantes", 0);
            estado = "⚠ quedan " + (s >= 3600 ? s / 3600 + "h " : "") + (s % 3600) / 60 + "m · ¡haz tu commit!";
        } else if (racha > 0) {
            borde = R.drawable.term_ambar; color = AMBAR; animo = "preocupado";
            estado = "▸ pendiente: una lección mantiene tu racha";
        } else {
            borde = R.drawable.term_cian; color = CIAN; animo = "saludo";
            estado = "▸ git init racha  · empieza hoy";
        }
        if (error != null) { estado = "⟳ sin conexión · " + d.optString("actualizado", ""); color = GRIS; }
        v.setInt(R.id.raiz, "setBackgroundResource", borde);
        v.setTextViewText(R.id.titulo, nombre.isEmpty() ? "~/codigocamp/racha" : "~/" + nombre + "/racha");
        v.setTextViewText(R.id.prompt, "$ racha --hoy");
        v.setTextViewText(R.id.racha, String.valueOf(racha));
        v.setTextColor(R.id.racha, practicado ? LIMA : racha > 0 ? TEXTO : CIAN);
        v.setTextViewText(R.id.unidad, racha == 1 ? "día" : "días");
        // el 🔥 grande: encendido si la racha sigue viva; hielo si no hay racha
        v.setTextViewText(R.id.fuego, racha > 0 ? "🔥" : "🧊");
        v.setFloat(R.id.fuego, "setTextSize", practicado ? 38f : 30f);
        v.setTextViewText(R.id.mensaje, estado);
        v.setTextColor(R.id.mensaje, color);
        v.setImageViewResource(R.id.codi, Codi.imagen(animo));
        v.setViewVisibility(R.id.vidas, angosto ? View.GONE : View.VISIBLE);
        v.setTextViewText(R.id.vidas, "❤ " + d.optInt("vidas", 0) + "  💎 " + d.optInt("diamantes", 0));
        v.setProgressBar(R.id.barra, 100, Math.max(0, Math.min(100, d.optInt("progreso_hoy", 0))), false);

        // La semana en orden, de lunes a domingo (L M M J V S D), como el calendario
        JSONArray dias = d.optJSONArray("semana");
        if (dias == null) dias = d.optJSONArray("ultimos");
        int n = dias != null ? dias.length() : 0;
        v.setViewVisibility(R.id.semana, n > 0 ? View.VISIBLE : View.GONE);
        int seguidos = 0;
        for (int i = 0; i < 7; i++) {
            JSONObject dia = dias != null && i < n ? dias.optJSONObject(i) : null;
            if (dia == null) { v.setViewVisibility(COL[i], View.GONE); continue; }
            v.setViewVisibility(COL[i], View.VISIBLE);
            String e = dia.optString("estado");
            boolean hoy = dia.optBoolean("hoy");
            boolean hecho = "hecho".equals(e);
            boolean salvado = "salvado".equals(e);   // 🧊 un salvarrachas protegió ese día
            seguidos = hecho ? seguidos + 1 : 0;
            // Sin cuadros: cada día practicado es un 🔥; salvado 🧊; hoy pendiente ⏳; días sin practicar un punto gris
            boolean futuro = "futuro".equals(e);
            v.setTextViewText(CUADROS[i], hecho ? "🔥" : salvado ? "🧊" : hoy ? "⏳" : futuro ? "○" : "·");
            v.setTextColor(CUADROS[i], hecho || salvado ? 0xFFFFFFFF : hoy ? AMBAR : 0xFF4B5578);
            float t = angosto ? 0.82f : 1f;
            v.setFloat(CUADROS[i], "setTextSize", t * (hecho ? (seguidos >= 3 ? 24f : 21f) : salvado ? 20f : hoy ? 18f : 22f));
            v.setTextViewText(LETRAS[i], dia.optString("letra"));
            v.setTextColor(LETRAS[i], hoy ? TEXTO : 0xFF6B7499);
            v.setViewVisibility(LETRAS[i], bajo ? View.GONE : View.VISIBLE);
        }
        linea(v, Reaccion.actual(c));
        return v;
    }

    /** Codi «escribe» en la terminal cuando lo tocas (y cambia de cara). */
    static void linea(RemoteViews v, String[] r) {
        if (r == null) {
            v.setViewVisibility(R.id.globo, View.GONE);
            v.setViewVisibility(R.id.mensaje, View.VISIBLE);
            return;
        }
        v.setImageViewResource(R.id.codi, Codi.imagen(r[0]));
        v.setTextViewText(R.id.globo, "codi> " + r[1]);
        v.setViewVisibility(R.id.globo, View.VISIBLE);
        v.setViewVisibility(R.id.mensaje, View.GONE);
    }

    @Override
    void despues(Context c, JSONObject d) {
        long fin = Widgets.finDelDia();
        Widgets.programar(c, WidgetRacha.class, fin - Widgets.TRES_HORAS + 1000, 21);   // pasa a rojo
        Widgets.programar(c, WidgetRacha.class, fin + 5000, 22);                        // día nuevo
    }
}
