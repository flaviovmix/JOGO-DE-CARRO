"""Roda DENTRO do editor (python -I editor.py run importa-as-pecas.py): traz a pista e as texturas do disco.

As quatro malhas do pista.glb chegam inteiras (Nanite desligado) e viram chão firme pelas próprias faces.
As texturas só entram: mexer em ajuste de textura depois de importada deixou textura preta na pista do Kaco.
"""
import unreal

from pista_de_teste import MALHAS, PASTA_DAS_PECAS, PASTA_DAS_TEXTURAS, PECAS_NO_DISCO, malha

TEXTURAS = ("asfalto", "grama", "mancha-grande")


def importa(arquivo, pasta, nome=None):
    tarefa = unreal.AssetImportTask()
    ajustes = {"filename": str(PECAS_NO_DISCO / arquivo), "destination_path": pasta, "automated": True,
               "save": True, "replace_existing": True}
    if nome:
        ajustes["destination_name"] = nome
    for chave, valor in ajustes.items():
        tarefa.set_editor_property(chave, valor)
    unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([tarefa])
    return [str(caminho) for caminho in tarefa.get_editor_property("imported_object_paths")]


def desliga_o_nanite(peca):
    """O Unreal 5.8 importa com o Nanite ligado e a batida usa uma cópia simplificada da malha."""
    ajuste = peca.get_editor_property("nanite_settings")
    ajuste.set_editor_property("enabled", False)
    unreal.get_editor_subsystem(unreal.StaticMeshEditorSubsystem).set_nanite_settings(peca, ajuste, True)


def vira_chao_firme(peca):
    peca.get_editor_property("body_setup").set_editor_property(
        "collision_trace_flag", unreal.CollisionTraceFlag.CTF_USE_COMPLEX_AS_SIMPLE)


def main():
    print(f"pista.glb: {len(importa('pista.glb', PASTA_DAS_PECAS))} peças")
    for nome in MALHAS:
        peca = malha(nome)
        desliga_o_nanite(peca)
        vira_chao_firme(peca)
        unreal.EditorAssetLibrary.save_loaded_asset(peca, only_if_is_dirty=False)
        caixa = peca.get_bounding_box()
        print(f"{nome}: {peca.get_num_triangles(0)} triângulos, de {caixa.min} a {caixa.max}")
    for nome in TEXTURAS:
        importa(f"{nome}.png", PASTA_DAS_TEXTURAS, nome)
        textura = unreal.load_asset(f"{PASTA_DAS_TEXTURAS}/{nome}")
        print(f"{nome}: {textura.blueprint_get_size_x()} x {textura.blueprint_get_size_y()}")


main()
