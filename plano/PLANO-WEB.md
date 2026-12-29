# A versão web

O jogo do Unreal vira um jogo de navegador, no computador e no celular, com o mesmo jeito de dirigir que ele aprovou
(*"essa parte ficou perfeita"*) e a imagem melhor. O plano do original está em [PLANO.md](PLANO.md).

| Quando | O que ele pediu |
|---|---|
| 28/12/2026 | *"não precisa carregar o jogo, vou querer uma versão dele melhorada para versão web"* |
| 28/12/2026 | *"conseguindo aplica os12 efeitos realistas skill efeitos-realistas-3d"* |
| 28/12/2026 | *"tenta buscar como é a a Avenida das Américas, tipo ver no google maps ou algo assim e tentar fazer o mais parecido possível"* |
| 28/12/2026 | *"eu não preciso aprovar para seguir trabalhando, terminando me envia o barrashoppint mas pode seguir com o resto da pista"* |
| 29/12/2026 | *"fazer todos os detalhes que tu conseguir pra deixar a parte do barra shopping o mais parecisa possivel, estacionamento, as pistas que chega nele, posto de gasolina, alvorada, tudo desde do infobarra até o terceito brt depois dele"* |
| 29/12/2026 | *"lá nós temos um menu que ligo ou desligo o efeito, eu quero um aqui também, pois não estou vendo todos ao mesmo tempo, e quero que mantenha um dia e noite"* (lá: o Corrida na chuva) |

**A avenida é o jogo.** A pista de teste continua inteira em `?lugar=pista`.

## Estado em 29/12/2026 (notebook NITRO)

A avenida toda, o dia, a noite e os 12 efeitos estão feitos, e o detalhe em volta da avenida vai do km 1,2 ao 24, onde
ela sobe pro viaduto da Joatinga; dali ao túnel do Joá os morros são de mata. Tudo provado por robô.
**Ninguém dirigiu com a mão ainda.**
No GitHub desde 29/12/2026, no ramo `versao-web`, com o pedido dele: *"sobe para o git e drive tudo que vc fez"*. O jogo ainda não
tem endereço na internet.

## A avenida

24,7 km, do túnel da Grota Funda ao túnel do Joá, de um sentido (Recreio pra Zona Sul), com sete lugares de sair.

### Igual ao real, tirado do mapa público

1. O traçado, as curvas, a largura das pistas, os canteiros, as laterais e o corredor do BRT.
2. As 33 estações do BRT, com o nome, os 275 cruzamentos, os pontos de ônibus, os 31 postos e as passarelas.
3. O contorno de 4.838 prédios; a altura de 409 deles. (Os do trecho do BarraShopping contam aqui e são montados à mão.)
4. As ruas do bairro, os 191 estacionamentos, os muros dos condomínios, as lagoas e o mar.
5. O relevo: Pedra da Gávea, Tijuca e Pedra Branca, com 145 picos na altitude certa.

### Estimado, olhando o Street View

1. A altura de 4.431 prédios, por zona: Recreio baixo, torres na Barra, 3 a 5 andares no Jardim Oceânico.
2. A cara das fachadas, a cor dos prédios e o que está escrito nas lojas (nenhum logotipo copiado).
3. 2.034 prédios de recheio, onde o mapa está vazio e a cidade não está.
4. As árvores dos canteiros (o mapa só tem parte delas), os postes e a fiação.
5. A forma dos marcos: o contorno é do mapa, o resto é a olho.

### De fora

1. O sentido contrário (o carro só vai pra Zona Sul).
2. Bater nos carros do trânsito: eles andam nas pistas vizinhas e não entram na do jogador.

### Fichas do Street View

Olhado em 28/12/2026, só pra olhar: nenhuma foto, textura ou modelo do Google entrou no jogo.

| Km | O que se vê |
|---|---|
| 0,4 | arcos de metal à direita sobre mureta, corredor do BRT claro à esquerda, mata |
| 1 | estação com mastros e cabos, mata densa à direita, postes de fiação |
| 4,5 | duas faixas, prédios brancos de 7 a 10 andares com varanda, palmeiras em grupo, comércio baixo à direita |
| 7 | estação comprida com cabos, placas verdes em poste, comércio branco |
| 9,5 | palmeiras no talude, torres ao longe, lateral separada por gramado |
| 12,5 | corredor claro, placa azul da estação, árvores dos dois lados |
| 14,5 | fiação sobre o canteiro direito, árvores grandes |
| 16,5 | Cidade das Artes à esquerda, viaduto |
| 17,4 | mureta de concreto, estação branca, postes de braço duplo, Pedra da Gávea no fundo |
| 17,6 | lojas brancas baixas e torres atrás; do outro lado, pátio, palmeiras e prédio de vidro |
| 18,5 | canteiros cheios de árvore, escritórios de vidro |
| 19,5 | caixa amarela, semáforos, fachada azul do Guanabara |
| 21 | torres brancas e de tijolo com varanda, palmeiras |
| 22,3 | metrô com teto branco de treliça, passarela, fiação, Pedra da Gávea grande à esquerda |
| 24 | morro com casas, canteiro estreito |

