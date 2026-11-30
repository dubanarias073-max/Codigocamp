package com.codigocamp.app;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONObject;

/**
 * Codi reacciona cuando lo tocas en el widget (como el búho de Duolingo): cambia de cara y te habla en un globo.
 * Si lo tocas muchas veces seguidas se pone bravo 😤. La reacción dura unos segundos y vuelve a la normalidad.
 */
final class Reaccion {
    static final String ACCION = "com.codigocamp.app.TOCAR_CODI";
    static final long DURA = 5500;
    private static final String TOQUES = "codi_toques", CUANDO = "codi_cuando", ANIMO = "codi_animo", FRASE = "codi_frase";

    private Reaccion() { }

    /** Lo que hace el toque sobre Codi: avisa al mismo widget (no abre la app). */
    static PendingIntent alTocar(Context c, Class<?> widget, int codigo) {
        Intent i = new Intent(c, widget).setAction(ACCION);
        return PendingIntent.getBroadcast(c, codigo, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Anota un toque y elige qué dice Codi según tu día. */
    static void registrar(Context c, JSONObject d) {
        SharedPreferences p = Datos.prefs(c);
        long ahora = System.currentTimeMillis();
        int toques = ahora - p.getLong(CUANDO, 0) < 120_000 ? p.getInt(TOQUES, 0) + 1 : 1;
        String[] r = elegir(d, toques);
        p.edit().putInt(TOQUES, toques).putLong(CUANDO, ahora).putString(ANIMO, r[0]).putString(FRASE, r[1]).apply();
    }

    /** La reacción que se está mostrando (o null si ya pasó): {ánimo, frase}. */
    static String[] actual(Context c) {
        SharedPreferences p = Datos.prefs(c);
        if (System.currentTimeMillis() - p.getLong(CUANDO, 0) > DURA) return null;
        return new String[] { p.getString(ANIMO, "saludo"), p.getString(FRASE, "¡Hola!") };
    }

    static String[] elegir(JSONObject d, int toques) {
        if (d == null) return new String[] { "dormido", "Zzz… abre la app e inicia sesión 😴" };
        boolean practicado = d.optBoolean("practicado_hoy");
        boolean urgente = d.optBoolean("urgente");
        int racha = d.optInt("racha", 0);
        String nombre = d.optString("nombre", "");
        String hola = nombre.isEmpty() ? "¡Hola!" : "¡Hola, " + nombre + "!";
        if (toques >= 6 && toques % 6 == 0) {
            return practicado ? new String[] { "celebra", "¡Jaja, me haces cosquillas! 😂" }
                              : new String[] { "alarma", "¡Deja de tocarme y ve a programar! 😤" };
        }
        String[][] lista;
        if (practicado) {
            lista = new String[][] {
                { "celebra", "¡Racha a salvo! Choca esos cinco ✋" },
                { "fuego", racha + (racha == 1 ? " día" : " días") + " seguidos… ¡qué nivel! 🔥" },
                { "feliz", "¡Eres una máquina de código! 🤖" },
                { "saludo", "Mañana te espero, ¿vale? 😄" },
            };
        } else if (urgente) {
            lista = new String[][] {
                { "alarma", "¡Se acaba el día! 😱" },
                { "alarma", racha > 0 ? "¡Tu racha de " + racha + " está en peligro!" : "¡Aún puedes empezar hoy!" },
                { "preocupado", "Una lección rápida y listo ⏰" },
            };
        } else if (racha > 0) {
            lista = new String[][] {
                { "saludo", hola + " ¿Una lección rápida? 👀" },
                { "preocupado", "Solo 2 minutos y tu racha sigue 🔥" },
                { "triste", "Te extraño en el código… 🥺" },
                { "pensando", "¿Y si hoy aprendes algo nuevo? 💡" },
                { "saludo", "Toc toc… ¿alguien programando? 🚪" },
            };
        } else {
            lista = new String[][] {
                { "saludo", hola + " ¡Empecemos una racha! 🚀" },
                { "pensando", "El primer día es el más importante 💪" },
                { "feliz", "Una lección y ya tienes 1 día 🔥" },
            };
        }
        return lista[(toques - 1) % lista.length];
    }
}
