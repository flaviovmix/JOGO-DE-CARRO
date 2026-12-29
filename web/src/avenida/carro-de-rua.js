import { BoxGeometry, BufferAttribute, BufferGeometry, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { vestirDeSol } from '../ceu/material-com-sol.js';

/**
 * Os carros comuns da avenida (parados e no trânsito): hatch, sedã e jipinho urbano, de desenho próprio, sem marca. Cada
 * modelo é uma malha só; `tinge` diz o que leva a cor do carro e o que fica da cor da peça (vidro, pneu, lanterna).
 * Frente no -z, medidas em metros.
 */
const PECA = {
  lataria: { cor: [1, 1, 1], aspereza: 0.28, metal: 0.18, tinge: 1 }, vidro: { cor: [0.018, 0.024, 0.028], aspereza: 0.08, metal: 0.25, tinge: 0 }, preto: { cor: [0.02, 0.02, 0.021], aspereza: 0.75, metal: 0, tinge: 0 },
  pneu: { cor: [0.013, 0.013, 0.014], aspereza: 0.9, metal: 0, tinge: 0 }, roda: { cor: [0.42, 0.43, 0.45], aspereza: 0.35, metal: 0.6, tinge: 0 }, farol: { cor: [0.72, 0.75, 0.78], aspereza: 0.12, metal: 0.35, tinge: 0 },
  lanterna: { cor: [0.42, 0.012, 0.012], aspereza: 0.2, metal: 0.05, tinge: 0 }, placa: { cor: [0.78, 0.79, 0.8], aspereza: 0.5, metal: 0, tinge: 0 }, cromado: { cor: [0.55, 0.56, 0.58], aspereza: 0.22, metal: 0.8, tinge: 0 },
};

/** `corpo`: fatias [z, meia largura, y de baixo, y de cima]. `cabine`: linha dos vidros (embaixo) e do teto (em cima), [z, meia largura]. */
const MODELOS = [
  { // hatch
    corpo: [[-1.99, 0.58, 0.38, 0.6], [-1.95, 0.72, 0.27, 0.68], [-1.8, 0.81, 0.2, 0.76], [-1.35, 0.855, 0.18, 0.85], [-0.9, 0.86, 0.18, 0.94], [0.2, 0.865, 0.18, 0.97], [1.3, 0.86, 0.19, 0.99], [1.78, 0.82, 0.23, 0.98], [1.95, 0.74, 0.3, 0.9], [1.99, 0.62, 0.38, 0.72]],
    cabine: { base: 0.95, teto: 1.47, embaixo: { frente: -1.02, tras: 1.88, meia: 0.79 }, emCima: { frente: -0.2, tras: 1.42, meia: 0.58 } }, rodas: [-1.27, 1.25], colunas: [0.32, 1.22],
  },
  { // sedã
    corpo: [[-2.2, 0.58, 0.38, 0.6], [-2.15, 0.73, 0.27, 0.68], [-1.98, 0.82, 0.2, 0.75], [-1.45, 0.865, 0.18, 0.84], [-0.95, 0.87, 0.18, 0.93], [0.2, 0.875, 0.18, 0.96], [1.4, 0.87, 0.19, 0.99], [1.95, 0.84, 0.22, 0.99], [2.17, 0.75, 0.3, 0.92], [2.22, 0.62, 0.38, 0.74]],
    cabine: { base: 0.94, teto: 1.43, embaixo: { frente: -1.08, tras: 1.62, meia: 0.8 }, emCima: { frente: -0.18, tras: 0.98, meia: 0.58 } }, rodas: [-1.36, 1.34], colunas: [0.3, 1.06],
  },
  { // jipinho urbano
    corpo: [[-2.1, 0.62, 0.44, 0.74], [-2.05, 0.77, 0.32, 0.84], [-1.88, 0.86, 0.26, 0.92], [-1.35, 0.9, 0.24, 0.99], [-0.95, 0.9, 0.24, 1.06], [0.2, 0.905, 0.24, 1.09], [1.4, 0.9, 0.25, 1.11], [1.9, 0.87, 0.29, 1.1], [2.07, 0.79, 0.36, 1.02], [2.11, 0.66, 0.44, 0.84]],
    cabine: { base: 1.06, teto: 1.63, embaixo: { frente: -1.0, tras: 1.98, meia: 0.83 }, emCima: { frente: -0.3, tras: 1.62, meia: 0.65 } }, rodas: [-1.31, 1.29], colunas: [0.3, 1.24], isAlto: true,
  },
];

/** A frota: os modelos com três detalhes (perto, longe e caixas), o material de todos e o das luzes acesas. */
export function criarFrota(sombraLarga, clima) {
  const material = vestirDeSol(new MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.1 }), sombraLarga, {
    nome: 'carro-de-rua',
    declaraNoVertice: 'attribute vec3 corDaPeca;\nattribute vec3 jeitoDaPeca;\nvarying vec3 vCorDaPeca;\nvarying vec3 vJeitoDaPeca;',
    vertice: [['#include <begin_vertex>', '#include <begin_vertex>\nvCorDaPeca = corDaPeca;\nvJeitoDaPeca = jeitoDaPeca;']],
    declaraNoFragmento: 'varying vec3 vCorDaPeca;\nvarying vec3 vJeitoDaPeca;',
    fragmento: [
      ['#include <color_fragment>', 'vec3 tintaDoCarro = vec3(0.8);\n#if defined(USE_COLOR) || defined(USE_COLOR_ALPHA) || defined(USE_INSTANCING_COLOR)\ntintaDoCarro = vColor.rgb;\n#endif\ndiffuseColor.rgb = mix(vCorDaPeca, vCorDaPeca * tintaDoCarro, vJeitoDaPeca.z);'],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor = vJeitoDaPeca.x;'],
      ['#include <metalnessmap_fragment>', 'float metalnessFactor = vJeitoDaPeca.y;'],
    ],
  });
  const luzes = new MeshBasicMaterial({ vertexColors: true });
  clima.seguir(({ farol }) => luzes.color.setScalar(farol > 0 ? 7 : 0.75));
  return { material, materialDasLuzes: luzes, modelos: MODELOS.map((modelo) => ({ perto: fazerCarro(modelo, true), longe: fazerCarro(modelo, false), caixas: fazerCarroDeCaixas(), luzes: fazerLuzes(modelo) })) };
}