## O detalhe na avenida inteira (km 1,2 a 24)

Pedido dele: *"continuar com a o resto da avenida inteira, proximo no america shopping"*. O que o BarraShopping ganhou primeiro
passou a valer pra avenida toda, em **dez partes de 2,4 km** (`web/dados/avenida/detalhe/`). O jogo busca cada parte uns 2,6 km
antes de o carro chegar, então o começo continua leve.

### Igual ao real, tirado do mapa público

1. As ruas de dentro, os acessos, os corredores de estacionamento, as cancelas, os muros e o contorno dos prédios.
2. O nome das lojas que o mapa traz (483 nomes), cada um na fachada do prédio em que está.
3. Os postos, com a cor da bandeira que o mapa diz.

### Estimado

1. **Os marcos, olhados no Street View:** Américas Shopping (torre branca em anéis, frente de granito com a marquise vermelha dos
   táxis, o lado comprido da Benvindo de Novaes), Recreio Shopping e o hotel de vidro verde, Mundial, Ribalta, o templo do km
   13,25, Rio Design com o 7777, Millennium, as letras do Barra Mall, a Barra Tower, o Meliá, o Guanabara e o Città. Alturas a olho.
   **Do metrô ao Joá:** a ponte estaiada do metrô (o caminho é o do mapa; o mastro de 56 m e o número de cabos são a olho), a igreja da
   praça, as duas pontes baixas pro Itanhangá, a mureta do canal, os painéis (inventados) e a ciclovia pendurada no viaduto.
2. **O pátio na frente das lojas:** o mapa quase nunca desenha, a rua tem em todo lugar. É calçado da calçada à vitrine, com uma
   fileira de vagas (duas quando o recuo passa de 16 m). Lugar com muro na frente não ganha.
3. **As casas e os prédios baixos das ruas de dentro:** uns 8 mil, inventados ao longo das ruas do mapa e só onde ele não
   desenha nada. Do lado do morro, só casa; do lado do mar, casa e prédio de 3 a 5 andares.
4. As calçadas e as árvores das ruas de dentro, a cor das redes de loja (cor e nome em letra nossa, sem logotipo) e o American Pet
   ao lado do Américas, que está na rua e não está no mapa.

### De fora

1. Do km 24 ao túnel, os prédios do morro são os do mapa com a fachada simples, e não dá pra passar por baixo do viaduto.
2. O canal embaixo da ponte do km 3,4, a avenida que passa embaixo da do 9,3 e o retorno embaixo da do metrô (22,65): ali o aterro é fechado.
3. Lojas que mudaram depois do mapa: o nome é o do OpenStreetMap, não o de hoje.
4. O carro das ruas de dentro que chega no fim da rua some e aparece noutra: isso acontece longe da avenida.

### Provado por robô, na RTX, em 29/12/2026

1. A avenida corrida de ponta a ponta no relógio, a 275 km/h: 60 quadros por segundo no meio e 58 no pior de cada cem. Do km 0 ao 20
   nenhum quadro passou de 25 ms. Os três trancos do fim (túnel, teto do metrô e último posto) eram antigos e saíram
   (`amostras.js`): os dois pontos foram corridos de novo e deram zero. De noite e na chuva, medido só no Américas: igual.
2. Menu em 5,5 s. O peso do quadro em oito pontos: 7,8 a 9,2 ms.
3. Entrar dirigindo no Américas e no Recreio Shopping: o carro passa por todos os pontos e a parede segura a 43 km/h.
4. Do metrô ao túnel (km 21,9 a 24,5), de sol, de noite e na chuva: 60 quadros, 58 no pior de cada cem, nenhum acima de 25 ms; o quadro
   pesa de 5,9 a 8,6 ms. Menu em 6 segundos. A travessia inteira segue em 6min30s, sem sair do asfalto.
