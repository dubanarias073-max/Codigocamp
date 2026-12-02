"""Retos de Linux. Los conceptos están en conceptos/linux.py."""
from .conceptos.linux import ETAPAS_CONCEPTOS
from .generador import construir_etapas

ETAPAS = construir_etapas(ETAPAS_CONCEPTOS, repaso=False)
