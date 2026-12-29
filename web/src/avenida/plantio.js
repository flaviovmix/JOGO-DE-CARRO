import { criarPlantas } from './plantas.js';
import { criarSorteio, repetir } from './repetir.js';

const CANTEIROS = ['meio-1', 'meio-3', 'meio-5'];
const CANTEIRO_LARGO = 3.4; //      m
const A_CADA = 10.5;
const FIM_DO_RECREIO = 10000; //    m: até ali o canteiro é mais aberto e tem palmeira
const FORA_ATE = 235;
const LONGE_DO_VIADUTO = 9; //      m: plantada mais perto, a copa entraria por cima da mureta
const PLANTAS_DO_DETALHE = ['copa', 'palmeira', 'moita', 'mata']; // na ordem do exporta_o_detalhe.py
const PALMEIRAS_DO_SHOPPING = [17430, 18420]; // m: ali os canteiros são de palmeira alta
const CASA = 15; //                 m da grade do plantio fora da rua
/** Chance de árvore em cada tipo de chão, e de que planta. */
const POR_TIPO = {
  mata: { chance: 0.95, planta: 'mata' }, mangue: { chance: 0.7, planta: 'mata' }, restinga: { chance: 0.45, planta: 'moita' },
  grama: { chance: 0.14, planta: 'copa' }, nada: { chance: 0.13, planta: 'copa' },
};

/**
 * Morro que na rua é mata fechada, diga o mapa o que disser: o do Itanhangá, atrás da ponte do metrô, e os do viaduto da Joatinga
 * até o túnel. Em metros do percurso, de que lado (0 são os dois) e de quanto a quanto da calçada.
 */
const MATAS = [{ de: 22900, ate: 23600, lado: -1, comeca: 150, acaba: 430 }, { de: 24040, ate: 24900, lado: 0, comeca: 0, acaba: 235 }];
const VIRA_MATA = ['nada', 'grama', 'restinga', 'mata', 'pedra'];
const JEITO_DA_MATA = { chance: 0.92, planta: 'mata' };

