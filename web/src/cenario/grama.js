import { BufferAttribute, Color, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, UniformsLib, Vector2 } from 'three';
import { LER_LUZ_LARGA } from '../ceu/luz-larga.js';
import { LER_SOMBRA_LARGA } from '../ceu/material-com-sol.js';
import { COR_DO_GRAMADO } from './terreno.js';

const FIOS_POR_TUFO = 5;

/**
 * Fios de grama de verdade em volta da câmera. O tapete é um quadrado que anda junto com ela: tufo que
 * sai por um lado entra pelo outro. A placa de vídeo põe cada um na altura do chão e some com os do asfalto.
 * `corDoGramado` é o programa que dá a cor do chão embaixo (cada lugar tem a sua).
 * `chao` são os uniformes da imagem que diz a altura e onde é gramado; `alturas`, o fio aparado e o fio solto, em m.
 */
export function criarGrama({ clima, sombraLarga, grao, chao, alturas = [0.09, 0.24], corDoGramado = COR_DO_GRAMADO }, { fiosDeGrama, alcanceDaGrama }) {
  const uniformes = {
    ...UniformsLib.fog, ...sombraLarga.uniformes, ...chao,
    uAlturas: { value: new Vector2(...alturas) },
    uRelevo: { value: grao },
    uCentro: { value: new Vector2() }, uLado: { value: alcanceDaGrama }, uTempo: { value: 0 },
    uSol: { value: clima.direcaoDoSol }, uCorDoSol: { value: new Color() }, uCeu: { value: new Color() },
  };
  clima.seguir(({ corDoSol, luzDoSol, horizonteOposto, alto, luzAmbiente }) => {
    uniformes.uCorDoSol.value.copy(corDoSol).multiplyScalar(luzDoSol);
    uniformes.uCeu.value.copy(horizonteOposto).lerp(alto, 0.35).multiplyScalar(luzAmbiente);
  });
  const material = new ShaderMaterial({ uniforms: uniformes, vertexShader: escreverVertice(corDoGramado), fragmentShader: FRAGMENTO, side: DoubleSide, fog: true });
  const malha = new Mesh(criarTufos(fiosDeGrama), material);
  malha.frustumCulled = false;

  /** O tapete fica mais pra frente da câmera do que pra trás: atrás ninguém vê. */
  function acompanhar(camera, tempo) {
    const { elements } = camera.matrixWorld;
    uniformes.uCentro.value.set(camera.position.x - elements[8] * alcanceDaGrama * 0.4, camera.position.z - elements[10] * alcanceDaGrama * 0.4);
    uniformes.uTempo.value = tempo;
  }

  /** Sem a multidão ficam uns tufos soltos. */
  function aplicar({ multidao }) {
    malha.geometry.instanceCount = multidao ? fiosDeGrama : Math.ceil(fiosDeGrama * 0.03);
  }

  return { malha, acompanhar, aplicar };
}

function criarTufos(quantos) {
  const posicoes = [];
  const jeitos = [];
  const indices = [];
  for (let fio = 0; fio < FIOS_POR_TUFO; fio += 1) {
    const [angulo, longe, deita, alto] = [Math.random() * 6.28, Math.random() * 0.42, 0.25 + Math.random() * 0.5, 0.65 + Math.random() * 0.5];
    const primeiro = posicoes.length / 3;
    // Fio de duas dobras: x é a largura, y a altura (0 a 1) e z o quanto ele cai pra frente.
    [[-1, 0], [1, 0], [-0.7, 0.5], [0.7, 0.5], [0, 1]].forEach(([lado, y]) => {
      posicoes.push(lado, y * alto, y * y * deita);
      jeitos.push(angulo, longe);
    });
    indices.push(...[0, 1, 2, 2, 1, 3, 2, 3, 4].map((i) => i + primeiro));
  }
  const geometria = new InstancedBufferGeometry();
  geometria.setAttribute('position', new BufferAttribute(new Float32Array(posicoes), 3));
  geometria.setAttribute('jeito', new BufferAttribute(new Float32Array(jeitos), 2));
  geometria.setAttribute('semente', new InstancedBufferAttribute(Float32Array.from({ length: quantos * 4 }, Math.random), 4));
  geometria.setIndex(indices);
  geometria.instanceCount = quantos;
  return geometria;
}

const escreverVertice = (corDoGramado) => /* glsl */`
#include <common>
#include <fog_pars_vertex>
attribute vec2 jeito;
attribute vec4 semente;
uniform sampler2D uChao;
uniform sampler2D uRelevo;
uniform vec4 uCaixaDoChao;
uniform float uBaseDoChao;
uniform vec2 uAlturas;
uniform vec2 uCentro;
uniform float uLado;
uniform float uTempo;
uniform vec3 uSol;
uniform vec3 uCorDoSol;
uniform vec3 uCeu;
varying vec3 vCor;
${LER_SOMBRA_LARGA}
${LER_LUZ_LARGA}
${corDoGramado}

void main() {
  vec2 casa = semente.xy * uLado;
  vec2 pe = casa + uLado * floor((uCentro - casa) / uLado + 0.5);
  vec2 chao = texture2D(uChao, (pe - uCaixaDoChao.xy) * uCaixaDoChao.zw).rg;
  chao.r += uBaseDoChao;
  float longeDoCentro = length(pe - uCentro) / uLado;
  float falha = texture2D(uRelevo, pe * 0.021).a;
  float altura = mix(uAlturas.x, uAlturas.y, smoothstep(2.0, 16.0, chao.g + (falha - 0.5) * 8.0)) * (0.6 + 0.8 * semente.z);
  float nasce = smoothstep(0.1, 1.3, chao.g + (semente.w - 0.5) * 1.4) * (1.0 - smoothstep(0.36, 0.5, longeDoCentro));
  altura *= nasce;
  if (nasce < 0.02) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vCor = vec3(0.0); return; }

  float giro = jeito.x + semente.w * 6.28;
  vec2 frente = vec2(cos(giro), sin(giro));
  vec2 lado = vec2(-frente.y, frente.x);
  float grossura = 0.011 + 0.014 * longeDoCentro * 2.0;
  float rajada = sin(uTempo * 1.7 + pe.x * 0.11 + pe.y * 0.07) * 0.5 + sin(uTempo * 3.9 + pe.x * 0.53) * 0.22;
  vec2 vento = vec2(0.32, 0.2) * (0.35 + rajada) * position.y * position.y;
  vec3 mundo = vec3(pe.x, chao.r - 0.02, pe.y);
  mundo.xz += frente * (jeito.y + position.z * altura) + lado * position.x * grossura + vento * altura;
  mundo.y += position.y * altura;

  float sol = lerSombraLarga(vec3(pe.x, chao.r, pe.y), chao.r);
  vec3 praCamera = normalize(cameraPosition - mundo);
  float contraOSol = pow(max(dot(praCamera, -uSol), 0.0), 4.0);
  vec3 cor = lerCorDoGramado(uRelevo, pe) * (0.8 + 0.7 * semente.z);
  float naPonta = position.y;
  vCor = cor * mix(0.4, 1.02, naPonta) * (uCeu * 1.15 + uCorDoSol * sol * (0.42 + contraOSol * 1.3 * naPonta) * 0.8 + lerLuzDosPostes(mundo, 1.0, 0.0, sol));
  vec4 mvPosition = viewMatrix * vec4(mundo, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const FRAGMENTO = /* glsl */`
#include <common>
#include <fog_pars_fragment>
varying vec3 vCor;
void main() {
  gl_FragColor = vec4(vCor, 1.0);
  #include <fog_fragment>
}
`;
