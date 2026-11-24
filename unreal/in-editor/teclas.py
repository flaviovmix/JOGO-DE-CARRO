"""Roda DENTRO do editor (python -I editor.py run teclas.py): lista as teclas que o carro do molde entende,
lidas do mapa de teclas dele (as do volante e do toque na tela ficam de fora)."""
import unreal

MAPA_DE_TECLAS = "/Game/VehicleTemplate/Input/IMC_Vehicle_Default"

teclas_de_cada_acao = {}
for ligacao in unreal.load_asset(MAPA_DE_TECLAS).get_editor_property("default_key_mappings").get_editor_property("mappings"):
    acao = ligacao.get_editor_property("action").get_name()
    tecla = ligacao.get_editor_property("key").export_text()
    teclas_de_cada_acao.setdefault(acao, []).append(tecla)
for acao, teclas in sorted(teclas_de_cada_acao.items()):
    print(f"{acao}: {', '.join(teclas)}")
