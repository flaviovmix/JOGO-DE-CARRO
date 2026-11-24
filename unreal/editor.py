"""Mexe no editor do Unreal da pista de teste do carro sem tomar o mouse nem a tela de ninguém.

    python -I editor.py open                      abre o editor FORA DA TELA (sem janela), em inglês,
                                                  e espera ele atender
    python -I editor.py run <roteiro.py> [args]   roda um roteiro de unreal/in-editor DENTRO do editor
                                                  e mostra o que ele imprimiu
    python -I editor.py build                     monta a pista inteira: roda, na ordem, os roteiros de build_order
    python -I editor.py close                     salva o que mudou e fecha o editor

Antes do build, as peças precisam existir no disco: pecas/faz_a_pista.py e pecas/faz_as_texturas.py.

Aqui fica só o que é deste jogo. Quem abre, roda e fecha é a ponte comum (skill unreal-por-roteiro), a mesma
de todo jogo feito por roteiro.
"""
import sys
from pathlib import Path

COMMON_BRIDGE_FOLDER = "C:/src/.claude/skills/unreal-por-roteiro"
sys.path.insert(0, COMMON_BRIDGE_FOLDER)      # com "python -I" nem a pasta do próprio roteiro entra sozinha
from editor_bridge import EditorBridge, run_from_command_line  # noqa: E402

BRIDGE = EditorBridge(
    project=Path("D:/UNREAL/pista-de-teste-do-carro/PistaDeTeste/PistaDeTeste.uproject"),
    command_port=6806,
    scripts_folder=Path(__file__).resolve().parent / "in-editor",
    # Cada roteiro usa o que os de antes criaram, e todos podem rodar de novo.
    build_order=("importa-as-pecas.py", "faz-os-materiais.py", "monta-o-mapa.py"),
    scripts_that_do_not_save=frozenset({"foto.py", "piloto.py", "teclas.py"}),
)

run_from_command_line(BRIDGE, usage=__doc__, arguments=sys.argv[1:])
