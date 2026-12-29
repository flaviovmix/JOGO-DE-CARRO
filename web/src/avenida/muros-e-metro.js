import { Group, Mesh, MeshStandardMaterial, Vector2 } from 'three';
import { criarVareta } from '../carro/formas.js';
import { juntar } from '../carro/roda.js';
import { vestirTodosDeSol } from '../ceu/material-com-sol.js';
import { emMetros, repartirPorPedaco } from './coisas-do-mapa.js';
import { criarMontagem } from './montagem.js';
import { porBarra } from './passarelas.js';

const ALTURA_DO_MURO = 2.3;
const PEDACO_DE_MURO = 5; //  m: na ladeira o muro desce em degraus
const TETO = { comprimento: 118, largura: 15, alto: 8.6, flecha: 2.6, arcos: 14 };

/** Os muros dos condomínios, no desenho do mapa. */
export function criarMuros({ coisas }, corte, concreto) {
  const porPedaco = repartirPorPedaco(coisas.muros.map(({ pontos }) => ({ pontos: emMetros(pontos) })), corte.regua);

  function montar({ numero, origem }) {
    const montagem = criarMontagem({ position: 3, normal: 3 });
    (porPedaco.get(numero) ?? []).forEach(({ pontos }) => pontos.slice(1).forEach((b, i) => porEmDegraus(montagem, pontos[i], b, origem)));
    if (montagem.isVazia()) return [];
    const muro = new Mesh(montagem.terminar(), concreto);
    muro.receiveShadow = true;
    return [muro];
  }

  function porEmDegraus(montagem, a, b, origem) {
    const quantos = Math.max(1, Math.round(a.distanceTo(b) / PEDACO_DE_MURO));
    for (let k = 0; k < quantos; k += 1) porTrecho(montagem, a.clone().lerp(b, k / quantos), a.clone().lerp(b, (k + 1) / quantos), origem);
  }

  /** Muro que o mapa põe em cima da rua do jogo (que tem largura fixa) fica de fora. */
  function porTrecho(montagem, a, b, origem) {
    const [chaoA, chaoB] = [a, b].map(({ x, y: z }) => {
      const { s, d } = corte.regua.localizar(x, z);
      const beiras = corte.medirBeiras(s);
      return d > beiras.esquerda - 0.5 && d < beiras.direita + 0.5 ? null : corte.lerAlturaDeFora(x, z, s, d);
    });
    if (chaoA === null || chaoB === null) return;
    const [de, ate] = [a, b].map(({ x, y: z }) => new Vector2(x - origem.x, z - origem.z));
    porBarra(montagem, de, ate, 0.22, Math.min(chaoA, chaoB) - origem.y - 0.4, Math.max(chaoA, chaoB) - origem.y + ALTURA_DO_MURO);
  }

  return { montar };
}

/** O teto branco de treliça da estação do metrô no fim da avenida, por cima da estação do BRT. */
export function criarTetoDoMetro({ avenida }, corte, sombraLarga) {
  const estacao = avenida.estacoes.find(({ nome }) => nome.startsWith('Jardim Oceânico'));
  const material = new MeshStandardMaterial({ color: 0xe9ebea, roughness: 0.45, metalness: 0.1 });
  const chapa = new MeshStandardMaterial({ color: 0xf2f3f1, roughness: 0.6, side: 2, transparent: true, opacity: 0.88 });
  vestirTodosDeSol({ material, chapa }, sombraLarga);

  function montar({ de, ate, origem }) {
    const meio = estacao ? Math.round((estacao.de + estacao.ate) / 2) : -1;
    if (meio < de || meio >= ate) return [];
    const { x, y, z, rumo } = corte.regua.posicionar(meio * avenida.passo, estacao.centro);
    const grupo = new Group();
    grupo.position.set(x - origem.x, y - origem.y, z - origem.z);
    grupo.rotation.y = -rumo;
    grupo.add(new Mesh(criarTrelica(), material), new Mesh(criarCasca(), chapa));
    grupo.children.forEach((peca) => { peca.castShadow = true; });
    return [grupo];
  }

  return { montar, materiais: { material, chapa } };
}

function lerArco(f) {
  return [(f - 0.5) * TETO.largura, TETO.alto + Math.sin(f * Math.PI) * TETO.flecha];
}

/** Arcos de dois tubos com diagonais entre eles, mais os pilares em V dos dois lados. */
function criarTrelica() {
  const pecas = [];
  for (let i = 0; i <= TETO.arcos; i += 1) {
    const z = (i / TETO.arcos - 0.5) * TETO.comprimento;
    for (let k = 0; k < 8; k += 1) {
      const [[x0, y0], [x1, y1]] = [lerArco(k / 8), lerArco((k + 1) / 8)];
      pecas.push(criarVareta([x0, y0, z], [x1, y1, z], 0.1, 6), criarVareta([x0, y0 - 0.8, z], [x1, y1 - 0.8, z], 0.08, 6), criarVareta([x0, y0, z], [x1, y1 - 0.8, z], 0.05, 5));
    }
    if (i % 2 === 0) [-1, 1].forEach((lado) => [-2.6, 2.6].forEach((abre) => pecas.push(criarVareta([lado * (TETO.largura / 2 - 0.4), 0, z], [lado * (TETO.largura / 2 - 0.4), TETO.alto, z + abre], 0.13, 7))));
  }
  return juntar(pecas);
}

function criarCasca() {
  const montagem = criarMontagem({ position: 3, normal: 3 });
  for (let k = 0; k < 12; k += 1) {
    const [[x0, y0], [x1, y1]] = [lerArco(k / 12), lerArco((k + 1) / 12)];
    const tamanho = Math.hypot(x1 - x0, y1 - y0);
    const [antes, depois] = [-TETO.comprimento / 2 - 1.5, TETO.comprimento / 2 + 1.5];
    montagem.retangulo([[x0, y0 + 0.12, antes], [x1, y1 + 0.12, antes], [x0, y0 + 0.12, depois], [x1, y1 + 0.12, depois]], [-(y1 - y0) / tamanho, (x1 - x0) / tamanho, 0]);
  }
  return montagem.terminar();
}
