import { Mesh, ShapeUtils } from 'three';
import { mostrarNoReflexo } from '../../imagem/espelho.js';
import { emMetros } from '../coisas-do-mapa.js';
import { erguerPredio } from './fachadas.js';
import { criarLetreiros } from './letreiros.js';
import { erguerAlvorada, LETREIROS_DA_ALVORADA } from './marcos/alvorada.js';
import { erguerParteDoShopping, LETREIROS_DO_SHOPPING, porFrenteDoShopping } from './marcos/barrashopping.js';
import { erguerCidadeDasArtes, erguerRampa, LETREIROS_DA_CIDADE_DAS_ARTES } from './marcos/cidade-das-artes.js';
import { enfeitar, LETREIROS_DOS_DETALHES, SOLTOS } from './marcos/detalhes.js';
import { erguerNewYork, LETREIROS_DO_NEW_YORK } from './marcos/new-york.js';
import { erguerPosto, LETREIROS_DOS_POSTOS } from './marcos/postos.js';
import { erguerParteDoVillage, LETREIROS_DO_VILLAGE } from './marcos/village-mall.js';
import { criarObra } from './obra.js';
import { acharReceita, fazerPlacaDeLoja, RECEITAS } from './receitas.js';
import { TINTAS as T } from './tintas.js';
import { assentarGuias, erguerVaos } from './viadutos.js';

const NEW_YORK = 'w33194808';
const TETO_DO_NEW_YORK = 'w1036389447';
const CIDADE_DAS_ARTES = 'w165087587';
const TETOS_DA_ALVORADA = ['r19572116-0', 'w479553651', 'w1427529140', 'w543989320'];
const PREDIOS_POR_ETAPA = 5;
/** O que é erguido inteiro num lugar só, no metro dele do percurso. */
const INTEIROS = [
  { s: 16750, erguer: (obra, prancheta, noMundo) => erguerAlvorada(obra, prancheta, noMundo) },
  { s: 17640, erguer: (obra, prancheta, noMundo) => porFrenteDoShopping(obra, prancheta, noMundo) },
];

/** Tudo o que é erguido peça por peça em volta da avenida: prédios, marcos, viadutos, guias, passarelas e letreiros. */
export function criarConstrucoes(dados, corte, nivel, material, sombraLarga, clima) {
  const { planicie, partes } = dados;
  const letreiros = criarLetreiros([
    ...Object.values(RECEITAS).flatMap((receita) => receita.letreiros ?? []), ...LETREIROS_DO_SHOPPING, ...LETREIROS_DO_NEW_YORK, ...LETREIROS_DO_VILLAGE,
    ...LETREIROS_DA_CIDADE_DAS_ARTES, ...LETREIROS_DA_ALVORADA, ...LETREIROS_DOS_POSTOS, ...LETREIROS_DOS_DETALHES,
    ...planicie.nomes.map(fazerPlacaDeLoja),
  ], sombraLarga, clima);
  const noMundo = (s, d) => { const { x, z } = corte.regua.posicionar(s, d); return emMetros([x * 10, z * 10])[0]; };

  /** Um pedaço de cada vez, devolvendo a mão entre uma etapa e outra: erguer o shopping inteiro travaria o quadro. */
  function* montar({ de, ate, numero, origem }) {
    const passo = corte.regua.passo;
    const [comeco, fim] = [de * passo, ate * passo];
    const { predios = [], guias = [], passarelas = [] } = partes.pegarPedaco(numero) ?? {};
    const prancheta = letreiros.abrirPrancheta(origem, nivel);
    const soltos = [...INTEIROS, ...SOLTOS].filter(({ s }) => s >= comeco && s < fim);
    yield* emEtapas(1, [0], (obra) => { assentarGuias(obra, guias); erguerVaos(obra, dados, corte, nivel, { de: comeco, ate: fim }); });
    yield* emEtapas(PREDIOS_POR_ETAPA, predios, (obra, predio) => erguerUm(obra, prancheta, predio));
    yield* emEtapas(3, soltos, (obra, { erguer }) => erguer(obra, prancheta, noMundo));
    yield* emEtapas(4, passarelas, (obra, passarela) => erguerPassarela(obra, corte, passarela));
    yield prancheta.terminar();

    function* emEtapas(porVez, lista, fazer) {
      for (let i = 0; i < lista.length; i += porVez) {
        const obra = criarObra(origem, nivel);
        lista.slice(i, i + porVez).forEach((coisa) => fazer(obra, coisa));
        yield obra.montagem.isVazia() ? null : fecharObra(obra);
      }
    }
  }

  function fecharObra(obra) {
    const malha = new Mesh(obra.montagem.terminar(), material);
    malha.receiveShadow = true;
    malha.castShadow = true;
    malha.name = 'obra';
    malha.userData.nivel = nivel;
    return mostrarNoReflexo(malha);
  }

  function erguerUm(obra, prancheta, predio) {
    const contorno = emMetros(predio.c);
    if (predio.i === NEW_YORK) { erguerNewYork(obra, prancheta, contorno, corte, noMundo); return; }
    if (predio.i === CIDADE_DAS_ARTES) { erguerCidadeDasArtes(obra, prancheta, contorno); return; }
    if (predio.i === TETO_DO_NEW_YORK || TETOS_DA_ALVORADA.includes(predio.i)) return; // entram junto com o marco deles
    if (erguerParteDoShopping(obra, prancheta, predio, contorno) || erguerParteDoVillage(obra, prancheta, predio, contorno) || erguerPosto(obra, prancheta, predio, contorno, noMundo, corte)) return;
    if (['roof', 'carport'].includes(predio.t)) { erguerTelheiro(obra, contorno); return; }
    const receita = acharReceita(predio, Math.abs(ShapeUtils.area(contorno)));
    const faces = erguerPredio(obra, contorno, predio.d, receita);
    enfeitar(obra, faces, contorno, receita);
    if (receita.letreiros) pregarNomes(prancheta, faces, receita.letreiros);
    else pregarLojas(prancheta, faces, predio, receita);
  }

  return { montar, material: letreiros.material };
}

