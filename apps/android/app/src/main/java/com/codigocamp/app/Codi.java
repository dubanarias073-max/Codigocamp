package com.codigocamp.app;

/** Codi, la mascota de CódigoCamp: la imagen que va en los widgets según su ánimo. */
final class Codi {
    private Codi() { }

    /** 🤖 El compañero de estudio que eligió la persona (llega con los datos del widget). «codi» = Codi con sus ánimos. */
    static String companero = "codi";

    static void desde(org.json.JSONObject d) {
        if (d != null) companero = d.optString("companero", "codi");
    }

    /** La imagen del compañero según el ánimo: normal, triste, dormido o en alarma. */
    private static int mascota(String id, String animo) {
        int v = "triste".equals(animo) || "preocupado".equals(animo) ? 1 : "dormido".equals(animo) ? 2 : "alarma".equals(animo) ? 3 : 0;
        switch (id) {
            case "bit": return v == 1 ? R.drawable.pet_bit_triste : v == 2 ? R.drawable.pet_bit_dormido : v == 3 ? R.drawable.pet_bit_alarma : R.drawable.pet_bit;
            case "byte": return v == 1 ? R.drawable.pet_byte_triste : v == 2 ? R.drawable.pet_byte_dormido : v == 3 ? R.drawable.pet_byte_alarma : R.drawable.pet_byte;
            case "pixel": return v == 1 ? R.drawable.pet_pixel_triste : v == 2 ? R.drawable.pet_pixel_dormido : v == 3 ? R.drawable.pet_pixel_alarma : R.drawable.pet_pixel;
            case "chip": return v == 1 ? R.drawable.pet_chip_triste : v == 2 ? R.drawable.pet_chip_dormido : v == 3 ? R.drawable.pet_chip_alarma : R.drawable.pet_chip;
            case "debug": return v == 1 ? R.drawable.pet_debug_triste : v == 2 ? R.drawable.pet_debug_dormido : v == 3 ? R.drawable.pet_debug_alarma : R.drawable.pet_debug;
            case "nube": return v == 1 ? R.drawable.pet_nube_triste : v == 2 ? R.drawable.pet_nube_dormido : v == 3 ? R.drawable.pet_nube_alarma : R.drawable.pet_nube;
            case "compi": return v == 1 ? R.drawable.pet_compi_triste : v == 2 ? R.drawable.pet_compi_dormido : v == 3 ? R.drawable.pet_compi_alarma : R.drawable.pet_compi;
            case "ram": return v == 1 ? R.drawable.pet_ram_triste : v == 2 ? R.drawable.pet_ram_dormido : v == 3 ? R.drawable.pet_ram_alarma : R.drawable.pet_ram;
            case "cache": return v == 1 ? R.drawable.pet_cache_triste : v == 2 ? R.drawable.pet_cache_dormido : v == 3 ? R.drawable.pet_cache_alarma : R.drawable.pet_cache;
            case "llaves": return v == 1 ? R.drawable.pet_llaves_triste : v == 2 ? R.drawable.pet_llaves_dormido : v == 3 ? R.drawable.pet_llaves_alarma : R.drawable.pet_llaves;
            case "monitor": return v == 1 ? R.drawable.pet_monitor_triste : v == 2 ? R.drawable.pet_monitor_dormido : v == 3 ? R.drawable.pet_monitor_alarma : R.drawable.pet_monitor;
            case "terminal": return v == 1 ? R.drawable.pet_terminal_triste : v == 2 ? R.drawable.pet_terminal_dormido : v == 3 ? R.drawable.pet_terminal_alarma : R.drawable.pet_terminal;
            case "mouse": return v == 1 ? R.drawable.pet_mouse_triste : v == 2 ? R.drawable.pet_mouse_dormido : v == 3 ? R.drawable.pet_mouse_alarma : R.drawable.pet_mouse;
            case "glitch": return v == 1 ? R.drawable.pet_glitch_triste : v == 2 ? R.drawable.pet_glitch_dormido : v == 3 ? R.drawable.pet_glitch_alarma : R.drawable.pet_glitch;
            default: return 0;
        }
    }

    static int imagen(String animo) {
        if (companero != null && !"codi".equals(companero) && !"dorado".equals(companero)) {
            int m = mascota(companero, animo);
            if (m != 0) return m;
        }
        if (animo == null) return R.drawable.codi_feliz;
        switch (animo) {
            case "fuego": return R.drawable.codi_fuego;
            case "preocupado": return R.drawable.codi_preocupado;
            case "alarma": return R.drawable.codi_alarma;
            case "dormido": return R.drawable.codi_dormido;
            case "saludo": return R.drawable.codi_saludo;
            case "pensando": return R.drawable.codi_pensando;
            case "triste": return R.drawable.codi_triste;
            case "celebra": return R.drawable.codi_celebra;
            default: return R.drawable.codi_feliz;
        }
    }

    static String frase(String animo, boolean practicado, int racha) {
        if ("fuego".equals(animo)) return "¡Estás en llamas! Sigue así";
        if ("feliz".equals(animo)) return "¡Hoy cumpliste! Nos vemos mañana";
        if ("alarma".equals(animo)) return "¡Tu racha está en peligro!";
        if ("preocupado".equals(animo)) return "¿Practicamos un ratito hoy?";
        if ("dormido".equals(animo)) return racha > 0 ? "Zzz… despiértame con una lección" : "¿Hoy empezamos una racha?";
        return practicado ? "¡Bien hecho!" : "¿Listo para programar?";
    }
}