5. Trânsito das ruas de dentro, com 60 a 90 carros, em sete lugares: nenhum carro dentro do outro em seis; no km 23,3, dois se raspam por
   meio segundo, em sentidos contrários numa rua estreita. Nenhum fica travado.
6. Não medido: celular, placa da Intel nesta versão, controle e alguém dirigindo com a mão.

### O trânsito

Na avenida os carros andam em fila (`transito.js`). Nas ruas de dentro cada um segue o da frente e, no cruzamento, dá a vez
(`detalhe/quem-espera.js`); os caminhos e os cruzamentos saem de `pecas/avenida/cruzamentos_das_rotas.py`, que também tira as ruas
repetidas na emenda de duas partes: eram elas que punham um carro dentro do outro.

### Fichas do Street View, 29/12/2026

| Km | O que se vê |
|---|---|
| 3,8 | hotel de base de pedra clara, marquise branca em colunas altas, torre de vidro em quadradinhos verdes; totem do Recreio Shopping em pilares cor de tijolo |
| 4,1 | One Offices de vidro claro; em frente, duas torres escuras com tira branca em pé |
| 5,3 | Guanabara do Recreio em obra na foto de 2024: a fachada daqui é estimada |
| 6,2 a 6,4 | lojas recuadas com carro na frente: loja vermelha, Blue Pacific todo azul, Blue Atlantic com bico no meio |
| 6,5 | pórtico do Time Center |
| 6,7 | Américas Shopping: torre branca de quatro anéis na esquina, palmeiras no gramado, totem escuro, granito rosado, vidro azul-noite, marquise vermelha e táxis; do lado, American Pet azul e a Venancio branca |
| 7,1 | posto azul e amarelo, lanchonete |
| 8,75 | Mundial: parede clara com o nome laranja enorme, vidro verde embaixo |
| 12,3 | Ribalta: vidro azul, lâminas de metal, portal branco |
| 13,25 | templo de granito claro, janelas em pé, agulha verde com a estátua dourada, cerca viva em dois degraus |
| 13,9 | Barra Tower: tijolo com duas tiras de vidro verde, placa azul 8445 |
| 14,1 | Meliá claro com tiras de tijolo |
| 14,35 | letras vermelhas do Barra Mall no gramado |
| 14,7 | Rio Design: parede branca com painéis, entrada verde, treliça no terraço, 7777 vermelho |
| 14,9 | Millennium: azulado, saia de telha, colunata branca em curva |
| 19,6 | Guanabara: cunha amarela e nome vermelho |
| 21,2 | Comitê Olímpico cor de salmão com arco; em frente, o portal marrom do Città com treliça branca |
| 22,9 a 23,3 | a ponte estaiada: viga de concreto que sobe do canteiro à esquerda, mastro em H, cabos em leque, morro verde atrás |
| 23,25 | igreja de tijolo entre costelas de concreto claro; praça, pontes baixas pro Itanhangá |
| 23,4 a 24 | canal rente à avenida do lado esquerdo; do direito, loja de carro, de moto, painel grande |
| 24 a 24,6 | viaduto: divisória de concreto, mureta e a ciclovia do lado de fora com corrimão claro de dois canos; morro de mata dos dois lados |

## O trecho do BarraShopping (km 15,1 a 19,4)

Do Info Barra à estação Riviera, a terceira depois do shopping (Parque das Rosas, Ricardo Marinho, Riviera). O mapa tem
o Info Barra com o nome "Promoinfo Barra", e a banca dele como "Banca do Info Barra". Dá pra sair da avenida e entrar:
o chão do estacionamento é asfalto pra roda, e grade, parede e beira de viaduto seguram o carro.

### Igual ao real, tirado do mapa público

1. As pistas: a Ayrton Senna passando por baixo dos viadutos, as alças, as 19 agulhas entre a central e a lateral, as
   ruas de dentro, os corredores dos estacionamentos, a mão de cada uma, as faixas de pedestre e as ciclovias.
2. Os pátios: contorno, canteiros, meio-fio, 58 cancelas e 713 plantas (parte das palmeiras e das árvores dos pátios é estimada). **5.883 vagas** calculadas uma a uma: o que sobra
   de cada lado do corredor, dentro do pátio e fora de rua, prédio e canteiro.
3. O contorno de 190 prédios, os lagos e caminhos da Cidade das Artes, as plataformas e pistas do Terminal Alvorada.
4. O nível do chão: a Barra ali é plana. O relevo público contava telhado como chão e ondulava de 7 a 13 m.

