import { BoxGeometry, BufferAttribute, ConeGeometry, CylinderGeometry, InstancedBufferAttribute, InstancedMesh, MeshDepthMaterial, MeshLambertMaterial, Object3D, RGBADepthPacking, SphereGeometry } from 'three';
import { mergeGeometries } from '../../vendor/BufferGeometryUtils.js';
import { vestirDeSol } from '../ceu/material-com-sol.js';
import { criarSorteio } from './repetir.js';

const PARTE = { camisa: 0, calca: 1, pele: 2, cabelo: 3, guardaChuva: 4 };
const NA_CALCADA_A_CADA = 7; //      m, em média, de uma pessoa pra outra
const VAI_E_VEM = 16; //             m que cada uma anda antes de recomeçar
const NA_ESTACAO = 26;
const NO_PONTO = 5;
const PISO_DA_ESTACAO = 0.95;
const boneco = new Object3D();

/**
 * Gente na calçada, no ponto de ônibus e na estação do BRT. São centenas de cópias da mesma pessoa de poucas faces: a
 * roupa, a pele e o passo de cada uma são conta da placa de vídeo. Na chuva, abrem o guarda-chuva.
 */
export function criarPedestres({ avenida, coisas }, corte, sombraLarga, { densidade }) {
  const geometria = criarPessoa();
  const material = criarMaterial(sombraLarga);
  const sombra = criarMaterialDaSombra(sombraLarga);
  const pontos = coisas.pontosDeOnibus.map(({ pontos: [x, z] }) => corte.regua.localizar(x / 10, z / 10));

  function montar({ de, ate, origem, numero }) {
    const sorteio = criarSorteio(numero + 3001);
    const [comeco, fim] = [de * avenida.passo, ate * avenida.passo];
    const pessoas = [...naCalcada(comeco, fim, sorteio), ...nosPontos(comeco, fim, sorteio), ...nasEstacoes(de, ate, sorteio)];
    if (!pessoas.length) return null;
    const jeitos = new Float32Array(pessoas.length * 4);
    const copias = new InstancedMesh(geometria.clone(), material, pessoas.length);
    pessoas.forEach(({ s, d, sobe = 0, anda }, i) => {
      const { x, y, z, rumo } = corte.regua.posicionar(s, d);
      const naTira = corte.acharTira(s, d);
      boneco.position.set(x - origem.x, y + (naTira?.altura ?? 0) + sobe - origem.y, z - origem.z);
      boneco.rotation.y = -rumo + (anda ? (sorteio() < 0.5 ? 0 : Math.PI) : sorteio() * 6.28);
      boneco.scale.setScalar(0.92 + sorteio() * 0.16);
      boneco.updateMatrix();
      copias.setMatrixAt(i, boneco.matrix);
      jeitos.set([sorteio(), sorteio(), sorteio(), anda ? 0.75 + sorteio() * 0.6 : 0], i * 4);
    });
    copias.geometry.setAttribute('jeito', new InstancedBufferAttribute(jeitos, 4));
    copias.customDepthMaterial = sombra;
    copias.castShadow = true;
    copias.receiveShadow = true;
    copias.name = 'gente';
    copias.computeBoundingSphere();
    copias.boundingSphere.radius += VAI_E_VEM;
    return copias;
  }

  function naCalcada(comeco, fim, sorteio) {
    const pessoas = [];
    [corte.tiras[0], corte.tiras.at(-1)].forEach((tira) => {
      for (let s = comeco + sorteio() * NA_CALCADA_A_CADA; s < fim; s += (NA_CALCADA_A_CADA * (0.3 + sorteio() * 1.4)) / densidade) {
        const { esquerda, direita, isCortada } = corte.medirTira(tira, s);
        if (direita - esquerda < 1.8 || isCortada || corte.tunel[Math.floor(s / avenida.passo)] || corte.lerPonte(s) > 0.3) continue;
        pessoas.push({ s, d: esquerda + 0.7 + sorteio() * (direita - esquerda - 1.4), anda: sorteio() < 0.8 });
      }
    });
    return pessoas;
  }

  function nosPontos(comeco, fim, sorteio) {
    return pontos.filter(({ s }) => s >= comeco && s < fim).flatMap(({ s, d }) => {
      const beiras = corte.medirBeiras(s);
      const beira = d < 0 ? beiras.esquerda + 2.4 : beiras.direita - 2.4;
      return Array.from({ length: Math.ceil(NO_PONTO * densidade) }, () => ({ s: s + (sorteio() - 0.5) * 5, d: beira + (sorteio() - 0.5) * 0.8, anda: false }));
    });
  }

  function nasEstacoes(de, ate, sorteio) {
    return avenida.estacoes.filter((estacao) => estacao.de >= de && estacao.de < ate).flatMap((estacao) => {
      const [comeco, fim] = [estacao.de * avenida.passo, estacao.ate * avenida.passo];
      const alcance = Math.min(170, fim - comeco) - 4;
      return Array.from({ length: Math.ceil(NA_ESTACAO * densidade) }, () => ({ s: (comeco + fim) / 2 + (sorteio() - 0.5) * alcance, d: estacao.centro + (sorteio() - 0.5) * 3, sobe: PISO_DA_ESTACAO, anda: false }));
    });
  }

  return { montar };
}