/** Árvores dos canteiros, do bairro e da mata, iguais toda vez que o pedaço nasce de novo. */
export function criarPlantio({ avenida, coisas, planicie, partes }, regiao, corte, sombraLarga, { densidade, temAgulha }) {
  const plantas = criarPlantas(sombraLarga);
  const doMapa = repartirArvoresDoMapa(coisas.arvores ?? [], corte.regua);
  const semArvore = [
    ...avenida.estacoes.map(({ de, ate }) => ({ de: de * avenida.passo - 12, ate: ate * avenida.passo + 12, tiras: ['meio-3'] })),
    ...avenida.cruzamentos.map(({ de, ate }) => ({ de: de * avenida.passo - 9, ate: ate * avenida.passo + 9, tiras: CANTEIROS })),
  ];

  function plantar({ de, ate, origem, numero }) {
    const sorteio = criarSorteio(numero + 1);
    const lugares = [...noCanteiro(de, ate, sorteio), ...forDaRua(de, ate, sorteio), ...arvoresDoMapa(de, ate, sorteio), ...plantasDoDetalhe(numero, sorteio)];
    const porPlanta = Map.groupBy(lugares, ({ planta }) => planta);
    return [...porPlanta].flatMap(([planta, daPlanta]) => {
      const locais = daPlanta.map((lugar) => ({ ...lugar, x: lugar.x - origem.x, y: lugar.y - origem.y, z: lugar.z - origem.z }));
      return ['perto', 'longe'].flatMap((versao) => repetir(plantas[planta][versao], locais).map((copias) => {
        copias.userData.versao = versao;
        copias.name = 'planta';
        return copias;
      }));
    });
  }

  function noCanteiro(de, ate, sorteio) {
    const lugares = [];
    CANTEIROS.forEach((nome) => {
      const tira = corte.tiras.find((candidata) => candidata.nome === nome);
      for (let s = de * avenida.passo + sorteio() * A_CADA; s < ate * avenida.passo; s += A_CADA * (0.75 + sorteio() * 0.6) / densidade) {
        const medidas = corte.medirTira(tira, s);
        const largura = medidas.direita - medidas.esquerda;
        const isOcupado = semArvore.some((trecho) => trecho.tiras.includes(nome) && s > trecho.de && s < trecho.ate);
        if (largura < CANTEIRO_LARGO || medidas.isCortada || isOcupado || corte.lerPonte(s) > 0.02) continue;
        const planta = escolherDoCanteiro(s, nome, sorteio);
        const d = medidas.esquerda + 1.4 + sorteio() * (largura - 2.8);
        if (!planta || temAgulha(s, d)) continue;
        const { x, y, z } = corte.regua.posicionar(s, d);
        lugares.push({ x, y: y + Math.min(medidas.altoNaEsquerda, medidas.altoNaDireita) - 0.1, z, planta, ...sortearPorte(planta, sorteio) });
      }
    });
    return lugares;
  }

  /** No Recreio, palmeira em grupo e bastante grama aberta; na Barra, copa fechada dos dois lados. */
  function escolherDoCanteiro(s, nome, sorteio) {
    const sorte = sorteio();
    if (s < FIM_DO_RECREIO) {
      const isGrupoDePalmeira = Math.sin(s * 0.021) + Math.sin(s * 0.0083) > 0.7;
      if (isGrupoDePalmeira && nome === 'meio-3') return sorte < 0.75 ? 'palmeira' : null;
      return sorte < 0.3 ? 'copa' : sorte < 0.36 ? 'palmeira' : sorte < 0.42 ? 'moita' : null;
    }
    if (s > PALMEIRAS_DO_SHOPPING[0] && s < PALMEIRAS_DO_SHOPPING[1] && nome !== 'meio-3') return sorte < 0.6 ? 'palmeira' : sorte < 0.78 ? 'copa' : null;
    if (sorte < 0.62) return 'copa';
    return sorte < 0.74 ? 'flamboyant' : sorte < 0.82 ? 'palmeira' : sorte < 0.88 ? 'moita' : null;
  }

  function forDaRua(de, ate, sorteio) {
    const lugares = [];
    for (let s = de * avenida.passo; s < ate * avenida.passo; s += CASA / Math.sqrt(densidade)) {
      if (corte.tunel[Math.round(s / avenida.passo)]) continue;
      const beiras = corte.medirBeiras(s);
      [-1, 1].forEach((lado) => {
        const beira = lado < 0 ? beiras.esquerda : beiras.direita;
        const comeca = corte.medirPlanicie(s) > 0 && corte.lerPonte(s) > 0.05 ? LONGE_DO_VIADUTO : 5;
        const mata = MATAS.find((uma) => s > uma.de && s < uma.ate && uma.lado !== -lado);
        for (let longe = comeca; longe < Math.max(FORA_ATE, mata?.acaba ?? 0); longe += CASA / Math.sqrt(densidade)) {
          const lugar = tentarFora(s + (sorteio() - 0.5) * CASA, beira + lado * (longe + sorteio() * CASA * 0.8), sorteio, mata && longe >= mata.comeca);
          if (lugar) lugares.push(lugar);
        }
      });
    }
    return lugares;
  }

  function tentarFora(s, d, sorteio, isMata) {
    const { x, z } = corte.regua.posicionar(s, d);
    const chao = corte.lerTipoDoChao(x, z, s);
    if (chao !== null && !['nada', 'grama'].includes(chao)) return null;
    const tipo = regiao.lerTipo(x, z);
    const { chance, planta } = (isMata && VIRA_MATA.includes(tipo) ? JEITO_DA_MATA : POR_TIPO[tipo]) ?? { chance: 0 };
    if (sorteio() > chance) return null;
    const y = corte.lerAlturaDeFora(x, z, s, d);
    if (y < 0.7) return null;
    const qual = planta === 'copa' && sorteio() < 0.2 ? 'palmeira' : planta;
    return { x, y: y - 0.1, z, planta: qual, ...sortearPorte(qual, sorteio) };
  }

  /** As plantas em volta da avenida na planície vêm prontas, uma a uma: x, z, qual e o tamanho em centésimos. */
  function plantasDoDetalhe(numero, sorteio) {
    return (partes.pegarPedaco(numero)?.plantas ?? []).map(([dx, dz, qual, tamanho]) => {
      const [x, z, planta] = [dx / 10, dz / 10, PLANTAS_DO_DETALHE[qual]];
      const porte = sortearPorte(planta, sorteio);
      return { x, y: corte.lerChao(planicie.de + 100) - 0.12, z, planta, ...porte, tamanho: porte.tamanho * (tamanho / 100) };
    });
  }

  function arvoresDoMapa(de, ate, sorteio) {
    const lugares = [];
    for (let i = de; i < ate; i += 1) {
      (doMapa.get(i) ?? []).forEach(({ x, z, s, d }) => {
        const naTira = corte.acharTira(s, d);
        const y = naTira ? corte.regua.amostrar(s).y + naTira.altura : corte.lerAlturaDeFora(x, z, s, d);
        lugares.push({ x, y: y - 0.1, z, planta: 'copa', ...sortearPorte('copa', sorteio) });
      });
    }
    return lugares;
  }

  return { plantar };
}

function sortearPorte(planta, sorteio) {
  const base = { palmeira: 0.85, moita: 0.7, mata: 0.9 }[planta] ?? 0.82;
  return { giro: sorteio() * Math.PI * 2, tamanho: base + sorteio() * 0.5, alto: 0.88 + sorteio() * 0.3, cor: sortearTom(sorteio) };
}

/** Um pouco mais amarela, mais escura ou mais fria: duas árvores vizinhas nunca são do mesmo verde. */
function sortearTom(sorteio) {
  const claro = 0.72 + sorteio() * 0.28;
  const [r, g, b] = [claro * (0.86 + sorteio() * 0.14), claro, claro * (0.7 + sorteio() * 0.25)].map((valor) => Math.round(valor * 255));
  return (r << 16) | (g << 8) | b;
}

/** As árvores marcadas uma a uma no mapa, guardadas pelo ponto do percurso em que caem. */
function repartirArvoresDoMapa(decimetros, regua) {
  const porPonto = new Map();
  for (let i = 0; i < decimetros.length; i += 2) {
    const [x, z] = [decimetros[i] / 10, decimetros[i + 1] / 10];
    const { indice, s, d } = regua.localizar(x, z);
    porPonto.set(indice, [...(porPonto.get(indice) ?? []), { x, z, s, d }]);
  }
  return porPonto;
}