function criarBancada() {
  const [posicoes, normais, cores, jeitos, indices] = [[], [], [], [], []];

  function ponto([x, y, z], normal, { cor, aspereza, metal, tinge }) {
    posicoes.push(x, y, z);
    normais.push(...normal);
    cores.push(...cor);
    jeitos.push(aspereza, metal, tinge);
    return posicoes.length / 3 - 1;
  }

  /** Quatro cantos em volta (a, b, c, d), com a face virada pra fora do carro. */
  function face(cantos, peca, praFora = null) {
    const [a, b, c] = cantos;
    let normal = normalizar(cruzar(tirar(b, a), tirar(c, a)));
    const deFora = praFora ?? [a[0] + c[0], 0, 0];
    const isAoContrario = normal[0] * deFora[0] + normal[1] * deFora[1] + normal[2] * deFora[2] < 0;
    if (isAoContrario) normal = normal.map((valor) => -valor);
    const [p, q, r, s] = cantos.map((canto) => ponto(canto, normal, peca));
    indices.push(...(isAoContrario ? [p, r, q, p, s, r] : [p, q, r, p, r, s]));
  }

  function caixa([largura, altura, fundo], [x, y, z], peca) {
    const { attributes, index } = new BoxGeometry(largura, altura, fundo).translate(x, y, z);
    const primeiro = posicoes.length / 3;
    for (let i = 0; i < attributes.position.count; i += 1) ponto([attributes.position.getX(i), attributes.position.getY(i), attributes.position.getZ(i)], [attributes.normal.getX(i), attributes.normal.getY(i), attributes.normal.getZ(i)], peca);
    for (let i = 0; i < index.count; i += 1) indices.push(primeiro + index.getX(i));
  }

  /** Disco em pé na lateral do carro (roda, vão da roda), cortado em `maisBaixo`. */
  function disco(x, y, z, raio, lados, peca, maisBaixo = 0.015) {
    const praFora = [Math.sign(x), 0, 0];
    const meio = ponto([x, y, z], praFora, peca);
    const beira = Array.from({ length: lados }, (_, i) => { const angulo = (i / lados) * Math.PI * 2; return ponto([x, Math.max(maisBaixo, y + Math.sin(angulo) * raio), z + Math.cos(angulo) * raio], praFora, peca); });
    beira.forEach((p, i) => { const q = beira[(i + 1) % lados]; indices.push(...(x > 0 ? [meio, q, p] : [meio, p, q])); });
  }

  /** A banda do pneu: o cano deitado entre a face de fora e a de dentro. */
  function rolo(xDeDentro, xDeFora, y, z, raio, lados, peca) {
    for (let i = 0; i < lados; i += 1) {
      const [a, b] = [i, i + 1].map((k) => (k / lados) * Math.PI * 2);
      const em = (x, angulo) => [x, Math.max(0.01, y + Math.sin(angulo) * raio), z + Math.cos(angulo) * raio];
      const meio = (a + b) / 2;
      face([em(xDeDentro, a), em(xDeFora, a), em(xDeFora, b), em(xDeDentro, b)], peca, [0, Math.sin(meio), Math.cos(meio)]);
    }
  }

  function terminar() {
    const geometria = new BufferGeometry();
    [['position', posicoes], ['normal', normais], ['corDaPeca', cores], ['jeitoDaPeca', jeitos]].forEach(([nome, lista]) => geometria.setAttribute(nome, new BufferAttribute(new Float32Array(lista), 3)));
    geometria.setIndex(indices);
    return geometria;
  }

  return { ponto, face, caixa, disco, rolo, terminar, indices };
}

