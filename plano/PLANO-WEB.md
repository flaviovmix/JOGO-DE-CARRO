# A versão web

O jogo do Unreal vira um jogo de navegador, no computador e no celular, com o mesmo jeito de dirigir que ele aprovou
(*"essa parte ficou perfeita"*) e a imagem melhor. O plano do original está em [PLANO.md](PLANO.md).

| Quando | O que ele pediu |
|---|---|
| 28/12/2026 | *"não precisa carregar o jogo, vou querer uma versão dele melhorada para versão web"* |
| 28/12/2026 | *"conseguindo aplica os12 efeitos realistas skill efeitos-realistas-3d"* |
| 28/12/2026 | *"tenta buscar como é a a Avenida das Américas, tipo ver no google maps ou algo assim e tentar fazer o mais parecido possível"* |
| 28/12/2026 | *"eu não preciso aprovar para seguir trabalhando, terminando me envia o barrashoppint mas pode seguir com o resto da pista"* |

**A avenida é o jogo.** A pista de teste continua inteira em `?lugar=pista`.

## Estado em 29/12/2026 (notebook NITRO)

A avenida toda, os três climas e os 12 efeitos estão feitos e provados por robô. **Ninguém dirigiu com a mão ainda.**
Nada foi enviado nem publicado: está em commits locais, no ramo `versao-web`.

## A avenida

24,7 km, do túnel da Grota Funda ao túnel do Joá, de um sentido (Recreio pra Zona Sul), com seis lugares de sair.

### Igual ao real, tirado do mapa público

1. O traçado, as curvas, a largura das pistas, os canteiros, as laterais e o corredor do BRT.
2. As 33 estações do BRT, com o nome, os 275 cruzamentos, os pontos de ônibus, os 31 postos e as passarelas.
3. O contorno de 4.838 prédios; a altura de 409 deles.
4. As ruas do bairro, os 191 estacionamentos, os muros dos condomínios, as lagoas e o mar.
5. O relevo: Pedra da Gávea, Tijuca e Pedra Branca, com 145 picos na altitude certa.

### Estimado, olhando o Street View

1. A altura de 4.431 prédios, por zona: Recreio baixo, torres na Barra, 3 a 5 andares no Jardim Oceânico.
2. A cara das fachadas, a cor dos prédios e o que está escrito nas lojas (nenhum logotipo copiado).
3. 2.034 prédios de recheio, onde o mapa está vazio e a cidade não está.
4. As árvores dos canteiros (o mapa só tem parte delas), os postes e a fiação.
5. A forma do BarraShopping, da Cidade das Artes, do metrô e do Guanabara: o contorno é do mapa, o resto é a olho.

### De fora

1. O sentido contrário (o carro só vai pra Zona Sul), as saídas e os retornos.
2. Os outdoors da Joatinga e a ponte do metrô.
3. Bater nos carros do trânsito: eles andam nas pistas vizinhas e não entram na do jogador.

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

## Os 12 efeitos

Cada um liga e desliga na pausa, em "Os 12 efeitos". Tudo por número, sem tirar peça da cena.

| # | Efeito | Como entrou aqui |
|---|---|---|
| 1 | Malha detalhada | o hatch em código e os carros do trânsito; desligado, voltam as caixas |
| 2 | Materiais físicos | pintura com verniz, cromo, vidro e borracha |
| 3 | Mapa de normais | asfalto, mureta, fachada, mata e água |
| 4 | Multidão | gente na calçada, no ponto e na estação (guarda-chuva na chuva), árvores e grama |
| 5 | Sombras | a de perto e a das árvores e dos prédios |
| 6 | Nuvens com volume | um céu por clima |
| 7 | Reflexo no molhado | **adaptado:** a receita só vale pra chão plano. Aqui o espelho encosta na rua logo à frente do carro, com a ladeira dela, e perde força onde o chão foge dele |
| 8 | Partículas | chuva, água do pneu (nosso e dos vizinhos), fumaça, faísca |
| 9 | Luz no ar | o facho dos postes na chuva, à noite e no túnel; de dia, o raio do sol |
| 10 | Brilho | mais forte à noite |
| 11 | Desfoque de movimento | no celular começa desligado, porque pesa |
| 12 | Gota na lente | **só na chuva**, e some dentro do túnel |

Os efeitos 7 e 12 precisam de água: por isso o menu ganhou três climas, **Tarde de sol, Chuva e Noite** (rua molhada
depois da chuva). A chuva muda a imagem e o som, não a aderência: a direção aprovada é a mesma nos três.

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

Carregamento: 5 a 8 segundos na primeira vez (eram 15), com 4,6 MB de mapa.

## Falta

1. Ele dirigir e dizer como ficou na mão.
2. Testar em celular de verdade, controle de videogame de verdade e som ouvido por gente (foi só medido).
3. O hatch dele: o arquivo 3D está no computador DESKTOP.
4. Enviar e publicar: o repositório é público, então só com o OK dele.

## Escolhas minhas, pra ele conferir jogando

1. Sol atrás do ombro de quem vai pra Zona Sul: ilumina as fachadas e a Pedra da Gávea.
2. Carro próprio, feito em código: os dois do Unreal são da Epic e não podem vir pra web.
3. Prédio segura o carro; árvore e carro do trânsito na avenida, não.
4. No celular o carro acelera sozinho.
5. Cada lugar de sair guarda o próprio recorde.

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