### Estimado, olhando o Street View

1. A altura, as cores e a fachada de cada prédio (`web/src/avenida/detalhe/receitas/`, um por um).
2. Os marcos (`detalhe/marcos/`): a concha e a Estátua da Liberdade do New York City Center, o totem, os painéis, a passagem
   coberta e os pórticos do BarraShopping, o teto em colunas do Village Mall, o pórtico do 4200, a torre do relógio e os
   toldos do Bayside, as velas de concreto da Cidade das Artes, os telhados e a torre de lona da Alvorada.
3. Os postos: cores e preços inventados, sem marca. Os nomes dos lugares, em letra nossa.
4. A altura dos viadutos (6 m) e onde ficam as grades, as palmeiras da frente e os postes dos pátios.
5. Quais vagas estão ocupadas, os ônibus parados e o trânsito das outras ruas.

### De fora

1. O mergulhão da Billy Blanco (a pista que passa por baixo da terra): as ruas param na boca dele.
2. O lado de dentro do shopping, da estação e do terminal; subir e descer dos viadutos pelas alças com o cronômetro valendo.
3. Bater nos carros parados e no trânsito: o carro passa por eles.
4. O terreno murado do km 18,4: no mapa tem um prédio, no Street View de 2025 é terreno com árvore. Fiz o terreno.

### Fichas do Street View e da vista de cima, 29/12/2026

| Km | O que se vê |
|---|---|
| 15,3 | Info Barra: dois andares claros com beiral de telha escura, a loja de esquina amarela e laranja, grade verde, pátio na frente |
| 15,8 | posto amarelo e vermelho, loja de conveniência, lanchonete cinza e vermelha com totem alto; outro posto no meio da avenida |
| 16,2 | Hortifruti laranja e verde com sombrites, painel de LED; em frente, o portão de pedra e a casa de telha do Bosque da Barra |
| 16,3 | Park Place: branco com telhados de telha; concessionária de vidro escuro |
| 16,5 | viaduto com mureta sobre a Ayrton Senna |
| 16,7 | Cidade das Artes: laje a 10 m do chão, velas curvas de concreto, rampas, lago; Alvorada do outro lado, com estacionamento arborizado |
| 17,1 | Barra Plaza branco de três andares com arco e toldo de telha, armação verde de propaganda; Carrefour no fundo do pátio |
| 17,3 | New York City Center: painel branco, torre verde, tijolo, concha de metal, estátua verde, jardim vertical na lateral |
| 17,4 | Centro Profissional cinza de seis andares; Shopping Car preto com arco de vidro |
| 17,5 | entrada do estacionamento: cabines, cancelas, cobertura baixa, painel em poste, palmeiras e grade verde |
| 17,6 | posto vermelho e branco; do outro lado, ponto de ônibus na segunda pista da lateral |
| 17,8 | totem escuro e alto do shopping, na esquina da Luís Carlos Prestes |
| 17,9 | Sede de Empresas: vidro azul sobre base recuada, palmeiras |
| 18,1 | o 4200: torres beges de vidro verde, pórtico branco de colunas, número na mureta |
| 18,2 | Village Mall: teto fino e alto em colunas, vidro azul; em frente, posto verde e amarelo |
| 18,4 | tapume verde; prédios beges clássicos |
| 18,7 | banco redondo com lâminas em pé; Blocos 1 a 5, bege com vidro verde e cobertura recuada |
| 19,0 | Bayside pêssego com toldos vermelhos, amarelos e azuis e torre com relógio |
| 19,2 | Barra Garden: muro branco comprido com cerca viva; estação Riviera |

## Os 12 efeitos

Ele não via todos ao mesmo tempo, e estava certo. Medido no km 16,3, desligando um por vez: de dia cinco não mudavam nada na tela
(reflexo, partículas, luz no ar, desfoque com o jogo parado e gota na lente), e de noite quatro. Agora os 12 mudam a tela
juntos, de dia e de noite, e a prova `qa/efeitos.cjs` falha se algum sumir.

**O painel:** botão "12 efeitos" na tela, tecla T ou pela pausa. O jogo para, a rua fica à vista, cada chave liga ou desliga
um efeito e a faixa de luz atravessa a tela mostrando o antes e o depois, como no Corrida na chuva. Dia e noite trocam ali
mesmo, no menu ou na tecla N, com o carro no mesmo lugar e sem recarregar.