function fazerCarro(modelo, isPerto) {
  const bancada = criarBancada();
  moldarCorpo(bancada, modelo, isPerto);
  montarCabine(bancada, modelo, isPerto);
  porRodas(bancada, modelo, isPerto);
  porFrenteETraseira(bancada, modelo, isPerto);
  if (isPerto) porMiudezas(bancada, modelo);
  return bancada.terminar();
}

/** A lataria de baixo: as fatias ligadas, com a luz correndo lisa de uma pra outra. */
function moldarCorpo(bancada, { corpo }, isPerto) {
  const fatias = isPerto ? corpo : corpo.filter((_, i) => [0, 1, 3, 5, 7, 9].includes(i));
  const secao = (largura, baixo, cima) => {
    const meio = baixo + (cima - baixo) * 0.55;
    const metade = [[0.0, baixo], [0.84, baixo], [0.97, baixo + 0.1], [1.0, meio], [0.965, cima - 0.07], [0.84, cima - 0.004], [0.4, cima + 0.018]];
    return [...metade.map(([x, y]) => [x * largura, y]), ...metade.slice(1).reverse().map(([x, y]) => [-x * largura, y])];
  };
  const aneis = fatias.map(([z, largura, baixo, cima]) => secao(largura, baixo, cima).map(([x, y]) => [x, y, z]));
  const quantos = aneis[0].length;
  const numeros = aneis.map((anel, i) => anel.map((p, k) => {
    const [antes, depois] = [aneis[Math.max(0, i - 1)][k], aneis[Math.min(aneis.length - 1, i + 1)][k]];
    const normal = normalizar(cruzar(tirar(depois, antes), tirar(anel[(k + 1) % quantos], anel[(k + quantos - 1) % quantos])));
    // Nas duas pontas a lataria já olha pra frente (ou pra trás).
    const praPonta = i === 0 ? -1.2 : i === aneis.length - 1 ? 1.2 : 0;
    return bancada.ponto(p, normalizar([normal[0] * -1, normal[1] * -1, normal[2] * -1 + praPonta]), PECA.lataria);
  }));
  for (let i = 1; i < numeros.length; i += 1) for (let k = 0; k < quantos; k += 1) {
    const proximo = (k + 1) % quantos;
    bancada.indices.push(numeros[i - 1][k], numeros[i - 1][proximo], numeros[i][k], numeros[i - 1][proximo], numeros[i][proximo], numeros[i][k]);
  }
  [[aneis[0], -1], [aneis.at(-1), 1]].forEach(([anel, lado]) => fecharPonta(bancada, anel, lado));
}

