@echo off
rem Abre a pista de teste do carro como jogo, em tela cheia, sem abrir o editor.
rem Primeiro pergunta o mapa:
rem   1 a pista de teste (feita em 24/11/2026: reta longa, curvas abertas e fechadas, lombada, subida
rem     e a area de asfalto com cones pra derrapar; sem adversario, sem cronometro, sem menu)
rem   2 a pista cronometrada que vem no molde do Unreal (com o relogio dele)
rem   3 o mundo aberto de terra que vem no molde
rem   4 o mapa de exemplo do molde (o primeiro que o carro conheceu)
rem
rem Teclas (as do molde do carro, conferidas em 24/11/2026):
rem   W ou seta pra cima acelera, S ou seta pra baixo freia e da re, A D ou setas viram
rem   Espaco freio de mao (pra derrapar), Tab troca a camera, Backspace desvira o carro, L farol
rem   Controle de Xbox tambem funciona. Fechar: Alt+F4.
rem
rem DisableAllScreenMessages: esconde os avisos amarelos do proprio Unreal.

echo Qual mapa?
echo   1  pista de teste
echo   2  pista cronometrada do molde
echo   3  mundo aberto de terra do molde
echo   4  mapa de exemplo do molde
choice /c 1234 /n /m "Aperte de 1 a 4: "
if errorlevel 4 (set MAPA=/Game/VehicleTemplate/Maps/Lvl_VehicleBasic) else if errorlevel 3 (set MAPA=/Game/Variant_Offroad/Maps/Lvl_Offroad) else if errorlevel 2 (set MAPA=/Game/Variant_Timetrial/Maps/Lvl_Timetrial) else (set MAPA=/Game/PistaDeTeste/Mapas/PistaDeTeste)

start "" "D:\Epic Games\UE_5.8\Engine\Binaries\Win64\UnrealEditor.exe" "D:\UNREAL\pista-de-teste-do-carro\PistaDeTeste\PistaDeTeste.uproject" %MAPA% -game -fullscreen -nosplash -ExecCmds="DisableAllScreenMessages"