/** Uma pessoa de 1,72 m em pé, com cada parte marcada pra placa de vídeo saber o que pintar e o que balançar. */
function criarPessoa() {
  const marcar = (peca, parte, balanca = 0) => {
    const solta = peca.index ? peca.toNonIndexed() : peca;
    const quantos = solta.attributes.position.count;
    solta.setAttribute('parte', new BufferAttribute(new Float32Array(Array.from({ length: quantos }, () => [parte, balanca]).flat()), 2));
    return solta;
  };
  return mergeGeometries([
    ...[-1, 1].map((lado) => marcar(new CylinderGeometry(0.085, 0.06, 0.84, 6).translate(lado * 0.1, 0.44, 0), PARTE.calca, lado)),
    ...[-1, 1].map((lado) => marcar(new BoxGeometry(0.1, 0.07, 0.25).translate(lado * 0.1, 0.035, -0.05), PARTE.cabelo, lado)),
    marcar(new CylinderGeometry(0.2, 0.15, 0.6, 8).scale(1, 1, 0.62).translate(0, 1.14, 0), PARTE.camisa),
    ...[-1, 1].map((lado) => marcar(new CylinderGeometry(0.05, 0.04, 0.56, 5).translate(lado * 0.25, 1.14, 0), PARTE.pele, -lado)),
    marcar(new SphereGeometry(0.112, 8, 6).scale(1, 1.2, 1.05).translate(0, 1.585, 0), PARTE.pele),
    marcar(new SphereGeometry(0.12, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(1, 1.15, 1.08).translate(0, 1.6, 0.012), PARTE.cabelo),
    marcar(new ConeGeometry(0.62, 0.26, 10, 1, true).translate(0, 2.1, 0), PARTE.guardaChuva),
    marcar(new CylinderGeometry(0.012, 0.012, 0.95, 4).translate(0, 1.65, -0.14), PARTE.guardaChuva),
  ]);
}

const DECLARA_O_PASSO = 'attribute vec4 jeito;\nattribute vec2 parte;\nuniform float uTempo;\nuniform float uChuva;';

/** Perna e braço giram no quadril e no ombro; quem anda vai de uma ponta à outra do trecho dela e encolhe nas pontas. */
const DAR_O_PASSO = /* glsl */`
vec3 transformed = position;
float passo = uTempo * jeito.w * 4.4 + jeito.x * 40.0;
if (abs(parte.y) > 0.5) {
  float pivo = parte.x > 1.5 && parte.x < 2.5 ? 1.4 : 0.88;
  float giro = sin(passo) * 0.52 * parte.y * step(0.01, jeito.w);
  vec2 daqui = vec2(transformed.y - pivo, transformed.z);
  transformed.yz = vec2(pivo, 0.0) + vec2(daqui.x * cos(giro) - daqui.y * sin(giro), daqui.x * sin(giro) + daqui.y * cos(giro));
}
if (parte.x > 3.5) transformed *= step(0.5, uChuva) * step(jeito.z, 0.8);
transformed.y += abs(sin(passo)) * 0.025 * step(0.01, jeito.w);
float trecho = fract(uTempo * jeito.w * 1.25 / ${VAI_E_VEM.toFixed(1)} + jeito.y);
float naPonta = jeito.w > 0.01 ? smoothstep(0.0, 0.04, trecho) * (1.0 - smoothstep(0.96, 1.0, trecho)) : 1.0;
transformed *= naPonta;
transformed.z -= (trecho - 0.5) * ${VAI_E_VEM.toFixed(1)} * step(0.01, jeito.w);
`;

function criarMaterial(sombraLarga) {
  return vestirDeSol(new MeshLambertMaterial({ color: 0xffffff, side: 2 }), sombraLarga, {
    nome: 'pedestres',
    declaraNoVertice: `${DECLARA_O_PASSO}\nvarying vec4 vJeito;\nvarying float vParte;`,
    vertice: [['#include <begin_vertex>', `${DAR_O_PASSO}\nvJeito = jeito;\nvParte = parte.x;`]],
    declaraNoFragmento: 'varying vec4 vJeito;\nvarying float vParte;',
    fragmento: [['#include <map_fragment>', VESTIR]],
  });
}

function criarMaterialDaSombra(sombraLarga) {
  const material = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, sombraLarga.uniformes);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${DECLARA_O_PASSO}`).replace('#include <begin_vertex>', DAR_O_PASSO);
  };
  material.customProgramCacheKey = () => 'sombra-dos-pedestres';
  return material;
}

const VESTIR = /* glsl */`
float qualParte = floor(vParte + 0.5);
float sorteDaRoupa = fract(vJeito.z * 7.3 + vJeito.y * 3.1);
vec3 cores[6];
cores[0] = vec3(0.62, 0.61, 0.58); cores[1] = vec3(0.05, 0.09, 0.22); cores[2] = vec3(0.42, 0.05, 0.05);
cores[3] = vec3(0.03, 0.032, 0.036); cores[4] = vec3(0.06, 0.24, 0.16); cores[5] = vec3(0.6, 0.42, 0.08);
vec3 pele = mix(vec3(0.62, 0.38, 0.25), vec3(0.12, 0.062, 0.038), vJeito.y);
if (qualParte < 0.5) diffuseColor.rgb = cores[int(sorteDaRoupa * 5.99)];
else if (qualParte < 1.5) diffuseColor.rgb = mix(vec3(0.04, 0.06, 0.11), vec3(0.2, 0.17, 0.13), step(0.6, fract(vJeito.z * 13.7)));
else if (qualParte < 2.5) diffuseColor.rgb = pele;
else if (qualParte < 3.5) diffuseColor.rgb = vec3(0.022, 0.016, 0.012);
else diffuseColor.rgb = mix(vec3(0.02), cores[int(fract(vJeito.y * 11.3) * 5.99)], step(0.5, fract(vJeito.x * 5.7)));
`;