function fecharPonta(bancada, anel, lado) {
  const normal = [0, 0, lado];
  const meio = bancada.ponto([0, (anel[0][1] + anel[6][1]) / 2, anel[0][2]], normal, PECA.lataria);
  const beira = anel.map((p) => bancada.ponto(p, normal, PECA.lataria));
  beira.forEach((p, i) => { const q = beira[(i + 1) % beira.length]; bancada.indices.push(...(lado > 0 ? [meio, p, q] : [meio, q, p])); });
}

/** A cabine: colunas e teto pintados, e os vidros um dedo pra fora deles. */
function montarCabine(bancada, { cabine: { base, teto, embaixo, emCima }, colunas }, isPerto) {
  const pe = { frente: [embaixo.meia - 0.07, base - 0.03, embaixo.frente], ladoDaFrente: [embaixo.meia, base, embaixo.frente + 0.16], ladoDeTras: [embaixo.meia, base + 0.02, embaixo.tras - 0.28], tras: [embaixo.meia - 0.1, base + 0.03, embaixo.tras] };
  const alto = { frente: [emCima.meia - 0.06, teto - 0.03, emCima.frente], ladoDaFrente: [emCima.meia, teto - 0.02, emCima.frente + 0.14], ladoDeTras: [emCima.meia, teto - 0.02, emCima.tras - 0.14], tras: [emCima.meia - 0.06, teto - 0.04, emCima.tras] };
  const doOutroLado = ([x, y, z]) => [-x, y, z];
  const { lataria, vidro, preto } = PECA;
  const pano = (a, b, c, d, peca, praFora) => { bancada.face([a, b, c, d], peca, praFora); bancada.face([a, b, c, d].map(doOutroLado), peca, [-praFora[0], praFora[1], praFora[2]]); };
  bancada.face([doOutroLado(pe.frente), pe.frente, alto.frente, doOutroLado(alto.frente)], lataria, [0, 0.4, -1]);
  bancada.face([doOutroLado(pe.tras), pe.tras, alto.tras, doOutroLado(alto.tras)], lataria, [0, 0.4, 1]);
  pano(pe.frente, pe.ladoDaFrente, alto.ladoDaFrente, alto.frente, lataria, [1, 0, -0.6]);
  pano(pe.ladoDaFrente, pe.ladoDeTras, alto.ladoDeTras, alto.ladoDaFrente, lataria, [1, 0.3, 0]);
  pano(pe.ladoDeTras, pe.tras, alto.tras, alto.ladoDeTras, lataria, [1, 0, 0.6]);
  // O teto, um pouco abaulado.
  const cume = (z) => [0, teto + 0.03, z];
  pano(alto.frente, alto.ladoDaFrente, cume(alto.ladoDaFrente[2]), cume(alto.frente[2]), lataria, [0, 1, 0]);
  pano(alto.ladoDaFrente, alto.ladoDeTras, cume(alto.ladoDeTras[2]), cume(alto.ladoDaFrente[2]), lataria, [0, 1, 0]);
  pano(alto.ladoDeTras, alto.tras, cume(alto.tras[2]), cume(alto.ladoDeTras[2]), lataria, [0, 1, 0]);
  // Vidros: para-brisa, traseiro e a fileira do lado, com a coluna preta entre as portas.
  const misturar = (a, b, f) => a.map((valor, i) => valor + (b[i] - valor) * f);
  const saltar = ([x, y, z], [nx, ny, nz]) => [x + nx * 0.008, y + ny * 0.008, z + nz * 0.008];
  const vidroInteiro = (peDaBeira, altoDaBeira, normal) => bancada.face([doOutroLado(misturar(peDaBeira, altoDaBeira, 0.08)), misturar(peDaBeira, altoDaBeira, 0.08), misturar(peDaBeira, altoDaBeira, 0.93), doOutroLado(misturar(peDaBeira, altoDaBeira, 0.93))].map((canto) => saltar([canto[0] * 0.96, canto[1], canto[2]], normal)), vidro, normal);
  vidroInteiro(pe.frente, alto.frente, [0, 0.6, -0.8]);
  vidroInteiro(pe.tras, alto.tras, [0, 0.5, 0.86]);
  const noLado = (z, f) => {
    const [zPe, zAlto] = [[pe.ladoDaFrente[2], pe.ladoDeTras[2]], [alto.ladoDaFrente[2], alto.ladoDeTras[2]]];
    const embaixoDaqui = misturar(pe.ladoDaFrente, pe.ladoDeTras, (z - zPe[0]) / (zPe[1] - zPe[0]));
    const emCimaDaqui = misturar(alto.ladoDaFrente, alto.ladoDeTras, Math.max(0, Math.min(1, (z - zAlto[0]) / (zAlto[1] - zAlto[0]))));
    return misturar(embaixoDaqui, emCimaDaqui, f);
  };
  const divisas = [pe.ladoDaFrente[2] + 0.05, ...(isPerto ? colunas : []), pe.ladoDeTras[2] - 0.05].filter((z) => z <= pe.ladoDeTras[2] - 0.04);
  const deFora = [0.93, 0.36, 0];
  divisas.slice(1).forEach((ate, i) => {
    const de = divisas[i] + (i ? 0.035 : 0);
    pano(...[noLado(de, 0.1), noLado(ate - 0.035, 0.1), noLado(ate - 0.035, 0.9), noLado(de, 0.9)].map((canto) => saltar(canto, deFora)), vidro, deFora);
    if (isPerto && i) pano(...[noLado(de - 0.075, 0.08), noLado(de + 0.005, 0.08), noLado(de + 0.005, 0.92), noLado(de - 0.075, 0.92)].map((canto) => saltar(canto, deFora)), preto, deFora);
  });
}

