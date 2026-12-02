package com.codigocamp.app;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.widget.RemoteViews;

import org.json.JSONObject;

/**
 * Base de los widgets: descarga los datos en otro hilo (sin internet usa los últimos) y dibuja.
 * También atiende el toque sobre Codi (reacciona sin abrir la app) y los botones propios de cada widget.
 */
abstract class WidgetBase extends AppWidgetProvider {
    @Override
    public void onUpdate(Context context, AppWidgetManager manager, int[] ids) {
        final PendingResult pendiente = goAsync();
        final Context app = context.getApplicationContext();
        new Thread(() -> {
            JSONObject d = null;
            String error = null;
            boolean cerrada = false;
            try {
                d = Datos.descargar(app);
            } catch (Datos.SesionCerrada e) {
                cerrada = true;
                error = e.getMessage();
            } catch (Exception e) {
                error = e.getMessage();
                d = Datos.ultimo(app);
            }
            try {
                for (int id : ids) manager.updateAppWidget(id, vistas(app, d, error, cerrada, ancho(manager, id), alto(manager, id)));
                despues(app, d);
            } finally {
                pendiente.finish();
            }
        }).start();
    }

    /** Al cambiar el tamaño del widget se redibuja con el diseño que cabe. */
    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager manager, int id, Bundle opciones) {
        Context app = context.getApplicationContext();
        JSONObject d = Datos.ultimo(app);
        manager.updateAppWidget(id, vistas(app, d, null, d == null && Datos.sesionCerrada(app), ancho(manager, id), alto(manager, id)));
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        String accion = intent.getAction();
        if (Reaccion.ACCION.equals(accion)) {
            final PendingResult pendiente = goAsync();
            final Context app = context.getApplicationContext();
            new Thread(() -> {
                try {
                    JSONObject d = Datos.ultimo(app);
                    Reaccion.registrar(app, d);
                    redibujar(app, d);                 // Codi reacciona al instante
                    Thread.sleep(Reaccion.DURA + 300);
                    redibujar(app, Datos.ultimo(app)); // y vuelve a la normalidad
                } catch (InterruptedException ignorada) {
                    Thread.currentThread().interrupt();
                } finally {
                    pendiente.finish();
                }
            }).start();
            return;
        }
        if (accion != null && accion.startsWith("com.codigocamp.app.") && manejar(context.getApplicationContext(), intent)) return;
        super.onReceive(context, intent);
    }

    /** Dibuja todos los widgets de esta clase con datos ya guardados (sin ir a internet). */
    void redibujar(Context app, JSONObject d) {
        AppWidgetManager m = AppWidgetManager.getInstance(app);
        for (int id : m.getAppWidgetIds(new ComponentName(app, getClass()))) {
            m.updateAppWidget(id, vistas(app, d, null, d == null && Datos.sesionCerrada(app), ancho(m, id), alto(m, id)));
        }
    }

    static int ancho(AppWidgetManager m, int id) {
        Bundle o = m.getAppWidgetOptions(id);
        int w = o != null ? o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0) : 0;
        return w > 0 ? w : 300;
    }

    static int alto(AppWidgetManager m, int id) {
        Bundle o = m.getAppWidgetOptions(id);
        int h = o != null ? o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0) : 0;
        return h > 0 ? h : 200;
    }

    /** Botones propios de un widget. Devuelve true si lo atendió. */
    boolean manejar(Context app, Intent intent) {
        return false;
    }

    RemoteViews vistas(Context c, JSONObject d, String error, boolean cerrada, int ancho, int alto) {
        Codi.desde(d);   // 🤖 su compañero de estudio
        return vistas(c, d, error, cerrada, ancho);
    }

    RemoteViews vistas(Context c, JSONObject d, String error, boolean cerrada, int ancho) {
        return vistas(c, d, error, cerrada);
    }

    abstract RemoteViews vistas(Context c, JSONObject d, String error, boolean cerrada);

    void despues(Context c, JSONObject d) { }
}
