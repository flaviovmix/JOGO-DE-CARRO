import { Mesh } from 'three';
import { criarMontagem } from '../montagem.js';

const PASSO = 2; //              m
const DESCE_EM = 0.7; //         m: o tamanho da rampinha entre o canteiro e a pista
const ACIMA = 0.02;
const FOLGA_DA_PLANTA = 2.2; //  m
const CANTEIROS = ['meio-1', 'meio-2', 'meio-3', 'meio-4', 'meio-5'];

/** As agulhas: as pistinhas que ligam a central à lateral atravessando o canteiro de viés, no desenho do mapa. */
export function criarAgulhas({ planicie }, corte, materialDaRua) {
  const agulhas = planicie.agulhas.map(({ l, p }) => ({ meia: l / 20, pontos: Array.from({ length: p.length / 2 }, (_, i) => ({ s: p[i * 2] / 10, d: p[i * 2 + 1] / 10 })) }));
  const canteiros = corte.tiras.filter(({ nome }) => CANTEIROS.includes(nome));

  function montar({ de, ate, origem }) {
    const [comeco, fim] = [de * corte.regua.passo, ate * corte.regua.passo];
    const montagem = criarMontagem({ position: 3, normal: 3, faixa: 4, jeito: 2 });
    agulhas.forEach((agulha) => canteiros.forEach((canteiro) => cobrirCanteiro(montagem, agulha, canteiro, comeco, fim, origem)));
    if (montagem.isVazia()) return [];
    const malha = new Mesh(montagem.terminar(), materialDaRua);
    malha.receiveShadow = true;
    malha.renderOrder = 1;
    return [malha];
  }

  /** De dois em dois metros, o pedaço da agulha que cai em cima do canteiro, com uma rampinha de cada lado. */
  function cobrirCanteiro(montagem, agulha, canteiro, comeco, fim, origem) {
    const [primeiro, ultimo] = [Math.max(comeco, agulha.pontos[0].s), Math.min(fim, agulha.pontos.at(-1).s)];
    let anterior = null;
    for (let s = primeiro; s <= ultimo + 0.01; s += PASSO) {
      const fileira = porFileira(montagem, agulha, canteiro, s, origem);
      if (anterior && fileira) for (let k = 1; k < fileira.length; k += 1) montagem.quadro(anterior[k - 1], anterior[k], fileira[k - 1], fileira[k]);
      anterior = fileira;
    }
  }

  function porFileira(montagem, { meia, pontos }, canteiro, s, origem) {
    const { d, abre } = acharNoMetro(pontos, s);
    const medidas = corte.medirTira(canteiro, s);
    const [de, ate] = [d - meia * abre, d + meia * abre];
    if (ate < medidas.esquerda - DESCE_EM || de > medidas.direita + DESCE_EM || medidas.direita - medidas.esquerda < 0.6 || medidas.isCortada) return null;
    const prender = (valor, menor, maior) => Math.max(menor, Math.min(maior, valor));
    const bordas = [prender(de, medidas.esquerda - DESCE_EM, medidas.direita + DESCE_EM), prender(de, medidas.esquerda, medidas.direita), prender(ate, medidas.esquerda, medidas.direita), prender(ate, medidas.esquerda - DESCE_EM, medidas.direita + DESCE_EM)];
    return bordas.map((borda) => {
      const { x, y, z } = corte.regua.posicionar(s, borda);
      return montagem.ponto([x - origem.x, y + medirAltura(medidas, borda) + ACIMA - origem.y, z - origem.z], [0, 1, 0], [borda - de, ate - de, s, 1], [0, 0]);
    });
  }

  /** Alguma agulha passa aqui? É pra árvore e poste não nascerem no meio dela. */
  function temAgulha(s, d) {
    return agulhas.some(({ meia, pontos }) => s > pontos[0].s && s < pontos.at(-1).s && Math.abs(acharNoMetro(pontos, s).d - d) < meia + FOLGA_DA_PLANTA);
  }

  return { montar, temAgulha };
}

/** O topo do canteiro lá dentro; do lado de fora, a pista, 15 cm mais baixa. */
function medirAltura({ esquerda, direita, altoNaEsquerda, altoNaDireita, sobeNaEsquerda, sobeNaDireita }, d) {
  if (d < esquerda - 0.01) return altoNaEsquerda - sobeNaEsquerda;
  if (d > direita + 0.01) return altoNaDireita - sobeNaDireita;
  return altoNaEsquerda + ((altoNaDireita - altoNaEsquerda) * (d - esquerda)) / (direita - esquerda);
}

/** O lado da agulha num metro do percurso, e quanto ela abre por estar de viés. */
function acharNoMetro(pontos, s) {
  let i = 1;
  while (i < pontos.length - 1 && pontos[i].s < s) i += 1;
  const [a, b] = [pontos[i - 1], pontos[i]];
  const tamanho = Math.max(0.01, b.s - a.s);
  const inclina = (b.d - a.d) / tamanho;
  return { d: a.d + inclina * (s - a.s), abre: Math.min(1.5, Math.hypot(1, inclina)) };
}
