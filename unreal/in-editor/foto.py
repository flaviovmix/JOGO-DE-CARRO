"""Roda DENTRO do editor: liga a pista como jogo, sem janela, e tira foto pelo carro ou por uma câmera parada.

    python -I editor.py run foto.py start                    liga o jogo (o carro nasce na largada; esperar uns segundos)
    python -I editor.py run foto.py take <câmera> <nome>     foto em D:/UNREAL/pista-de-teste-do-carro/saida/<nome>.png
    python -I editor.py run foto.py stop                     desliga o jogo

A câmera "carro" é a de trás do carro, a do jogo. As paradas são as do monta-o-mapa.py: de-cima, largada,
grampo, lombada e area. Uma foto por chamada: a foto só sai no fim do quadro, com a câmera no lugar até lá.
Com o editor escondido a foto só sai com o jogo ligado (Operação Contenção, 13/11/2026).
"""
import re
import sys

import unreal

PASTA_DAS_FOTOS = "D:/UNREAL/pista-de-teste-do-carro/saida"
NOME_SEGURO = re.compile(r"^[a-z0-9-]{1,60}$")
TAMANHO = "1920x1080"
QUADROS_POR_SEGUNDO = 60
# Desenha no tamanho cheio e com as pinturas inteiras (o jogo de cartas saía borrado sem isso, 22/11/2026).
DETALHE_CHEIO = ["r.ScreenPercentage 100", "r.Streaming.FullyLoadUsedTextures 1", "r.Streaming.PoolSize 3000"]


def mundo_do_jogo():
    return unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_game_world()


def liga():
    if mundo_do_jogo():
        print("o jogo já estava ligado")
        return
    unreal.get_editor_subsystem(unreal.LevelEditorSubsystem).editor_request_begin_play()
    mundo = unreal.get_editor_subsystem(unreal.UnrealEditorSubsystem).get_editor_world()
    unreal.SystemLibrary.execute_console_command(mundo, f"t.MaxFPS {QUADROS_POR_SEGUNDO}")
    for ajuste in DETALHE_CHEIO:
        unreal.SystemLibrary.execute_console_command(mundo, ajuste)
    print("jogo ligado")


def desliga():
    unreal.get_editor_subsystem(unreal.LevelEditorSubsystem).editor_request_end_play()
    print("jogo desligado")


def camera_chamada(mundo, nome):
    etiqueta = f"camera-{nome}"
    for camera in unreal.GameplayStatics.get_all_actors_of_class(mundo, unreal.CameraActor):
        if etiqueta in [str(cada) for cada in camera.tags]:
            return camera
    raise RuntimeError(f"câmera não achada no mapa: {nome}")


def olha_por(nome):
    mundo = mundo_do_jogo()
    if not mundo:
        raise RuntimeError("o jogo não está ligado: foto.py start")
    jogador = unreal.GameplayStatics.get_player_controller(mundo, 0)
    alvo = jogador.get_controlled_pawn() if nome == "carro" else camera_chamada(mundo, nome)
    jogador.set_view_target_with_blend(alvo, 0.0)
    return mundo


def tira(nome_da_camera, nome_da_foto):
    for nome in (nome_da_camera, nome_da_foto):
        if not NOME_SEGURO.match(nome):
            raise ValueError("nome só com letras minúsculas, números e hífen")
    mundo = olha_por(nome_da_camera)
    unreal.SystemLibrary.execute_console_command(mundo, f"HighResShot {TAMANHO} filename={PASTA_DAS_FOTOS}/{nome_da_foto}")
    print(f"foto pedida: {PASTA_DAS_FOTOS}/{nome_da_foto}.png")


def main():
    comando = sys.argv[1] if len(sys.argv) > 1 else ""
    if comando == "start":
        liga()
    elif comando == "stop":
        desliga()
    elif comando == "take" and len(sys.argv) == 4:
        tira(sys.argv[2], sys.argv[3])
    else:
        raise SystemExit(__doc__)


main()
