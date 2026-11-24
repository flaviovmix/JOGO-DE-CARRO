"""Cria o projeto do Unreal da pista de teste do carro a partir do molde Vehicle (o do carro esportivo de exemplo),
só Blueprint. É o que a tela "Novo projeto" do Unreal faz com a variante "All", feito à mão pra não precisar de
janela nem de mouse.

    python -I create-project.py

Junto do carro vêm as duas variantes do molde, que viram mapas extras pra dirigir: a pista cronometrada
(/Game/Variant_Timetrial) e o mundo aberto de terra (/Game/Variant_Offroad).

Não apaga nem escreve por cima de nada: se a pasta do projeto já existe, para.
"""
import shutil
import sys
from pathlib import Path

ENGINE = Path("D:/Epic Games/UE_5.8")
TEMPLATE = ENGINE / "Templates/TP_VehicleAdvBP"
TEMPLATE_RESOURCES = ENGINE / "Templates/TemplateResources"
PROJECT_NAME = "PistaDeTeste"
PROJECT_DIR = Path("D:/UNREAL/pista-de-teste-do-carro") / PROJECT_NAME

# Os pacotes que o molde pede (TemplateDefs.ini dele), cada um vira /Game/<nome>.
SHARED_PACKS = [("Vehicles", "Standard"), ("Input", "High"), ("Variant_Timetrial", "Standard"),
                ("Variant_Offroad", "Standard")]
TEMPLATE_FILES_LEFT_OUT = {"TemplateDefs.ini", "config.ini"}

TEST_TRACK_LEVEL = "/Game/PistaDeTeste/Mapas/PistaDeTeste.PistaDeTeste"
TEMPLATE_LEVEL = "/Game/VehicleTemplate/Maps/Lvl_VehicleBasic.Lvl_VehicleBasic"

# Traçado de raios desligado: a pista não precisa e ele pesa na placa (memória das pegadinhas do Unreal).
RAY_TRACING_ON = "r.RayTracing=True"
RAY_TRACING_OFF = "r.RayTracing=False"

# O editor aceita Python de fora só deste computador (127.0.0.1, sem sair pra rede).
PYTHON_REMOTE_EXECUTION = """
[/Script/PythonScriptPlugin.PythonScriptPluginSettings]
bRemoteExecution=True
RemoteExecutionMulticastGroupEndpoint=239.0.0.1:6766
RemoteExecutionMulticastBindAddress=127.0.0.1
RemoteExecutionMulticastTtl=0
"""

UPROJECT = """{
	"FileVersion": 3,
	"EngineAssociation": "5.8",
	"Category": "",
	"Description": "Pista de teste do carro esportivo do molde Vehicle: só o carro e a pista, pra sentir como ele anda",
	"Plugins": [
		{ "Name": "GameInputWindows", "Enabled": true, "SupportedTargetPlatforms": [ "Win64" ], "TargetDenyList": [ "Server" ] },
		{ "Name": "ModelingToolsEditorMode", "Enabled": true, "TargetAllowList": [ "Editor" ] },
		{ "Name": "ChaosVehiclesPlugin", "Enabled": true },
		{ "Name": "ModelContextProtocol", "Enabled": true, "TargetAllowList": [ "Editor" ] },
		{ "Name": "AllToolsets", "Enabled": true, "TargetAllowList": [ "Editor" ] }
	]
}
"""


def copy_template_config():
    (PROJECT_DIR / "Config").mkdir()
    for config_file in (TEMPLATE / "Config").iterdir():
        if config_file.name not in TEMPLATE_FILES_LEFT_OUT:
            shutil.copy2(config_file, PROJECT_DIR / "Config" / config_file.name)


def copy_template_content():
    shutil.copytree(TEMPLATE / "Content", PROJECT_DIR / "Content")


def copy_shared_pack(name, detail_level):
    """O Content do pacote vai pra /Game/<nome>; as peças soltas do mapa (__ExternalActors__) vão junto."""
    pack = TEMPLATE_RESOURCES / detail_level / name
    shutil.copytree(pack / "Content", PROJECT_DIR / "Content" / name, dirs_exist_ok=True)
    for external in ("__ExternalActors__", "__ExternalObjects__"):
        if (pack / external).exists():
            shutil.copytree(pack / external, PROJECT_DIR / "Content" / external / name, dirs_exist_ok=True)


def write_engine_config():
    """O jogo abre na pista de teste; o editor também, depois que ela existir (até lá, no mapa do molde)."""
    engine_ini = PROJECT_DIR / "Config/DefaultEngine.ini"
    text = engine_ini.read_text(encoding="utf-8-sig")
    text = text.replace(f"GameDefaultMap={TEMPLATE_LEVEL}", f"GameDefaultMap={TEST_TRACK_LEVEL}")
    text = text.replace(RAY_TRACING_ON, RAY_TRACING_OFF)
    engine_ini.write_text(text + PYTHON_REMOTE_EXECUTION, encoding="utf-8-sig")


def main():
    if PROJECT_DIR.exists():
        sys.exit(f"{PROJECT_DIR} já existe: nada foi feito")
    PROJECT_DIR.mkdir(parents=True)
    copy_template_content()
    copy_template_config()
    for name, detail_level in SHARED_PACKS:
        copy_shared_pack(name, detail_level)
    write_engine_config()
    (PROJECT_DIR / f"{PROJECT_NAME}.uproject").write_text(UPROJECT, encoding="utf-8")
    print(f"projeto criado em {PROJECT_DIR}")


main()
