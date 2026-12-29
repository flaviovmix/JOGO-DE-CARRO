import { Mesh, MeshStandardMaterial } from 'three';
import { vestirDeSol } from '../ceu/material-com-sol.js';
import { DECLARA_MOLHADO } from '../realismo/molhado.js';
import { criarMontagem } from './montagem.js';

const DESENHO = { zebra: 0, retencao: 1, caixaAmarela: 2 };
const ZEBRA = 3.6; //              m de comprimento da faixa de pedestre
const ACIMA = 0.018;

/** Faixa de pedestre, linha de parada e a caixa amarela dos cruzamentos, nos lugares que o mapa marca. */
export function criarPinturaDaRua({ avenida }, corte, grao, sombraLarga) {
  const material = vestirDeSol(new MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }), sombraLarga, {
    nome: 'pintura-da-avenida',
    uniformes: { uRelevo: { value: grao } },
    declaraNoVertice: 'attribute vec4 tinta;\nvarying vec4 vTinta;',
    vertice: [['#include <begin_vertex>', '#include <begin_vertex>\nvTinta = tinta;']],
    declaraNoFragmento: `varying vec4 vTinta;\nuniform sampler2D uRelevo;\n${DECLARA_MOLHADO}`,
    fragmento: [['#include <map_fragment>', PINTA], ['#include <opaque_fragment>', MOLHAR]],
  });

  function montar({ de, ate, origem }) {
    const montagem = criarMontagem({ position: 3, normal: 3, tinta: 4 });
    avenida.cruzamentos.filter((cruzamento) => cruzamento.de >= de && cruzamento.de < ate).forEach((cruzamento) => pintarCruzamento(montagem, cruzamento, origem));
    if (montagem.isVazia()) return null;
    const pintura = new Mesh(montagem.terminar(), material);
    pintura.receiveShadow = true;
    pintura.renderOrder = 1;
    return pintura;
  }

  function pintarCruzamento(montagem, { tira: numero, de, ate, soPedestre }, origem) {
    const tira = corte.tiras[numero];
    const [comeco, fim] = [de * avenida.passo, ate * avenida.passo];
    const sentido = tira.sentido || 1;
    const estender = (desenho, s0, s1) => estenderDesenho(montagem, corte, tira, DESENHO[desenho], s0, s1, origem);
    if (soPedestre) {
      estender('zebra', comeco - ZEBRA / 2, comeco + ZEBRA / 2);
      porRetencao(estender, sentido > 0 ? comeco - ZEBRA / 2 : comeco + ZEBRA / 2, sentido);
      return;
    }
    if (numero === corte.tiras.findIndex(({ nome }) => nome === 'pista-do-jogo')) estender('caixaAmarela', comeco + 1, fim - 1);
    estender('zebra', comeco - ZEBRA - 0.5, comeco - 0.5);
    estender('zebra', fim + 0.5, fim + ZEBRA + 0.5);
    porRetencao(estender, sentido > 0 ? comeco - ZEBRA - 0.5 : fim + ZEBRA + 0.5, sentido);
  }

  return { montar };
}

/** A linha de parada fica um metro e meio antes da faixa, do lado de quem chega. */
function porRetencao(estender, onde, sentido) {
  const longe = onde - sentido * 1.5;
  estender('retencao', Math.min(longe, longe - sentido * 0.4), Math.max(longe, longe - sentido * 0.4));
}

function estenderDesenho(montagem, { regua, medirTira }, tira, codigo, s0, s1, origem) {
  const partes = Math.max(1, Math.ceil((s1 - s0) / 2));
  let anterior = null;
  for (let k = 0; k <= partes; k += 1) {
    const s = s0 + ((s1 - s0) * k) / partes;
    const medidas = medirTira(tira, s);
    const largura = medidas.direita - medidas.esquerda;
    if (largura < 2.5) return;
    const beiras = [[medidas.esquerda + 0.5, medidas.altoNaEsquerda], [medidas.direita - 0.5, medidas.altoNaDireita]].map(([d, alto]) => {
      const { x, y, z } = regua.posicionar(s, d);
      return montagem.ponto([x - origem.x, y + alto + ACIMA - origem.y, z - origem.z], [0, 1, 0], [d, s - s0, codigo, s1 - s0]);
    });
    if (anterior) montagem.quadro(anterior[0], anterior[1], beiras[0], beiras[1]);
    anterior = beiras;
  }
}

const PINTA = /* glsl */`
vec2 noDesenho = vTinta.xy;
float nitida = fwidth(noDesenho.x) + 0.004;
vec3 cor = vec3(0.74, 0.73, 0.69);
float tem = 1.0;
if (vTinta.z < 0.5) {
  tem = 1.0 - smoothstep(0.2 - nitida, 0.2 + nitida, abs(mod(noDesenho.x, 0.9) - 0.45));
} else if (vTinta.z > 1.5) {
  cor = vec3(0.72, 0.42, 0.03);
  float a = abs(mod(noDesenho.x + noDesenho.y, 2.6) - 1.3);
  float b = abs(mod(noDesenho.x - noDesenho.y, 2.6) - 1.3);
  float beira = min(noDesenho.y, vTinta.w - noDesenho.y);
  tem = max(max(1.0 - smoothstep(0.09, 0.09 + nitida, a), 1.0 - smoothstep(0.09, 0.09 + nitida, b)), 1.0 - smoothstep(0.35, 0.35 + nitida, beira));
}
float gasto = smoothstep(0.2, 0.62, texture2D(uRelevo, vMundo.xz * 0.42).b * 0.45 + texture2D(uRelevo, vMundo.xz * 0.077).a * 0.65);
diffuseColor = vec4(cor, tem * (0.35 + 0.65 * gasto));
if (diffuseColor.a < 0.02) discard;
diffuseColor.rgb *= mix(1.0, 0.55, uMolhado);
`;

/** A tinta fica debaixo da mesma lâmina de água da rua. */
const MOLHAR = /* glsl */`
outgoingLight = espelhar(outgoingLight, vMundo, vec2(0.0), uMolhado, medirPoca(vMundo.xz) * uMolhado);
#include <opaque_fragment>
`;
