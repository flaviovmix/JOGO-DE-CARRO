import { Mesh, MeshStandardMaterial, Vector2 } from 'three';
import { criarMontagem } from './montagem.js';
import { emMetros, repartirPorPedaco } from './coisas-do-mapa.js';

const VAO = 5.7; //            m da rua até embaixo do tabuleiro
const LARGURA = 2.6;
const GROSSURA = 0.45;
const GUARDA = 1.25;
const ENTRE_PILARES = 24;
const MAIS_PERTO = 9; //        m entre dois pilares
const MESMA_PONTA = 3; //      m: duas passarelas que acabam tão perto são a mesma

/** As passarelas do mapa, no lugar e no desenho de lá: tabuleiro, guarda-corpo, pilares e escada na ponta solta. */
export function criarPassarelas({ coisas }, corte, concreto) {
  const lista = coisas.passarelas.map(({ pontos }) => ({ pontos: emMetros(pontos) })).filter(atravessa);
  const porPedaco = repartirPorPedaco(lista, corte.regua);
  const metal = new MeshStandardMaterial({ color: 0xb9bec1, roughness: 0.5, metalness: 0.4 });

  /** A calçada de uma ponte também é passarela no mapa: a que corre ao longo da avenida fica de fora. */
  function atravessa({ pontos }) {
    const lugares = pontos.map(({ x, y: z }) => corte.regua.localizar(x, z));
    const medir = (nome) => Math.max(...lugares.map((lugar) => lugar[nome])) - Math.min(...lugares.map((lugar) => lugar[nome]));
    return medir('s') < 70 || medir('d') > medir('s') * 0.6;
  }

  function montar({ numero, origem }) {
    const doPedaco = porPedaco.get(numero) ?? [];
    if (!doPedaco.length) return [];
    const [cheio, fino] = [criarMontagem({ position: 3, normal: 3 }), criarMontagem({ position: 3, normal: 3 })];
    doPedaco.forEach((passarela) => erguer(passarela, cheio, fino, origem));
    return [new Mesh(cheio.terminar(), concreto), new Mesh(fino.terminar(), metal)].map((malha) => {
      malha.castShadow = true;
      malha.receiveShadow = true;
      return malha;
    });
  }

  function erguer(passarela, cheio, fino, origem) {
    const { pontos } = passarela;
    const y = medirAltura(pontos) - origem.y;
    const noLocal = pontos.map((ponto) => new Vector2(ponto.x - origem.x, ponto.y - origem.z));
    noLocal.slice(1).forEach((b, i) => {
      const a = noLocal[i];
      porBarra(cheio, a, b, LARGURA, y, y + GROSSURA);
      [-1, 1].forEach((lado) => {
        const [a1, b1] = andarDeLado(a, b, lado * (LARGURA / 2 - 0.06));
        porBarra(cheio, a1, b1, 0.12, y + GROSSURA, y + GROSSURA + 0.3);
        [0.62, 0.94, GUARDA].forEach((alto) => porBarra(fino, a1, b1, 0.05, y + GROSSURA + alto - 0.05, y + GROSSURA + alto));
      });
    });
    porPilares(cheio, pontos, y, origem);
    [pontos[0], pontos.at(-1)].filter((ponta) => isSolta(ponta, passarela)).forEach((ponta) => porEscada(cheio, ponta, y, origem));
  }

  /** Rente à rua mais alta que ela cruza: o tabuleiro é plano. */
  function medirAltura(pontos) {
    return Math.max(...pontos.map(({ x, y: z }) => corte.regua.localizar(x, z).y)) + VAO;
  }

  function isSolta(ponta, passarela) {
    return !lista.some((outra) => outra !== passarela && outra.pontos.some((ponto) => ponto.distanceTo(ponta) < MESMA_PONTA));
  }

  function porPilares(cheio, pontos, y, origem) {
    const postos = [];
    pontos.slice(1).forEach((b, i) => {
      const a = pontos[i];
      const quantos = Math.max(1, Math.round(a.distanceTo(b) / ENTRE_PILARES));
      for (let k = 0; k <= quantos; k += 1) {
        const lugar = a.clone().lerp(b, k / quantos);
        if (postos.some((outro) => outro.distanceTo(lugar) < MAIS_PERTO)) continue; // rampa em caracol vem em pedacinhos: um pilar em cada quina viraria um paliteiro
        postos.push(lugar);
        porColuna(cheio, lugar, 0.55, y, origem);
      }
    });
  }

  function porEscada(cheio, ponta, y, origem) {
    porColuna(cheio, ponta, 3.2, y + GROSSURA + 2.6, origem);
  }

  /** Do chão até o tabuleiro, só fora das pistas. */
  function porColuna(cheio, { x, y: z }, lado, ate, origem) {
    const { s, d } = corte.regua.localizar(x, z);
    const naTira = corte.acharTira(s, d);
    if (naTira && ['pista', 'brt'].includes(naTira.tira.tipo)) return;
    const chao = naTira ? corte.regua.amostrar(s).y + naTira.altura : corte.lerAlturaDeFora(x, z, s, d);
    const meio = new Vector2(x - origem.x, z - origem.z);
    const rumo = corte.regua.amostrar(s).rumo;
    const aoLongo = new Vector2(Math.sin(rumo), -Math.cos(rumo)).multiplyScalar(lado / 2);
    porBarra(cheio, meio.clone().sub(aoLongo), meio.clone().add(aoLongo), lado, chao - origem.y - 0.4, ate);
  }

  return { montar };
}

function andarDeLado(a, b, quanto) {
  const lado = new Vector2(a.y - b.y, b.x - a.x).normalize().multiplyScalar(quanto);
  return [a.clone().add(lado), b.clone().add(lado)];
}

/** Uma barra de seção retangular entre dois pontos do chão, da altura `de` até `ate`. */
export function porBarra(montagem, a, b, largura, de, ate) {
  if (a.distanceTo(b) < 0.02) return;
  const [a0, b0] = andarDeLado(a, b, -largura / 2);
  const [a1, b1] = andarDeLado(a, b, largura / 2);
  const praLado = a1.clone().sub(a0).normalize();
  const praFrente = b.clone().sub(a).normalize();
  const em = ({ x, y: z }, y) => [x, y, z];
  montagem.retangulo([em(b1, de), em(a1, de), em(b1, ate), em(a1, ate)], [praLado.x, 0, praLado.y]);
  montagem.retangulo([em(a0, de), em(b0, de), em(a0, ate), em(b0, ate)], [-praLado.x, 0, -praLado.y]);
  montagem.retangulo([em(b0, de), em(b1, de), em(b0, ate), em(b1, ate)], [praFrente.x, 0, praFrente.y]);
  montagem.retangulo([em(a1, de), em(a0, de), em(a1, ate), em(a0, ate)], [-praFrente.x, 0, -praFrente.y]);
  montagem.retangulo([em(a1, ate), em(a0, ate), em(b1, ate), em(b0, ate)], [0, 1, 0]);
  montagem.retangulo([em(a0, de), em(a1, de), em(b0, de), em(b1, de)], [0, -1, 0]);
}
