"""Los widgets de Android solo pueden usar ciertas vistas (RemoteViews). Una vista no permitida (p. ej. <View>)
hace que el teléfono muestre «No se pudo agregar el widget». Esta prueba lo detecta antes de compilar el APK."""
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

RES = Path(__file__).resolve().parents[2] / "apps" / "android" / "app" / "src" / "main" / "res"
PERMITIDAS = {"FrameLayout", "LinearLayout", "RelativeLayout", "GridLayout", "AnalogClock", "Button", "Chronometer",
              "ImageButton", "ImageView", "ProgressBar", "TextView", "ViewFlipper", "ListView", "GridView", "StackView",
              "AdapterViewFlipper", "ViewStub"}


class WidgetsAndroidTest(unittest.TestCase):
    def test_solo_vistas_permitidas_en_widgets(self):
        diseños = list((RES / "layout").glob("widget_*.xml"))
        if not diseños:
            self.skipTest("sin app de Android")
        for f in diseños:
            for nodo in ET.parse(f).iter():
                self.assertIn(nodo.tag, PERMITIDAS, f"{f.name}: <{nodo.tag}> no se puede usar en un widget")

    def test_cada_widget_tiene_su_diseno(self):
        for f in (RES / "xml").glob("widget_*.xml"):
            raiz = ET.parse(f).getroot()
            for attr in ("initialLayout", "previewLayout"):
                v = raiz.get("{http://schemas.android.com/apk/res/android}" + attr)
                if v:
                    self.assertTrue((RES / "layout" / (v.split("/")[-1] + ".xml")).is_file(), f"{f.name}: falta {v}")
