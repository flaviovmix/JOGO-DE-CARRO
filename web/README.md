# Pista de teste, versão web

A pista de teste do jogo do Unreal refeita pra jogar no navegador, no computador e no celular, com o mesmo traçado
e o mesmo jeito de dirigir. O que foi pedido, o que ficou igual e o que falta: [plano/PLANO-WEB.md](../plano/PLANO-WEB.md).

## Rodar

```
node server.mjs            abre em http://localhost:8814
node server.mjs --rede     atende também o celular no mesmo Wi-Fi
```

Não instala nada: só precisa do Node. Com `--rede` o servidor recusa quem não vem de rede de casa.

## Dirigir

| O quê | Teclado | Controle | Celular |
|---|---|---|---|
| Acelerar e frear | W e S, ou setas | gatilhos | acelera sozinho; botão Freio |
| Virar | A e D, ou setas | analógico ou direcional | ◀ e ▶ |
| Turbo | Shift | A | botão Turbo |
| Freio de mão, pra derrapar | Espaço | B | botão Derrapa |
| Trocar a câmera | C ou Tab | Y | botão Câmera |
| Voltar pra pista | Backspace | Voltar | botão Voltar pra pista |
| Pausa | Esc ou P | Menu | botão Pausa |
| Largar de novo | R | | na pausa |

`?qualidade=alta` ou `?qualidade=leve` no endereço força a qualidade; sem isso, o celular começa na leve.

## O que tem em cada pasta

| Pasta | O que é |
|---|---|
| `src/pistas/` | a descrição de cada pista: trechos, cones, arquibancadas, árvores. Pista nova é um arquivo aqui |
| `src/pista/` | o traçado, a altura do chão, o asfalto e em que o carro bate |
| `src/direcao/` | a física, os números do carro (`numeros-do-carro.js`), os controles, a câmera e o piloto de teste |
| `src/carro/` | o carro, feito em código |
| `src/cenario/`, `src/ceu/`, `src/efeitos/` | árvores, grama, público; céu e sombras; fumaça, fogo, faísca e marca de pneu |
| `src/imagem/` | borrão de movimento, brilho, raios do sol e riscos de vento |
| `src/volta/` | o cronômetro, a melhor volta e o fantasma |
| `src/som/`, `src/tela/` | o som, feito na hora; o que se lê na tela |
| `qa/` | as provas |

## Provas

```
node qa/mede-a-direcao.mjs                 os números da direção ao lado dos do original (não abre navegador)
node qa/confere-tracado.mjs <json>         o traçado contra o do original (ver o começo do arquivo)
node qa/volta.cjs <pasta>                  volta inteira, recorde, fantasma, corte de caminho e batida
node qa/joga.cjs                           joga pelo teclado
node qa/toque.cjs [celular|empe]           joga com dois dedos
node qa/ritmo.cjs [tela] [segundos] [freio] quadros por segundo
node qa/som.cjs                            volume e tom, sem tocar nada
node qa/fotografa.cjs <pasta> [tela] [metros]   fotos em pontos da pista
node qa/vitrine.cjs <pasta>                fotos do carro parado
node qa/derrapa.cjs <pasta>                fotos da derrapada, dos cones e da grama
```

As que abrem navegador pedem o servidor ligado, o Chrome e o Playwright (`PLAYWRIGHT_PATH`, ou o do laboratório do
Chrome em `%LOCALAPPDATA%/notebooklm-lab`). Rodar uma de cada vez.

## O que veio de fora

- **three.js r184**, licença MIT, em `vendor/` (a licença vai junto).
- **Nunito**, letra de licença aberta (SIL Open Font License 1.1), em `fontes/`.
- Peças do jogo Corrida na chuva, nosso: céu, brilho, borrão, partículas e as formas do carro.
- Nada do Unreal: nenhum modelo, som ou textura da Epic entrou aqui.