function porRodas(bancada, { rodas, corpo, isAlto }, isPerto) {
  const meia = Math.max(...corpo.map(([, largura]) => largura));
  const raio = isAlto ? 0.35 : 0.315;
  const lados = isPerto ? 20 : 10;
  [-1, 1].forEach((lado) => rodas.forEach((z) => {
    bancada.disco(lado * (meia + 0.002), raio + 0.02, z, raio + 0.055, lados, PECA.preto, isAlto ? 0.3 : 0.24); // o vão acaba onde acaba a lataria
    bancada.disco(lado * (meia + 0.012), raio, z, raio, lados, PECA.pneu);
    bancada.disco(lado * (meia + 0.018), raio, z, raio * 0.66, lados, PECA.roda);
    if (!isPerto) return;
    // Entre os raios da roda, o escuro do freio.
    for (let i = 0; i < 5; i += 1) { const angulo = (i / 5) * Math.PI * 2 + 0.3; bancada.disco(lado * (meia + 0.022), raio + Math.sin(angulo) * raio * 0.4, z + Math.cos(angulo) * raio * 0.4, raio * 0.15, 7, PECA.preto); }
    bancada.rolo(lado * (meia - 0.2), lado * (meia + 0.012), raio, z, raio, 14, PECA.pneu);
  }));
}