/** Os nomes vão na parede da frente mais larga em que cabem. */
function pregarNomes(prancheta, faces, nomes) {
  const daFrente = faces.filter(({ isDaFrente }) => isDaFrente).sort((a, b) => b.largura - a.largura);
  nomes.forEach((nome) => {
    const face = daFrente.find(({ largura }) => largura > nome.largo * 0.8) ?? daFrente[0];
    if (face) prancheta.pregar(nome, face, face.largura / 2, nome.y, nome.salto ?? 0.42);
  });
}

/** Quem não tem receita própria leva o nome que o mapa dá: as lojas em fila na faixa da vitrine e o do prédio lá em cima. */
function pregarLojas(prancheta, faces, { n: nome, l: lojas = [] }, { altura }) {
  const frente = faces.filter(({ isDaFrente }) => isDaFrente).sort((a, b) => b.largura - a.largura)[0];
  if (!frente || frente.largura < 5) return;
  const doPredio = nome ? fazerPlacaDeLoja(nome) : null;
  const isAlto = altura > 9.5;
  const emFila = [...new Set([...(isAlto || !nome ? [] : [nome]), ...lojas])].slice(0, Math.max(1, Math.floor(frente.largura / 9)));
  emFila.forEach((loja, i) => {
    const placa = fazerPlacaDeLoja(loja);
    prancheta.pregar(placa, frente, (frente.largura * (i + 0.5)) / emFila.length, Math.min(4.35, altura - 0.7), 0.42);
  });
  if (doPredio && isAlto) prancheta.pregar(doPredio, frente, frente.largura / 2, altura - 1.5, 0.42);
}

/** Telheiro simples: laje fina em quatro pés. */
function erguerTelheiro(obra, contorno) {
  obra.prisma(contorno, 3.4, 3.62, T.metalBranco, { fundo: T.branquinho });
  contorno.slice(0, 8).forEach(({ x, y: z }) => obra.cilindro({ x, z, altura: 3.4, raio: 0.1, lados: 7 }, T.metalClaro));
}

/** As passarelas do mapa: na Cidade das Artes são rampas de concreto; no shopping e na Alvorada, tabuleiro coberto. */
function erguerPassarela(obra, corte, { p, e: isEscada }) {
  const pontos = emMetros(p);
  const meio = pontos[pontos.length >> 1];
  const { s, d } = corte.regua.localizar(meio.x, meio.y);
  if (isEscada || pontos.length < 2) return;
  if (s > 16550 && s < 16960 && d < -50 && d > -230) { if (pontos.length > 4) erguerRampa(obra, pontos); return; }
  if (s > 18190 && s < 18340) return; // as pontes do espelho d'água do Village Mall são rentes ao chão
  const isDoShopping = s > 17780 && s < 18080 && d < -180;
  if (isDoShopping || (s > 16480 && s < 17060 && d > 60)) erguerCoberta(obra, pontos, isDoShopping ? 5.6 : 5.9);
}

/** Tabuleiro com guarda-corpo, colunas e teto claro. */
function erguerCoberta(obra, pontos, altura) {
  pontos.slice(1).forEach((b, i) => {
    const a = pontos[i];
    const comprimento = a.distanceTo(b);
    if (comprimento < 0.4) return;
    const meio = a.clone().lerp(b, 0.5);
    const rumo = Math.atan2(b.y - a.y, b.x - a.x);
    const lado = b.clone().sub(a).normalize();
    obra.caixa({ x: meio.x, z: meio.y, y: altura - 0.45, largura: comprimento + 0.6, altura: 0.45, fundura: 3, rumo }, T.concreto);
    obra.caixa({ x: meio.x, z: meio.y, y: altura + 2.7, largura: comprimento + 1, altura: 0.16, fundura: 3.5, rumo }, T.metalBranco);
    [-1.4, 1.4].forEach((v) => {
      const beira = (ponto, alto) => [ponto.x - lado.y * v, altura + alto, ponto.y + lado.x * v];
      [0.55, 1.1].forEach((alto) => obra.barra(beira(a, alto), beira(b, alto), 0.06, T.metalClaro));
      const quantos = Math.max(1, Math.round(comprimento / 5));
      for (let k = 0; k <= quantos; k += 1) { const ponto = a.clone().lerp(b, k / quantos); obra.barra(beira(ponto, 0), beira(ponto, 2.7), 0.1, T.metalClaro); }
    });
    if (comprimento > 6) obra.cilindro({ x: a.x, z: a.y, altura: altura - 0.45, raio: 0.35 }, T.concreto);
  });
}
