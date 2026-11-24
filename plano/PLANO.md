# Pista de teste do carro

**Pedido (24/11/2026, conversa dele com a Luna "Modelo provisório de kart"):** o carro de exemplo que veio no
molde Vehicle do Unreal (o que o jogo do Kaco usou antes de virar kart) já traz a física de carro pronta.
Ele quer **só uma pista pra testar o andar do carro**: *"Nem precisa da polícia, só quero uma pista pra testar
o andar do carro"*. A Luna resumiu: pista fechada com reta longa, curvas abertas e fechadas, subidas e descidas
e áreas pra derrapar; sem adversário, sem polícia, sem cronômetro, sem menu. Projeto separado, sem tocar no Kaco.
A ideia de longe é um jogo de corrida e perseguição no espírito dos clássicos de rua; isso fica pra depois que
o carro estiver gostoso de dirigir.

## Onde mora cada coisa

| # | O quê | Onde |
|---|---|---|
| 1 | Projeto do Unreal (cópia limpa do molde Vehicle, com as variantes cronometrada e de terra) | `D:/UNREAL/pista-de-teste-do-carro/PistaDeTeste` |
| 2 | Quem cria o projeto | `unreal/create-project.py` |
| 3 | O desenho da pista (trechos e alturas) | `pecas/tracado.py` |
| 4 | As peças 3D e a descrição da pista | `pecas/faz_a_pista.py` → `D:/UNREAL/pista-de-teste-do-carro/pecas/pista.glb` e `pista.json` |
| 5 | As texturas | `pecas/faz_as_texturas.py` |
| 6 | Roteiros que rodam dentro do editor | `unreal/in-editor/` (importa, materiais, mapa, foto, piloto) |
| 7 | Atalho de jogar | `unreal/jogar-a-pista.bat` |

## A pista

Volta de 2,27 km, 14 m de largura, sentido horário visto de cima:

1. **Reta da largada**, 650 m, plana: velocidade máxima.
2. **Curva aberta e rápida** (raio 70 m) no fim da reta.
3. **Grampo** (raio 18 m, meia volta) depois de uma subidinha.
4. **Curva fechada pra dentro e o S** (raios 40 e 50 m).
5. **Reta da lombada**, 300 m: sobe 9 m e desce 7 (até 9% de rampa); em velocidade o carro fica leve no alto.
6. **Fechada** (raio 25 m) logo depois da descida.
7. **Curva longa** (raio 160 m, meia volta) subindo até 12 m.
8. **Descida** e a última curva (raio 60 m), que entra na reta.

Zebra vermelha e branca nas curvas com raio até 90 m. Fora da pista é grama, sem muro: dá pra sair e voltar.
Em volta, morros de até 45 m fecham a vista.

**Área de derrapar:** asfalto de 300 x 120 m colado na reta da largada, do lado de fora da volta, com nove cones
em zigue-zague sobre uma linha amarela, uma roda de doze cones e dois círculos pintados (15 e 30 m) pra girar em
volta. Os cones são soltos: o carro derruba.

## Como montar de novo

```
python -I pecas/faz_a_pista.py
python -I pecas/faz_as_texturas.py
python -I unreal/editor.py open
python -I unreal/editor.py build
python -I unreal/editor.py close
```

Prova sem ninguém no teclado: `editor.py run foto.py start`, `editor.py run piloto.py <nome>` (o resumo sai em
`D:/UNREAL/pista-de-teste-do-carro/saida/volta-<nome>.txt`), `editor.py run foto.py take <câmera> <nome>`.

## Teclas (as do molde, lidas pelo `teclas.py`)

W ou seta pra cima acelera; S ou seta pra baixo freia e dá ré; A, D ou setas viram; Espaço é o freio de mão;
Tab troca a câmera; Backspace desvira o carro; L acende o farol. Controle de Xbox também funciona.

## Estado

**24/11/2026, desktop:** pista montada e provada só por robô. Duas voltas do piloto de teste fecharam
(1min20s a 1min25s, máxima de 201 km/h na reta, no máximo 2,8 m fora do meio, nenhuma roda no ar, 60 quadros
por segundo no editor escondido). Fotos em `D:/UNREAL/pista-de-teste-do-carro/saida`. Nada publicado, sem
repositório. Espera ele jogar pelo atalho e dizer como o carro anda.

O montador de material vem do jogo de cartas (`JOGO-DE-CARTAS/unreal/in-editor/material_builder.py`), usado de
lá: proposta de mudar ele pra pasta comum da ponte do Unreal, esperando o sim dele.
