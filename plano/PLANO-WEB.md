# A versão web

**Pedido (28/12/2026):** *"não precisa carregar o jogo, vou querer uma versão dele melhorada para versão web"*. O jogo
do Unreal vira um jogo de navegador, no computador e no celular, com o mesmo jeito de dirigir que ele aprovou
(*"essa parte ficou perfeita"*) e a imagem melhor. O plano do original está em [PLANO.md](PLANO.md).

## O que fica igual

| # | O quê | Número do original |
|---|---|---|
| 1 | Freada de 100 km/h até parar | 17 m |
| 2 | Curva a 40 km/h, volante todo | 1,8 g |
| 3 | Curva a 120 km/h, volante todo por 2 s | vira 91 graus, 2,3 g |
| 4 | De 150 a 200 km/h, sem e com turbo | 4,8 s e 1,2 s |
| 5 | Nos 600 m da reta, sem e com turbo | 222 e 270 km/h |
| 6 | Carga do turbo | esvazia em 3 s, enche em 10 s |
| 7 | Volta do piloto de teste | 65 s, máxima 207 km/h |
| 8 | Traçado | 2,27 km, os mesmos trechos de `pecas/tracado.py`, com as mesmas alturas |

## O que melhora

1. Abre em qualquer navegador, sem instalar, com teclado, toque e controle de videogame.
2. Imagem: fim de tarde com nuvem de verdade, sombra comprida das árvores no asfalto, grama que mexe com o vento,
   brilho, borrão de movimento, fumaça e marca de pneu, faísca e fogo no turbo.
3. Volta cronometrada com a melhor volta guardada e o fantasma dela pra correr contra (escolha minha: o original não
   tinha cronômetro; dá pra andar à vontade sem olhar pra ele).

## Etapas

1. Traçado, chão e física, provados sem tela, no Node, contra a tabela de cima.
2. Carro andando na pista, no navegador. Primeira foto e endereço pra ele.
3. Turbo, câmera, vento, fogo, som.
4. O visual: carro em código, árvores, grama, céu, sombra, imagem.
5. Toque, controle, qualidade por aparelho.
6. Volta do piloto de teste, ritmo medido, fotos olhadas.
7. Segunda fase: a avenida (24,7 km). O código da pista já nasce separado: uma pista nova é um arquivo em `web/src/pistas/`.

## Escolhas

- **Sem chuva e sem chão molhado:** o reflexo do Corrida na chuva só vale pra chão plano, e esta pista sobe 12 m.
- **Carro próprio, feito em código:** os dois do Unreal são da Epic, e o hatch dele está no outro computador.
- **Sem muro, como no original:** dá pra sair na grama e voltar.