/** Faróis, grade, lanternas, placas e a faixa preta do para-choque. */
function porFrenteETraseira(bancada, { corpo, isAlto }, isPerto) {
  const [frente, tras] = [corpo[0][0], corpo.at(-1)[0]];
  const sobe = isAlto ? 0.14 : 0;
  [-1, 1].forEach((lado) => {
    bancada.caixa([0.3, 0.12, 0.1], [lado * 0.47, 0.655 + sobe, frente + 0.035], PECA.farol);
    bancada.caixa([0.2, isAlto ? 0.22 : 0.15, 0.1], [lado * 0.53, 0.78 + sobe, tras - 0.04], PECA.lanterna);
  });
  bancada.caixa([0.6, 0.1, 0.06], [0, 0.62 + sobe, frente - 0.005], PECA.preto);
  bancada.caixa([1.0, 0.13, 0.08], [0, 0.4 + sobe, frente + 0.01], PECA.preto);
  bancada.caixa([1.1, 0.12, 0.08], [0, 0.4 + sobe, tras - 0.01], PECA.preto);
  if (!isPerto) return;
  bancada.caixa([0.4, 0.13, 0.02], [0, 0.48 + sobe, frente - 0.03], PECA.placa);
  bancada.caixa([0.4, 0.13, 0.02], [0, 0.68 + sobe, tras + 0.004], PECA.placa);
  bancada.caixa([0.12, 0.05, 0.03], [0, 0.72 + sobe, frente - 0.012], PECA.cromado);
}

/** Retrovisor, maçaneta, a risca das portas e, no jipinho, a borracha e o rack do teto. */
function porMiudezas(bancada, { corpo, cabine: { base, teto, embaixo, emCima }, colunas, isAlto }) {
  const meia = Math.max(...corpo.map(([, largura]) => largura));
  [-1, 1].forEach((lado) => {
    bancada.caixa([0.2, 0.12, 0.09], [lado * (embaixo.meia + 0.09), base + 0.07, embaixo.frente + 0.32], PECA.lataria);
    [embaixo.frente + 0.24, ...colunas].forEach((z, i) => {
      bancada.caixa([0.006, base - 0.34, 0.012], [lado * (meia - 0.002), (base + 0.22) / 2 + 0.02, z], PECA.preto);
      if (i > 0) bancada.caixa([0.025, 0.03, 0.17], [lado * (meia - 0.012), base - 0.12, z - 0.16], PECA.lataria);
    });
    bancada.caixa([0.012, isAlto ? 0.16 : 0.07, 1.9], [lado * (meia - 0.008), isAlto ? 0.34 : 0.24, 0], PECA.preto);
    if (isAlto) bancada.caixa([0.04, 0.05, emCima.tras - emCima.frente - 0.4], [lado * (emCima.meia - 0.03), teto + 0.04, (emCima.tras + emCima.frente) / 2], PECA.cromado);
  });
}

function fazerCarroDeCaixas() {
  const bancada = criarBancada();
  bancada.caixa([1.7, 0.6, 4.05], [0, 0.62, 0], PECA.lataria);
  bancada.caixa([1.35, 0.46, 2.2], [0, 1.14, 0.35], PECA.vidro);
  return bancada.terminar();
}

/** Farol e lanterna acesos, pra quem está andando: por cima dos apagados. */
function fazerLuzes({ corpo, isAlto }) {
  const [frente, tras, sobe] = [corpo[0][0], corpo.at(-1)[0], isAlto ? 0.14 : 0];
  const pecas = [-1, 1].flatMap((lado) => [[[0.26, 0.08, 0.02], [lado * 0.47, 0.655 + sobe, frente - 0.02], [1, 0.97, 0.9]], [[0.17, 0.11, 0.02], [lado * 0.53, 0.78 + sobe, tras + 0.014], [0.75, 0.03, 0.03]]]);
  const caixas = pecas.map(([medidas, [x, y, z], cor]) => ({ geometria: new BoxGeometry(...medidas).translate(x, y, z).toNonIndexed(), cor }));
  const geometria = new BufferGeometry();
  geometria.setAttribute('position', new BufferAttribute(new Float32Array(caixas.flatMap((uma) => [...uma.geometria.attributes.position.array])), 3));
  geometria.setAttribute('color', new BufferAttribute(new Float32Array(caixas.flatMap(({ geometria: uma, cor }) => Array.from({ length: uma.attributes.position.count }, () => cor).flat())), 3));
  return geometria;
}

function tirar(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cruzar(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function normalizar(v) {
  const tamanho = Math.hypot(...v) || 1;
  return v.map((valor) => valor / tamanho);
}
