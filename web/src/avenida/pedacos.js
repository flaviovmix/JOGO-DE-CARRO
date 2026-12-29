import { Group } from 'three';
import { NO_REFLEXO } from '../imagem/espelho.js';

const PONTOS_POR_PEDACO = 120; //         240 m de avenida
const ORCAMENTO = 3.2; //                 ms por quadro montando pedaço novo
const SEM_MULTIDAO = 0.08; //          a parte das cópias que sobra com a multidão desligada
const PLANTA_CHEIA_ATE = 330; //          m: mais longe que isso a árvore usa a versão com menos folha

/**
 * A avenida nasce por pedaços na frente do carro e some atrás. `oficinas` é a lista de quem monta cada parte de
 * um pedaço: cada uma recebe { de, ate, origem, s } e devolve malhas (ou nada, ou um gerador). Uma por vez, sem passar do
 * orçamento de tempo do quadro. Planta mais longe que `plantaRefleteAte` não entra no reflexo da rua. `isPronto(numero)` diz
 * se os dados do pedaço já chegaram; o que não chegou espera.
 */
export function criarPedacos(cena, regua, oficinas, { naFrente, atras }, plantaRefleteAte, isPronto = () => true) {
  const total = Math.ceil((regua.pontos.length - 1) / PONTOS_POR_PEDACO);
  const vivos = new Map();
  const fila = [];
  let temMultidao = true;

  function marcarNecessarios(s) {
    const [de, ate] = [s - atras, s + naFrente].map((metros) => Math.floor(metros / (PONTOS_POR_PEDACO * regua.passo)));
    const precisa = new Set();
    for (let i = Math.max(0, de); i <= Math.min(total - 1, ate); i += 1) if (isPronto(i)) precisa.add(i);
    [...vivos.keys()].filter((i) => !precisa.has(i)).forEach(derrubar);
    // Primeiro o que está mais perto do carro.
    const centro = s / (PONTOS_POR_PEDACO * regua.passo);
    [...precisa].filter((i) => !vivos.has(i)).sort((a, b) => Math.abs(a - centro) - Math.abs(b - centro)).forEach(comecar);
  }

  function comecar(i) {
    const de = i * PONTOS_POR_PEDACO;
    const ate = Math.min(regua.pontos.length - 1, de + PONTOS_POR_PEDACO);
    const { x, y, z, s } = regua.pontos[Math.floor((de + ate) / 2)];
    const grupo = new Group();
    grupo.position.set(x, y, z);
    cena.add(grupo);
    const pedaco = { numero: i, grupo, s, passos: oficinas.map((oficina) => () => oficina({ de, ate, origem: { x, y, z }, s, numero: i })) };
    vivos.set(i, pedaco);
    fila.push(pedaco);
  }

  function derrubar(i) {
    const { grupo } = vivos.get(i);
    cena.remove(grupo);
    grupo.traverse((peca) => {
      if (peca.isInstancedMesh) peca.dispose();
      if (peca.geometry && !peca.userData.isGeometriaDividida) peca.geometry.dispose();
    });
    vivos.delete(i);
    const naFila = fila.findIndex((pedaco) => pedaco.numero === i);
    if (naFila >= 0) fila.splice(naFila, 1);
  }

  function montarUmPasso() {
    const pedaco = fila[0];
    const malhas = [fazerEtapa(pedaco)].flat().filter(Boolean);
    if (malhas.length) pedaco.grupo.add(...malhas);
    malhas.forEach(contarCopias);
    if (!pedaco.passos.length) fila.shift();
  }

  /** A oficina devolve as malhas, ou um gerador que entrega um pouco de cada vez: ele volta pra fila até acabar. */
  function fazerEtapa(pedaco) {
    const passo = pedaco.passos.shift();
    const saiu = passo();
    if (typeof saiu?.next !== 'function') return saiu;
    const { value, done } = saiu.next();
    if (!done) pedaco.passos.unshift(() => saiu);
    return value;
  }

  /** Planta e gente: sem a multidão sobra uma em cada doze. */
  function contarCopias(malha) {
    if (!malha.isInstancedMesh || !['planta', 'gente'].includes(malha.name)) return;
    malha.userData.quantas ??= malha.count;
    malha.count = temMultidao ? malha.userData.quantas : Math.ceil(malha.userData.quantas * SEM_MULTIDAO);
  }

  function aplicar({ multidao }) {
    temMultidao = multidao;
    vivos.forEach(({ grupo }) => grupo.traverse(contarCopias));
  }

  /** De perto se vê a planta cheia, e o reflexo usa a leve; de longe a leve serve pros dois. */
  function escolherVersao(peca, longe) {
    const isPerto = longe < PLANTA_CHEIA_ATE;
    peca.layers.disableAll();
    if ((peca.userData.versao === 'perto') === isPerto) peca.layers.enable(0);
    if (peca.userData.versao === 'longe' && longe < plantaRefleteAte) peca.layers.enable(NO_REFLEXO);
  }

  /** A cada quadro: vê o que falta e monta um pouco. */
  function acompanhar(s) {
    marcarNecessarios(s);
    const comeco = performance.now();
    while (fila.length && performance.now() - comeco < ORCAMENTO) montarUmPasso();
    vivos.forEach(({ grupo, s: meio }) => grupo.traverse((peca) => {
      if (peca.userData.versao) escolherVersao(peca, Math.abs(meio - s));
    }));
  }

  /** Pro carregamento: monta tudo o que falta, devolvendo o controle entre um passo e outro. */
  async function montarTudo(s, aoAvancar, respirar) {
    marcarNecessarios(s);
    const quantos = fila.reduce((soma, { passos }) => soma + passos.length, 0) || 1;
    let feitos = 0;
    while (fila.length) {
      montarUmPasso();
      feitos += 1;
      if (feitos % 4 === 0) { aoAvancar(Math.min(1, feitos / quantos)); await respirar(); }
    }
  }

  return { acompanhar, montarTudo, aplicar, lerGrupos: () => [...vivos.values()].map(({ grupo }) => grupo), quantosFaltam: () => fila.length };
}
