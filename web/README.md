# Avenida das Américas, versão web

O jogo de carro do Unreal refeito pra jogar no navegador, no computador e no celular, com o mesmo jeito de dirigir. A
avenida tem 24,7 km, do túnel da Grota Funda ao do Joá, montada com o mapa público. O que foi pedido, o que é igual ao
real, o que é estimado e o que falta: [plano/PLANO-WEB.md](../plano/PLANO-WEB.md).

## Rodar

**Pra jogar: dois cliques em `jogar.cmd`.** Ele liga o servidor (porta 8814) e abre uma janela do Chrome na placa de vídeo boa.
Em notebook com duas placas o Chrome comum abre a página na fraca, e a página não consegue mudar isso.

```
node server.mjs            abre em http://localhost:8815
node server.mjs --rede     atende também o celular no mesmo Wi-Fi
```

Não instala nada: só precisa do Node. `PORT` muda a porta. Com `--rede` o servidor recusa quem não vem de rede de casa.

No endereço:

| O quê | Como |
|---|---|
| Dia ou noite | `?clima=dia` ou `noite`, pra já abrir assim (também no menu e no painel dos efeitos) |
| A pista de teste | `?lugar=pista` |
| A qualidade | `?qualidade=alta`, `media` ou `leve`; sem isso, a placa boa fica na alta, a que vem no processador na média e o celular na leve |

## Dirigir

| O quê | Teclado | Controle | Celular |
|---|---|---|---|
| Acelerar e frear | W e S, ou setas | gatilhos | acelera sozinho; botão Freio |
| Virar | A e D, ou setas | analógico ou direcional | ◀ e ▶ |
| Turbo | Shift | A | botão Turbo |
| Freio de mão, pra derrapar | Espaço | B | botão Derrapa |
| Trocar a câmera | C ou Tab | Y | botão Câmera |
| Voltar pra pista | Backspace | Voltar | botão Voltar pra pista |
| O painel dos 12 efeitos | T | | botão 12 efeitos |
| Dia ou noite, na hora | N | | botão Dia ou noite |
| Pausa | Esc ou P | Menu | botão Pausa |
| Largar de novo | R | | na pausa |

## O que tem em cada pasta

| Pasta | O que é |
|---|---|
| `src/avenida/` | a avenida: o corte da rua, prédios, BRT, plantas, trânsito, gente, túneis, montada por pedaços de 240 m |
| `src/avenida/detalhe/` | o que há em volta da avenida, do Recreio à Joatinga: o chão, as vagas, as casas, as construções (`receitas/` diz como é cada prédio, por região) e os `marcos/`; quem busca cada parte do mapa é o `partes.js` |
| `src/pistas/`, `src/pista/`, `src/cenario/` | a pista de teste: a descrição dela, o traçado e o cenário |
| `src/direcao/` | a física, os números do carro (`numeros-do-carro.js`), os controles, a câmera e o piloto de teste |
| `src/carro/` | o carro, feito em código |
| `src/ceu/` | as horas (`climas.js`), o tempo vivo que todo mundo lê (`tempo.js`), as nuvens, a neblina, a sombra larga e a luz dos postes |
| `src/realismo/` | a lista dos 12 efeitos e o chão molhado |
| `src/efeitos/` | chuva, água do pneu, fumaça, fogo, faísca e marca de pneu |
| `src/imagem/` | a ordem de um quadro: reflexo, cena, luz no ar, borrão, brilho, lente e a faixa de luz que mostra o antes e o depois |
| `src/volta/`, `src/som/`, `src/tela/` | cronômetro e fantasma; o som, feito na hora; menu, painel e efeitos |
| `dados/avenida/` | o mapa pronto pro jogo, gerado por `pecas/avenida/exporta_pra_web.py` |
| `qa/` | as provas |

Hora nova (o fim de tarde, por exemplo) é um item em `src/ceu/climas.js`. Quem acende ou muda de cor com a hora se inscreve
com `clima.seguir`: a troca acontece com o carro andando, sem recarregar. Efeito novo entra em `src/realismo/lista.js`, e cada
peça que muda com ele tem um `aplicar(ligados)`.

## Refazer os dados da avenida

Só quando o mapa mudar. Precisa de internet, Python com numpy e Pillow, e leva alguns minutos:

```
python -I -X utf8 pecas/avenida/baixa_a_avenida.py       o traçado e as pistas vizinhas
python -I -X utf8 pecas/avenida/baixa_a_regiao.py        o relevo, as lagoas e a mata
python -I -X utf8 pecas/avenida/baixa_os_marcos.py       os shoppings e os mercados
python -I -X utf8 pecas/avenida/baixa_os_predios.py      prédios, postos, passarelas, muros
python -I -X utf8 pecas/avenida/baixa_as_ruas.py         as ruas do bairro e os picos
python -I -X utf8 pecas/avenida/baixa_o_detalhe.py       tudo o que o mapa tem em volta, do Recreio à Joatinga, em dez partes
python -I -X utf8 pecas/avenida/exporta_pra_web.py       junta tudo em web/dados/avenida (2 minutos)
```

## Provas

As que não abrem navegador:

```
node qa/mede-a-direcao.mjs                 os números da direção ao lado dos do original
node qa/travessia.mjs                      o piloto cruza a avenida inteira
node qa/corte-da-avenida.mjs [km,km]       a rua atravessada, tira por tira
node qa/confere-tracado.mjs <json>         o traçado da pista de teste contra o do original
```

As que abrem, uma de cada vez, com o servidor ligado:

```
node qa/telas.cjs <pasta> [tela] [busca]   menu, correndo, pausa e painel; confere botão fora da tela ou pequeno
node qa/efeitos.cjs <pasta> [dia,noite] [km]   desliga um efeito por vez e mede quanto a tela muda; menos de 0,5% é falha
node qa/painel.cjs <pasta> [dele|empe|celular]   o painel pelo caminho de quem joga: abre, desliga, troca a hora, volta
node qa/olha.cjs <pasta> <metros:graus:altura,...> [busca]   a rua sem o carro, como no Street View
node qa/estaciona.cjs <pasta> [lugar]      entra dirigindo no barrashopping, no americas ou no recreio e bate na parede
node qa/chegada.cjs <pasta> [busca]        do Jardim Oceânico ao Joá: cronômetro, aviso, recorde
node qa/joga.cjs [tela] [busca]            joga pelo teclado
node qa/toque.cjs [celular|empe]           joga com dois dedos
node qa/freio-de-mao.cjs [busca]           a derrapada na avenida
node qa/engasgos.cjs [segundos] [busca] [tela]   corre de verdade e lista cada quadro lento
node qa/ritmo.cjs [tela] [segundos] [freio] [busca]   quadros por segundo
node qa/na-placa-certa.cjs <pasta> [dia,noite]   janela de verdade, como o jogar.cmd: placa, ritmo e efeitos
node qa/quanto-pesa.cjs [busca] [efeito,efeito]    milissegundos de cada quadro, com e sem cada efeito
node qa/onde-gasta.cjs [tela] [busca]      que função gasta o tempo do processador
node qa/som.cjs [busca]                    volume e tom, sem tocar nada
node qa/volta.cjs, derrapa.cjs, vitrine.cjs, fotografa.cjs <pasta>   a pista de teste e o carro parado
```

Pedem o Chrome e o Playwright (`PLAYWRIGHT_PATH`, ou o do laboratório do Chrome em `%LOCALAPPDATA%/notebooklm-lab`).
`ENDERECO` muda o servidor da prova. Elas abrem na placa do Chrome comum; `PLACA=forte` força a boa.

## O que o git não leva

Guardado no Drive do projeto (`CLAUDE > PROJETOS > JOGO-DE-CARRO`), nos mesmos caminhos: `dados-do-mapa/`, o que o OpenStreetMap devolveu
em 28 e 29/12/2026 (dá pra baixar de novo, mas o mapa muda e as receitas dos prédios usam os números daquele dia), e `.pronto/fotos/`, as
fotos das provas. O jogo roda sem nenhum dos dois.

## O que veio de fora

- **OpenStreetMap**, © colaboradores do OpenStreetMap, licença ODbL: ruas, prédios, estações e o resto do mapa. O crédito
  aparece no menu e não pode sair.
- **Terrain Tiles**, no AWS Open Data: o relevo.
- **three.js r184**, licença MIT, em `vendor/` (a licença vai junto).
- **Nunito**, letra de licença aberta (SIL Open Font License 1.1), em `fontes/`.
- Peças do jogo Corrida na chuva, nosso: céu, reflexo, luz no ar, brilho, borrão, partículas, gota na lente e as formas do carro.
- Nada do Unreal nem do Google: nenhum modelo, som, foto ou textura.