**A água vem dos efeitos:** Partículas faz chover, Reflexo molha a rua, Gota na lente molha a câmera. Com os três desligados
volta o dia seco de antes. O tempo fechado e cinza que havia no menu saiu: a chuva agora cai no dia e na noite. A chuva muda a
imagem e o som, não a aderência.

Tudo liga e desliga por número, sem tirar peça da cena.

| # | Efeito | Como entrou aqui |
|---|---|---|
| 1 | Malha detalhada | o hatch em código e os carros do trânsito; desligado, voltam as caixas |
| 2 | Materiais físicos | pintura com verniz, cromo, vidro e borracha |
| 3 | Mapa de normais | gota de chuva na lataria e no vidro, asfalto (o farol acende o grão), mureta, fachada, mata e água |
| 4 | Multidão | gente na calçada, no ponto e na estação (guarda-chuva na chuva), árvores e grama |
| 5 | Sombras | a de perto e a das árvores e dos prédios; de noite a copa tapa também a luz do poste |
| 6 | Nuvens com volume | três céus pintados no carregamento: dia, dia de chuva e noite |
| 7 | Reflexo no molhado | **adaptado:** a receita só vale pra chão plano. Aqui o espelho encosta na rua logo à frente do carro, com a ladeira dela, e perde força onde o chão foge dele |
| 8 | Partículas | chuva, água do pneu (nosso e dos vizinhos), fumaça, faísca |
| 9 | Luz no ar | de noite e no túnel, o facho das lâmpadas; de dia, o sol que passa entre as copas (o raio em leque só existe com o sol na frente, e ele fica atrás de quem vai pra Zona Sul) |
| 10 | Brilho | mais forte à noite |
| 11 | Desfoque de movimento | no celular começa desligado, porque pesa; com o jogo parado fica o borrão do último quadro andando |
| 12 | Gota na lente | some dentro do túnel |

## As medidas

| # | Prova | Na web | No original |
|---|---|---|---|
| 1 | Freada de 100 km/h | 16,9 m | 17,0 m |
| 2 | Curva a 40 km/h, volante todo | 1,86 g | 1,8 g |
| 3 | Curva a 120 km/h, 2 s | vira 91 graus, 2,18 g | 91 graus, 2,3 g |
| 4 | De 150 a 200 km/h, sem e com turbo | 4,8 s e 1,2 s | 4,8 s e 1,2 s |
| 5 | Nos 600 m, sem e com turbo | 223 e 270 km/h | 222 e 270 km/h |
| 6 | Carga do turbo | 3 s e 10 s | 3 s e 10 s |
| 7 | Volta do piloto na pista de teste | 64,8 s | 65,4 s |
| 8 | Traçado da pista de teste | diferença zero nos 2.269 pontos | |
| 9 | Avenida inteira, piloto de teste | 6min30s, máxima 248 km/h | 6min40s, máxima 248 km/h |

Ritmo no NITRO, em tela cheia, aberto pelo `jogar.cmd` (placa RTX 3050): 60 quadros por segundo nos três climas, com os
12 efeitos ligados. No Chrome comum o mesmo notebook abre o jogo na placa da Intel, que é bem mais fraca: ali ele entra
sozinho na qualidade média.
Celular simulado, com o processador quatro vezes mais lento: 60 no sol com quedas a 30; perto de 30 na chuva e à noite.
O computador estava ocupado por outras sessões nas medidas de celular. **Celular de verdade não foi medido.** Se o
aparelho não acompanha nem com a tela menos nítida, o jogo desliga o reflexo sozinho.

Dentro do trecho do BarraShopping: 60 quadros nos três climas e, a 246 km/h no sol, nenhum quadro acima de 25 ms; cada quadro ocupa a placa boa por 8 ms dos 16,6. Na placa da Intel, 24 ms, igual a antes.

Com os 12 juntos (29/12, notebook **na bateria**, placa freada, km 15,5 ao 15,9): de dia três corridas a 60 quadros sem nenhum
acima de 25 ms; de noite uma com três e a outra sem nenhum. A versão de antes, na chuva e na mesma hora: zero, zero e quatro.
Trocar dia e noite ou desligar tudo dirigindo não passa de 17 ms. Na tomada e no celular esta versão ainda não foi medida.

Carregamento: 5 a 8 segundos na primeira vez (eram 15), com 5,1 MB de mapa.

## Falta

