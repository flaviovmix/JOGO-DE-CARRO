# Pista de teste do carro

Uma pista no Unreal Engine 5.8 pra sentir como anda o carro esportivo do molde **Vehicle** do próprio Unreal:
só o carro e a pista, sem adversário, sem cronômetro e sem menu. Tudo é feito por código, sem mouse: a pista,
as texturas, os materiais, o mapa e até um piloto de teste que dá a volta sozinho.

A pista tem 2,27 km: reta de 650 m, curva aberta e rápida, grampo, um S, reta com lombada, curva longa
subindo e a descida. Ao lado da reta fica uma área de asfalto de 300 x 120 m pra derrapar, com cones soltos.
O desenho completo e o estado estão em [plano/PLANO.md](plano/PLANO.md).

## Pastas

```
pecas/     roda fora do Unreal (só numpy e Pillow): o traçado, as peças 3D (.glb) e as texturas
unreal/    cria o projeto a partir do molde, fala com o editor e o atalho de jogar
  in-editor/   roteiros que rodam dentro do editor: importar, materiais, mapa, fotos e o piloto de teste
plano/     o que foi pedido, o que a pista tem e onde ela está
```

## Como montar

```
python -I unreal/create-project.py
python -I pecas/faz_a_pista.py
python -I pecas/faz_as_texturas.py
python -I unreal/editor.py open
python -I unreal/editor.py build
python -I unreal/editor.py close
```

Depois é só abrir `unreal/jogar-a-pista.bat` e escolher o mapa.

**O que este repositório não traz:** o projeto do Unreal em si (é gerado pelo `create-project.py`, a partir do
molde que vem com o motor), a ponte que fala com o editor (`editor_bridge.py`, de outro repositório) e o
montador de material (`material_builder.py`, também de fora). Os caminhos (`D:/UNREAL`, `D:/Epic Games/UE_5.8`)
são os da máquina onde ele nasceu.

## Teclas

W acelera, S freia e dá ré, A e D viram (ou as setas), Espaço é o freio de mão, Tab troca a câmera,
Backspace desvira o carro, L acende o farol. Controle de Xbox também funciona.
