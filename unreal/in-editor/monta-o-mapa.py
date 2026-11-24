"""Roda DENTRO do editor (python -I editor.py run monta-o-mapa.py): monta o mapa da pista de teste.

Parte do mapa básico do Unreal (céu, sol, neblina) sem o piso dele, põe as quatro malhas da pista, os cones
na área de derrapar (soltos: o carro derruba), a largada e o modo de jogo do molde, que nasce com o carro
esportivo. Pode rodar de novo: o que ele pôs antes sai e entra de novo.
"""
import unreal

from pista_de_teste import MALHAS, MAPA, atores, descricao_da_pista, malha, mundo_do_editor

MOLDE_DO_MAPA = "/Engine/Maps/Templates/Template_Default"
MODO_DE_JOGO_DO_MOLDE = "/Game/VehicleTemplate/Blueprints/BP_VehicleAdvGameMode"
CONE = "/Game/VehicleTemplate/Meshes/SM_Cone"
ROTULO_DA_PISTA = "Pista_"
ROTULO_DOS_CONES = "Cone_"
ROTULO_DAS_CAMERAS = "Camera_"
CONE_NASCE_ACIMA = 3.0                                # cm: solto em cima do asfalto, sem nascer enterrado
# As câmeras de foto (foto.py): de onde olham e pra onde, em metros.
CAMERAS = {"de-cima": ((350, 150, 650), (350, 150, 0)),
           "largada": ((-30, -25, 4), (120, 0, 0)),
           "grampo": ((745, 235, 16), (700, 170, 3)),
           "lombada": ((360, 150, 20), (440, 113, 10)),
           "area": ((120, -150, 25), (300, -67, 0))}
SOL = unreal.Rotator(roll=0, pitch=-38, yaw=-55)      # tarde, com o sol de lado na reta da largada
NEBLINA = 0.006                                       # bem fina: os morros de longe ficam azulados, não somem


def abre_o_mapa():
    niveis = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
    if unreal.EditorAssetLibrary.does_asset_exist(MAPA):
        niveis.load_level(MAPA)
    else:
        niveis.new_level_from_template(MAPA, MOLDE_DO_MAPA)


def tira_do_mapa(comeco_do_rotulo):
    for ator in atores().get_all_level_actors():
        if ator.get_actor_label().startswith(comeco_do_rotulo):
            atores().destroy_actor(ator)


def o_primeiro(classe):
    return next((ator for ator in atores().get_all_level_actors() if isinstance(ator, classe)), None)


def poe_a_pista():
    tira_do_mapa(ROTULO_DA_PISTA)
    for nome in MALHAS:
        ator = atores().spawn_actor_from_object(malha(nome), unreal.Vector(0, 0, 0))
        ator.set_actor_label(f"{ROTULO_DA_PISTA}{nome}")
        ator.get_component_by_class(unreal.StaticMeshComponent).set_collision_profile_name("BlockAll")
    print(f"pista no mapa: {', '.join(MALHAS)}")


def poe_os_cones(lugares):
    tira_do_mapa(ROTULO_DOS_CONES)
    cone = unreal.load_asset(CONE)
    for numero, (x, y, z) in enumerate(lugares):
        ator = atores().spawn_actor_from_object(cone, unreal.Vector(x, y, z + CONE_NASCE_ACIMA))
        ator.set_actor_label(f"{ROTULO_DOS_CONES}{numero:02d}")
        corpo = ator.get_component_by_class(unreal.StaticMeshComponent)
        corpo.set_mobility(unreal.ComponentMobility.MOVABLE)
        corpo.set_simulate_physics(True)
    print(f"{len(lugares)} cones na área de derrapar")


def poe_as_cameras():
    """Câmeras paradas pra foto, achadas pela etiqueta camera-<nome>; no jogo ninguém olha por elas sozinho."""
    tira_do_mapa(ROTULO_DAS_CAMERAS)
    for nome, (de, pra) in CAMERAS.items():
        lugar = unreal.Vector(*(metro * 100 for metro in de))
        alvo = unreal.Vector(*(metro * 100 for metro in pra))
        camera = atores().spawn_actor_from_class(unreal.CameraActor, lugar)
        camera.set_actor_rotation(unreal.MathLibrary.find_look_at_rotation(lugar, alvo), True)
        camera.set_actor_label(f"{ROTULO_DAS_CAMERAS}{nome}")
        camera.set_editor_property("tags", [f"camera-{nome}"])
    print(f"câmeras de foto: {', '.join(CAMERAS)}")


def poe_a_largada(pista):
    x, y, z = pista["largada"]
    partida = o_primeiro(unreal.PlayerStart) or atores().spawn_actor_from_class(unreal.PlayerStart, unreal.Vector(0, 0, 0))
    partida.set_actor_location(unreal.Vector(x, y, z), False, True)
    partida.set_actor_rotation(unreal.Rotator(roll=0, pitch=0, yaw=pista["rumoDaLargada"]), True)
    modo = unreal.EditorAssetLibrary.load_blueprint_class(MODO_DE_JOGO_DO_MOLDE)
    mundo_do_editor().get_world_settings().set_editor_property("default_game_mode", modo)
    carro = unreal.get_default_object(modo).get_editor_property("default_pawn_class")
    print(f"largada em ({x}, {y}, {z}), rumo {pista['rumoDaLargada']}; nasce com {carro.get_name() if carro else 'nada'}")


def acerta_o_ceu():
    tira_do_mapa("Floor")
    sol = o_primeiro(unreal.DirectionalLight)
    if sol:
        sol.set_actor_rotation(SOL, True)
    neblina = o_primeiro(unreal.ExponentialHeightFog)
    if neblina:
        neblina.get_component_by_class(unreal.ExponentialHeightFogComponent).set_editor_property("fog_density", NEBLINA)
    print("o que tem no mapa: " + ", ".join(sorted({type(ator).__name__ for ator in atores().get_all_level_actors()})))


def grava_o_mapa():
    unreal.EditorLoadingAndSavingUtils.save_dirty_packages(True, True)
    faltou = unreal.EditorLoadingAndSavingUtils.get_dirty_map_packages()
    print("mapa gravado" if not faltou else f"ficou sem gravar: {faltou}")


def main():
    pista = descricao_da_pista()
    abre_o_mapa()
    acerta_o_ceu()
    poe_a_pista()
    poe_os_cones(pista["cones"])
    poe_as_cameras()
    poe_a_largada(pista)
    grava_o_mapa()


main()