1. Ele dirigir e dizer como ficou na mão.
2. Testar em celular de verdade, controle de videogame de verdade e som ouvido por gente (foi só medido).
3. O hatch dele: o arquivo 3D está no computador DESKTOP.
4. Juntar o ramo na `main` e pôr o jogo num endereço da internet: só com o OK dele.

## Escolhas minhas, pra ele conferir jogando

1. Sol atrás do ombro de quem vai pra Zona Sul: ilumina as fachadas e a Pedra da Gávea.
2. Carro próprio, feito em código: os dois do Unreal são da Epic e não podem vir pra web.
3. Prédio segura o carro; árvore e carro do trânsito na avenida, não.
4. No celular o carro acelera sozinho.
5. Cada lugar de sair guarda o próprio recorde.
6. O jogo abre de dia com os 12 ligados, então abre com sol e chuva. Quem quer o dia seco desliga Reflexo, Partículas e Gota na lente.

## Pegadinhas pagas

1. `pow` de número negativo na conta da neblina fazia um risco preto que estourava em brilho. Toda raiz e toda potência
   no programa da placa levam `max(..., 0.0)`.
2. Material mexido por `onBeforeCompile` com a mesma função divide o programa sem querer: cada um precisa do próprio
   `customProgramCacheKey`. E dois números com o mesmo nome no mesmo material apagam o carro (foi o farol).
3. As listras nas fachadas eram cada parede lendo a sombra dela mesma no chão, em degraus: a parede lê a sombra dois
   metros e meio à frente dela.
4. No Recreio e na Barra o mapa chama metade das estações de `station` e metade de `platform`: pedir as duas.
5. O morro do mapa atravessava o túnel do Joá por dentro: em cima de túnel a terra de longe afunda.
6. Trocar de quem a peça aparece (reflexo, perto, longe) por camada, não por visibilidade: a mesma peça serve pros dois.
7. O reflexo desenhado antes da primeira sombra existir dá erro na placa: no primeiro quadro a sombra vai junto.
8. Carregamento de 15 s era a placa montando 55 programas um por um: `compileAsync` monta juntos, e o programa das
   nuvens começa enquanto a avenida é erguida.
9. **As provas forçavam a placa boa e o Chrome dele abria na fraca:** eu dizia 60 quadros, e na tela dele o jogo borrava,
   ia a 26 e desligava o reflexo sozinho. Pedir `high-performance` na página não adianta no Chrome do Windows. O
   `jogar.cmd` abre na boa, e as provas agora abrem na mesma placa que ele.
10. Os carros parados e do trânsito tinham 4 mil triângulos cada, 3,4 milhões na cena: com um sexto disso são iguais de longe.
11. Ritmo medido com o computador ocupado mente: conferir a placa e o processador antes, e repetir.
12. O OpenStreetMap marca como ponte a avenida em cima de uma passagem de pedestre: no km 17,3 o jogo subia um viaduto que não
    existe. E marca a ponte de cada pista em pedaços: no viaduto de verdade cada uma subia só um tanto.
13. Pedir o mapa em caixas com `out geom(caixa)` corta o prédio que fica na emenda: pedir `out geom` inteiro.
14. Chão em camadas (pátio, vaga, rua, faixa) não briga se nenhuma escrever profundidade: vale a ordem em que foram montadas.
15. Carro parado que servia de longe não serve quando dá pra entrar no estacionamento e parar do lado.
16. Mancha comprida no pé da parede clara é a sombra que a palmeira faz no chão, lida pela parede sem descontar a altura. A sombra larga
    tem duas camadas (construção e planta) pra parede poder fazer a conta certa com a da planta. E coisa rente ao chão, como o meio-fio,
    não entra no carimbo: riscava a parede da frente.
17. A rua que cai na emenda de duas partes do mapa vem nas duas: sem tirar a repetida, um carro anda dentro do outro.
18. Provar efeito cada um no lugar e no clima em que ele aparece melhor esconde que eles não aparecem juntos: a prova agora é num
    lugar só, com todos ligados.
19. Notebook na bateria freia a placa: o mesmo quadro que levava 6 a 9 ms leva 12 a 14. Antes de culpar o código, medir a versão
    de antes na mesma hora, alternando.
20. Cor de material e número de neblina o three copia por material. Pra trocar a hora sem percorrer a cena: cor compartilhada
    (`material.emissive = aceso`) e, na neblina, objeto simples em vez de vetor, que ele não duplica.
21. Material que só aparece no fim da avenida a placa prepara na hora, e o jogo dá um tranco: entra em `amostras.js`.
