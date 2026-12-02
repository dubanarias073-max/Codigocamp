package com.codigocamp.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Build;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Notificaciones de la app (como Duolingo), sin Google Firebase:
 * la app le pregunta al servidor «¿qué aviso me toca ahora?» (/api/notificaciones/app/) con la sesión de la app
 * y el servidor contesta los avisos y cuándo volver a preguntar. Así llegan a la hora del recordatorio y en las
 * 3, 2 y 1 hora antes de perder la racha, aunque la app esté cerrada. Se reprograma solo al encender el celular.
 */
public final class Notificador extends BroadcastReceiver {
    static final String ACCION = "com.codigocamp.app.REVISAR_AVISOS";
    private static final int CODIGO_ALARMA = 7301;
    private static final long MINIMO = 2 * 60 * 1000L, MAXIMO = 3 * 60 * 60 * 1000L;

    @Override
    public void onReceive(Context c, Intent intent) {
        final PendingResult pendiente = goAsync();
        final Context app = c.getApplicationContext();
        new Thread(() -> {
            try {
                revisar(app);
            } finally {
                pendiente.finish();
            }
        }, "cc-avisos").start();
    }

    /** Pregunta al servidor y muestra lo que toque. Siempre deja programada la próxima revisión. */
    static void revisar(Context c) {
        long proxima = 30 * 60 * 1000L;
        try {
            if (!Datos.configurado(c)) return;   // sin sesión en la app: nada que avisar
            JSONObject d = pedir(c);
            if (d == null) return;
            proxima = Math.max(MINIMO, Math.min(MAXIMO, d.optLong("proxima", 1800) * 1000L));
            JSONArray avisos = d.optJSONArray("avisos");
            if (avisos != null && permitido(c)) {
                for (int i = 0; i < avisos.length(); i++) mostrar(c, avisos.getJSONObject(i));
            }
        } catch (Exception e) {
            proxima = 20 * 60 * 1000L;   // sin internet o servidor apagado: se reintenta en un rato
        } finally {
            if (Datos.configurado(c)) programar(c, proxima);
        }
    }

    private static JSONObject pedir(Context c) throws Exception {
        String token = Datos.prefs(c).getString("token", null);
        if (token == null) return null;
        URL url = new URL(Datos.base(c) + "/api/notificaciones/app/?t=" + Uri.encode(token));
        HttpURLConnection con = (HttpURLConnection) url.openConnection();
        con.setConnectTimeout(10000);
        con.setReadTimeout(10000);
        con.setRequestProperty("Accept", "application/json");
        con.setRequestProperty("User-Agent", "CodigoCampApp/2.0 Android");
        try {
            int estado = con.getResponseCode();
            if (estado == 401) { Datos.olvidar(c); return null; }
            if (estado != 200) throw new Exception("HTTP " + estado);
            InputStream in = con.getInputStream();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            in.close();
            return new JSONObject(new String(out.toByteArray(), StandardCharsets.UTF_8));
        } finally {
            con.disconnect();
        }
    }

    /** Programa la próxima revisión (Android puede atrasarla unos minutos para ahorrar batería). */
    static void programar(Context c, long enMs) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Intent i = new Intent(c, Notificador.class).setAction(ACCION);
        PendingIntent pi = PendingIntent.getBroadcast(c, CODIGO_ALARMA, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        long cuando = System.currentTimeMillis() + Math.max(MINIMO, enMs);
        if (Build.VERSION.SDK_INT >= 23) am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cuando, pi);
        else am.set(AlarmManager.RTC_WAKEUP, cuando, pi);
    }

    /** Revisar ya (al abrir la app o al entrar), en segundo plano. */
    static void revisarPronto(Context c) {
        final Context app = c.getApplicationContext();
        new Thread(() -> revisar(app), "cc-avisos").start();
    }

    // ------------------------------------------------------------------------------------ mostrar ----
    static void crearCanales(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm == null) return;
        NotificationChannel racha = new NotificationChannel("racha", "Racha en peligro", NotificationManager.IMPORTANCE_HIGH);
        racha.setDescription("Las últimas horas antes de perder tu racha y el aviso del día.");
        racha.enableVibration(true);
        nm.createNotificationChannel(racha);
        NotificationChannel recordatorio = new NotificationChannel("recordatorio", "Recordatorio para practicar", NotificationManager.IMPORTANCE_DEFAULT);
        recordatorio.setDescription("Un aviso al día, a la hora que elijas en Configuración.");
        nm.createNotificationChannel(recordatorio);
        NotificationChannel general = new NotificationChannel("general", "Encargos, liga y medallas", NotificationManager.IMPORTANCE_DEFAULT);
        general.setDescription("Encargos del día, la liga que termina, repaso y la medalla del mes.");
        nm.createNotificationChannel(general);
    }

    /** ¿Android deja mostrar notificaciones? (en Android 13+ hay que pedir el permiso) */
    static boolean permitido(Context c) {
        if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return false;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        return nm == null || Build.VERSION.SDK_INT < 24 || nm.areNotificationsEnabled();
    }

    static void mostrar(Context c, JSONObject a) {
        crearCanales(c);
        String tipo = a.optString("tipo", "aviso");
        String canal = a.optString("canal", "general");
        String url = a.optString("url", "/pages/inicio.html");
        Intent abrir = new Intent(c, MainActivity.class);
        abrir.putExtra(MainActivity.EXTRA_URL, Datos.base(c) + (url.startsWith("/") ? url : "/pages/inicio.html"));
        abrir.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, tipo.hashCode(), abrir, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        String titulo = a.optString("titulo", "CódigoCamp"), cuerpo = a.optString("cuerpo", "");
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, canal) : new Notification.Builder(c);
        b.setSmallIcon(R.drawable.ic_notificacion)
                .setContentTitle(titulo)
                .setContentText(cuerpo)
                .setStyle(new Notification.BigTextStyle().bigText(cuerpo))
                .setContentIntent(pi)
                .setAutoCancel(true)
                .setColor(0xFFCAFF4E)
                .setCategory(Notification.CATEGORY_REMINDER);
        int codi = tipo.startsWith("racha-1") ? R.drawable.codi_alarma : tipo.startsWith("racha") ? R.drawable.codi_preocupado : R.drawable.codi_saludo;
        try { b.setLargeIcon(BitmapFactory.decodeResource(c.getResources(), codi)); } catch (Exception ignorada) { /* sin imagen */ }
        if (Build.VERSION.SDK_INT < 26 && "racha".equals(canal)) b.setPriority(Notification.PRIORITY_HIGH).setDefaults(Notification.DEFAULT_ALL);
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        // las de la racha se reemplazan entre sí (la de 2 horas tapa la de 3): una sola en la barra
        if (nm != null) nm.notify(tipo.startsWith("racha") ? 1001 : 2000 + Math.abs(tipo.hashCode() % 500), b.build());
    }

    /** Al encender el celular o actualizar la app: volver a programar. */
    public static final class AlArrancar extends BroadcastReceiver {
        @Override
        public void onReceive(Context c, Intent intent) {
            if (Datos.configurado(c)) programar(c, 60 * 1000L);
        }
    }
}
