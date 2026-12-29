"""Grava o meio da pista do jogo original (pecas/tracado.py) num JSON, pro confere-tracado.mjs comparar.

    python -I -X utf8 qa/exporta-tracado-original.py <saida.json>
"""
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "pecas"))
from tracado import monta_a_pista  # noqa: E402

pista = monta_a_pista()
Path(sys.argv[1]).write_text(json.dumps({"meio": pista.meio.tolist(), "volta": pista.volta}), encoding="utf-8")
print(f"{len(pista.meio)} pontos, volta de {pista.volta:.1f} m")
