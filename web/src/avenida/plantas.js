import { BufferAttribute, BufferGeometry, CanvasTexture, CylinderGeometry, MeshLambertMaterial, SRGBColorSpace, Vector3 } from 'three';
import { mergeGeometries } from '../../vendor/BufferGeometryUtils.js';
import { juntar } from '../carro/roda.js';
import { vestirDeSol } from '../ceu/material-com-sol.js';

const FOLHAS_DA_PALMEIRA = 15;

/**
 * As plantas da avenida: a árvore de copa larga dos canteiros, a palmeira e a moita. Cada uma tem duas versões:
 * a de perto e uma com um terço dos cartões, pra quem está longe.
 */
export function criarPlantas(sombraLarga) {
  const folhas = criarMaterialDeFolha(desenharFolhas({ matiz: 68, sobra: 30, cheio: 25, claro: 21 }), sombraLarga);
  const floridas = criarMaterialDeFolha(desenharFolhas({ matiz: 70, sobra: 28, cheio: 24, claro: 20, flor: 'hsl(14 80% 50%)' }), sombraLarga);
  const palma = criarMaterialDeFolha(desenharFolhaDePalmeira(), sombraLarga);
  const casca = vestirDeSol(new MeshLambertMaterial({ color: 0x6d6152 }), sombraLarga, { nome: 'tronco', sombra: '1.0' });
  const estipe = vestirDeSol(new MeshLambertMaterial({ color: 0x978c7c }), sombraLarga, { nome: 'tronco', sombra: '1.0' });
  const troncoDeCopa = juntar([
    new CylinderGeometry(0.17, 0.27, 3.6, 7).translate(0, 1.8, 0),
    ...[0, 1, 2, 3].map((i) => new CylinderGeometry(0.06, 0.13, 3.2, 5).translate(0, 1.6, 0).rotateZ(0.75).rotateY(i * 1.62 + 0.4).translate(0, 3.1, 0)),
  ]);
  const troncoDePalmeira = new CylinderGeometry(0.13, 0.2, 7.4, 8).translate(0, 3.7, 0);
  return {
    copa: { perto: [[criarCopa(112, 1.55), folhas], [troncoDeCopa, casca]], longe: [[criarCopa(22, 2.7), folhas], [troncoDeCopa, casca]], raio: 0.3 },
    flamboyant: { perto: [[criarCopa(104, 1.5), floridas], [troncoDeCopa, casca]], longe: [[criarCopa(20, 2.6), floridas], [troncoDeCopa, casca]], raio: 0.3 },
    palmeira: { perto: [[criarCoroa(FOLHAS_DA_PALMEIRA, 5), palma], [troncoDePalmeira, estipe]], longe: [[criarCoroa(8, 2), palma], [troncoDePalmeira, estipe]], raio: 0.2 },
    moita: { perto: [[criarMoita(16), folhas]], longe: [[criarMoita(6), folhas]], raio: 0 },
    mata: { perto: [[criarCopa(34, 2.6), folhas], [troncoDeCopa, casca]], longe: [[criarCopa(12, 3.9), folhas]], raio: 0.3 },
  };
}

/** Copa achatada e larga, como a das árvores dos canteiros da Barra. */
function criarCopa(cartoes, tamanho) {
  const miolo = new Vector3(0, 5.2, 0);
  return mergeGeometries(Array.from({ length: cartoes }, () => {
    const direcao = new Vector3(Math.random() - 0.5, (Math.random() - 0.36) * 0.75, Math.random() - 0.5).normalize();
    const longe = 0.5 + 0.5 * Math.sqrt(Math.random());
    const centro = new Vector3(direcao.x * 4.1 * longe, 5.7 + direcao.y * 2.5 * longe, direcao.z * 4.1 * longe);
    return criarCartao(centro, tamanho * (0.8 + Math.random() * 0.5), miolo, 0.3);
  }));
}

function criarMoita(cartoes) {
  const miolo = new Vector3(0, 0.3, 0);
  return mergeGeometries(Array.from({ length: cartoes }, () => {
    const direcao = new Vector3(Math.random() - 0.5, Math.random() * 0.5, Math.random() - 0.5).normalize();
    return criarCartao(new Vector3(direcao.x * 1.1, 0.7 + direcao.y * 0.8, direcao.z * 1.1), 1.3 + Math.random() * 0.6, miolo, 0.35);
  }));
}

function criarCartao(centro, tamanho, miolo, claroMinimo) {
  const lado = new Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.7, Math.random() - 0.5).normalize();
  const cima = new Vector3().crossVectors(lado, new Vector3(Math.random() - 0.5, 0.1, Math.random() - 0.5)).normalize();
  const cantos = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => centro.clone().addScaledVector(lado, (a * tamanho) / 2).addScaledVector(cima, (b * tamanho) / 2));
  return montarCartao(cantos, cantos.map((canto) => canto.clone().sub(miolo).normalize()), cantos.map((canto) => Math.min(1, claroMinimo + 0.17 * canto.distanceTo(miolo) + 0.09 * (canto.y - miolo.y))), [[0, 0], [1, 0], [1, 1], [0, 1]]);
}

/** A coroa da palmeira: folhas compridas que saem do topo, sobem um pouco e caem. */
function criarCoroa(folhas, partes) {
  const pedacos = [];
  for (let i = 0; i < folhas; i += 1) {
    const rumo = (i / folhas) * Math.PI * 2 + Math.random() * 0.3;
    const levanta = 0.75 - (i % 3) * 0.55 + Math.random() * 0.15;
    const comprimento = 3 + Math.random() * 0.7;
    pedacos.push(...criarFolhaComprida(rumo, levanta, comprimento, partes));
  }
  return mergeGeometries(pedacos);
}

