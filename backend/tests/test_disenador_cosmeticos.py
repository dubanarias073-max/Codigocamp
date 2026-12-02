

def test_fondo_guarda_como_se_ve_en_el_celular_y_cursor_de_hasta_96px():
    """Antes, al guardar se perdía «Recortar» del celular (siempre quedaba «Imagen completa») y el cursor se limitaba a 64 px."""
    from servicios.catalogo_admin import limpiar_diseno
    img = "/api/admin-img/" + "a" * 32 + ".png"
    assert limpiar_diseno("fondo", {"estilo": "imagen", "imagen": img, "movil": "recortar"})["movil"] == "recortar"
    assert limpiar_diseno("fondo", {"estilo": "imagen", "imagen": img, "movil": "otra cosa"})["movil"] == "recortar"
    assert limpiar_diseno("fondo", {"estilo": "imagen", "imagen": img, "movil": "ver_completa"})["movil"] == "ver_completa"
    assert limpiar_diseno("cursor", {"tam": 96, "partes": {}})["tam"] == 96
    assert limpiar_diseno("cursor", {"tam": 500, "partes": {}})["tam"] == 96
