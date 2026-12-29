import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Mesh, MeshBasicMaterial } from 'three';
import { EIXO_DA_FRENTE, EIXO_DE_TRAS, RODA } from '../carro/medidas.js';
import { medirCantada } from './fumaca.js';

const PEDACOS_POR_RODA = 700;
const COMPRIMENTO_DO_PEDACO = 0.32; //   m
const MEIA_LARGURA = 0.115;
const ACIMA_DO_CHAO = 0.014;
const RODAS = [[-1, EIXO_DA_FRENTE], [1, EIXO_DA_FRENTE], [-1, EIXO_DE_TRAS], [1, EIXO_DE_TRAS]];

/** Os riscos pretos no asfalto. Guarda os últimos pedaços de cada roda: o mais novo ocupa o lugar do mais velho. */
export function criarMarcasDePneu() {
  const total = PEDACOS_POR_RODA * RODAS.length;
  const lugares = new BufferAttribute(new Float32Array(total * 12), 3).setUsage(DynamicDrawUsage);
  const cores = new BufferAttribute(new Float32Array(total * 16), 4).setUsage(DynamicDrawUsage);
  const geometria = new BufferGeometry();
  geometria.setAttribute('position', lugares);
  geometria.setAttribute('color', cores);
  geometria.setIndex(Array.from({ length: total }, (_, i) => [0, 1, 2, 1, 3, 2].map((canto) => i * 4 + canto)).flat());
  const malha = new Mesh(geometria, new MeshBasicMaterial({ color: 0x050505, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -12 }));
  malha.frustumCulled = false;
  malha.renderOrder = 1;
  const trilhos = RODAS.map(() => ({ proximo: 0, ultimo: null }));

  function animar(carro) {
    RODAS.forEach(([lado, eixo], i) => riscar(trilhos[i], i, carro, acharBeiras(carro, lado, eixo), medirForca(carro, eixo)));
  }

  function medirForca(carro, eixo) {
    return carro.isNoAr || carro.chao !== 'asfalto' ? 0 : medirCantada(carro, eixo);
  }

  function riscar(trilho, roda, carro, beiras, forca) {
    if (forca < 0.12) { trilho.ultimo = null; return; }
    const agora = { ...beiras, forca };
    if (!trilho.ultimo) { trilho.ultimo = agora; return; }
    if (Math.hypot(agora.meio[0] - trilho.ultimo.meio[0], agora.meio[2] - trilho.ultimo.meio[2]) < COMPRIMENTO_DO_PEDACO) return;
    gravar(roda * PEDACOS_POR_RODA + trilho.proximo, trilho.ultimo, agora);
    trilho.proximo = (trilho.proximo + 1) % PEDACOS_POR_RODA;
    trilho.ultimo = agora;
  }

  function gravar(pedaco, antes, depois) {
    [antes.esquerda, antes.direita, depois.esquerda, depois.direita].forEach((canto, i) => lugares.array.set(canto, (pedaco * 4 + i) * 3));
    [antes.forca, antes.forca, depois.forca, depois.forca].forEach((forca, i) => cores.array.set([1, 1, 1, Math.min(0.72, forca * 0.85)], (pedaco * 4 + i) * 4));
    lugares.addUpdateRange(pedaco * 12, 12);
    cores.addUpdateRange(pedaco * 16, 16);
    lugares.needsUpdate = true;
    cores.needsUpdate = true;
  }

  function limpar() {
    cores.array.fill(0);
    cores.clearUpdateRanges();
    cores.needsUpdate = true;
    trilhos.forEach((trilho) => { trilho.ultimo = null; });
  }

  return { malha, animar, limpar };
}

/** As duas beiras do pneu no chão, atravessadas no caminho em que o carro anda (não no bico dele). */
function acharBeiras(carro, lado, eixo) {
  const [sen, cos] = [Math.sin(carro.rumo), Math.cos(carro.rumo)];
  const x = carro.x - sen * eixo + cos * lado * RODA.x;
  const z = carro.z + cos * eixo + sen * lado * RODA.x;
  const y = carro.y + ACIMA_DO_CHAO - eixo * carro.rampa.frente + lado * RODA.x * carro.rampa.lado;
  const pressa = Math.hypot(carro.vx, carro.vz) || 1;
  const [px, pz] = [-carro.vz / pressa, carro.vx / pressa];
  return { meio: [x, y, z], esquerda: [x - px * MEIA_LARGURA, y, z - pz * MEIA_LARGURA], direita: [x + px * MEIA_LARGURA, y, z + pz * MEIA_LARGURA] };
}