function criarFolhaComprida(rumo, levanta, comprimento, partes) {
  const praFora = new Vector3(Math.cos(rumo), 0, Math.sin(rumo));
  const lado = new Vector3(-praFora.z, 0, praFora.x);
  const onde = (t) => new Vector3(0, 7.3, 0).addScaledVector(praFora, comprimento * t * (1 - 0.18 * t * t)).add(new Vector3(0, comprimento * (levanta * t - (0.55 + levanta * 0.55) * t * t), 0));
  return Array.from({ length: partes }, (_, k) => {
    const [t0, t1] = [k / partes, (k + 1) / partes];
    const [a, b] = [onde(t0), onde(t1)];
    const largo = 0.62;
    const cantos = [a.clone().addScaledVector(lado, -largo), a.clone().addScaledVector(lado, largo), b.clone().addScaledVector(lado, largo), b.clone().addScaledVector(lado, -largo)];
    const normal = new Vector3(0, 1, 0).addScaledVector(praFora, 0.35).normalize();
    return montarCartao(cantos, cantos.map(() => normal), [0.55, 0.55, 0.95, 0.95], [[0, t0], [1, t0], [1, t1], [0, t1]]);
  });
}

function montarCartao(cantos, normais, claros, uvs) {
  const cartao = new BufferGeometry();
  const emLista = (vetores) => new Float32Array(vetores.flatMap((vetor) => vetor.toArray()));
  cartao.setAttribute('position', new BufferAttribute(emLista(cantos), 3));
  cartao.setAttribute('normal', new BufferAttribute(emLista(normais), 3));
  cartao.setAttribute('color', new BufferAttribute(new Float32Array(claros.flatMap((claro) => [claro, claro, claro])), 3));
  cartao.setAttribute('uv', new BufferAttribute(new Float32Array(uvs.flat()), 2));
  // As duas faces do cartão existem de verdade: assim a normal não vira do avesso.
  cartao.setIndex([0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]);
  return cartao;
}

/** Folha contra o sol acende: a luz atravessa. */
function criarMaterialDeFolha(desenho, sombraLarga) {
  return vestirDeSol(new MeshLambertMaterial({ map: desenho, alphaTest: 0.4, vertexColors: true, alphaToCoverage: true }), sombraLarga, {
    nome: 'folha-da-avenida', sombra: '1.0', // a sombra larga é a dela mesma no chão
    fragmento: [['#include <opaque_fragment>', LUZ_ATRAVES_DA_FOLHA]],
  });
}

const LUZ_ATRAVES_DA_FOLHA = /* glsl */`
#if NUM_DIR_LIGHTS > 0
float contraOSol = pow(max(dot(normalize(vViewPosition), -directionalLights[0].direction), 0.0), 3.0);
outgoingLight += directionalLights[0].color * diffuseColor.rgb * (0.12 + 0.5 * contraOSol) * vColor.r;
#endif
#include <opaque_fragment>
`;

function desenharFolhas({ matiz, sobra, cheio, claro, flor }) {
  return pintarTela(256, 256, (pincel) => {
    for (let i = 0; i < 900; i += 1) {
      const angulo = Math.random() * Math.PI * 2;
      const raio = Math.sqrt(Math.random()) * 114;
      pincel.save();
      pincel.translate(128 + Math.cos(angulo) * raio, 128 + Math.sin(angulo) * raio);
      pincel.rotate(Math.random() * Math.PI * 2);
      pincel.fillStyle = flor && Math.random() < 0.09 ? flor : `hsl(${matiz + Math.random() * sobra} ${cheio + Math.random() * 14}% ${claro + Math.random() * 17}%)`;
      pincel.beginPath();
      pincel.ellipse(0, 0, 6 + Math.random() * 5, 2.6 + Math.random() * 2.2, 0, 0, Math.PI * 2);
      pincel.fill();
      pincel.restore();
    }
  });
}

/** Uma folha só, comprida: a nervura no meio e as pontas finas pros dois lados. */
function desenharFolhaDePalmeira() {
  return pintarTela(128, 512, (pincel) => {
    pincel.lineCap = 'round';
    for (let i = 0; i < 92; i += 1) {
      const y = 508 - i * 5.5;
      const largo = 60 * Math.sin(Math.min(1, (i + 6) / 26) * 1.5) * (1 - (i / 96) ** 3);
      [-1, 1].forEach((lado) => {
        pincel.strokeStyle = `hsl(${78 + Math.random() * 20} ${36 + Math.random() * 14}% ${17 + Math.random() * 16}%)`;
        pincel.lineWidth = 3.4;
        pincel.beginPath();
        pincel.moveTo(64, y);
        pincel.lineTo(64 + lado * largo, y - 20 - Math.random() * 10);
        pincel.stroke();
      });
    }
    pincel.strokeStyle = 'hsl(62 34% 34%)';
    pincel.lineWidth = 4;
    pincel.beginPath();
    pincel.moveTo(64, 510);
    pincel.lineTo(64, 8);
    pincel.stroke();
  });
}

function pintarTela(largura, altura, pintar) {
  const tela = document.createElement('canvas');
  tela.width = largura;
  tela.height = altura;
  pintar(tela.getContext('2d'));
  const textura = new CanvasTexture(tela);
  textura.colorSpace = SRGBColorSpace;
  textura.anisotropy = 4;
  return textura;
}
