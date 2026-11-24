"""Onde mora cada coisa da pista de teste, pros roteiros que rodam DENTRO do editor."""
import json
import sys
from pathlib import Path

import unreal

PECAS_NO_DISCO = Path("D:/UNREAL/pista-de-teste-do-carro/pecas")
PASTA = "/Game/PistaDeTeste"
PASTA_DAS_PECAS = f"{PASTA}/Pecas"
PASTA_DAS_TEXTURAS = f"{PASTA}/Texturas"
PASTA_DOS_MATERIAIS = f"{PASTA}/Materiais"
MAPA = f"{PASTA}/Mapas/PistaDeTeste"
MALHAS = ("estrada", "zebra", "chao", "area-de-derrapar")

# O montador de material do jogo de cartas, usado de lá enquanto não vai pra pasta comum da ponte (seria a
# terceira cópia: Kaco, jogo de cartas e esta pista).
MONTADOR_DE_MATERIAL = "C:/src/PROJETOS/JOGO-DE-CARTAS/unreal/in-editor"
if MONTADOR_DE_MATERIAL not in sys.path:
    sys.path.append(MONTADOR_DE_MATERIAL)


def descricao_da_pista():
    """A largada, o meio da pista e os cones, gravados pelo pecas/faz_a_pista.py (em centímetros)."""
    return json.loads((PECAS_NO_DISCO / "pista.json").read_text(encoding="utf-8"))


def malha(nome):
    """A malha importada do pista.glb, achada pelo nome em qualquer subpasta de Pecas."""
    for caminho in unreal.EditorAssetLibrary.list_assets(PASTA_DAS_PECAS, recursive=True):
        if caminho.rsplit("/", 1)[-1].split(".")[0] == nome:
            peca = unreal.load_asset(caminho)
            if isinstance(peca, unreal.StaticMesh):
                return peca
    raise RuntimeError(f"malha não achada em {PASTA_DAS_PECAS}: {nome}")


def atores():
    return unreal.get_editor_subsystem(unreal.EditorActorSubsystem)


def mundo_do_editor():
    return unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world()
