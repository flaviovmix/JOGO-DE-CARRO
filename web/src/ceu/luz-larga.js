import { AdditiveBlending, Color, InstancedBufferAttribute, InstancedBufferGeometry, BufferAttribute, LinearFilter, Mesh, OrthographicCamera, RedFormat, Scene, ShaderMaterial, UnsignedByteType, WebGLRenderTarget } from 'three';

const NITIDEZ = 1024;
const RAIO = 21; //            m que a luz de um poste alcança no chão
const POSTES_NO_MAPA = 320;

/**
 * A luz dos postes vista de cima: cada poste carimba uma roda clara numa imagem, na mesma caixa da sombra larga, e a
 * rua, a calçada, a parede e o carro leem dali. São dezenas de postes pelo preço de uma leitura.
 */
export function criarLuzLarga(sombraLarga) {
  const alvo = new WebGLRenderTarget(NITIDEZ, NITIDEZ, { format: RedFormat, type: UnsignedByteType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter });
  const lugares = new InstancedBufferAttribute(new Float32Array(POSTES_NO_MAPA * 2), 2);
  const geometria = new InstancedBufferGeometry();
  geometria.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geometria.setIndex([0, 1, 2, 0, 2, 3]);
  geometria.setAttribute('lugar', lugares);
  const rodas = new Mesh(geometria, new ShaderMaterial({ uniforms: sombraLarga.uniformes, vertexShader: VERTICE, fragmentShader: FRAGMENTO, blending: AdditiveBlending, transparent: true, depthTest: false, depthWrite: false, side: 2 }));
  rodas.frustumCulled = false;
  const cena = new Scene();
  cena.add(rodas);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  sombraLarga.uniformes.uLuzLarga = { value: alvo.texture };

  /** `postes`: [{ x, z }], os que caem na caixa. */
  function carimbar(renderer, postes) {
    const quantos = Math.min(POSTES_NO_MAPA, postes.length);
    for (let i = 0; i < quantos; i += 1) lugares.setXY(i, postes[i].x, postes[i].z);
    lugares.needsUpdate = true;
    geometria.instanceCount = quantos;
    const [corDeAntes, alfaDeAntes] = [renderer.getClearColor(new Color()), renderer.getClearAlpha()];
    renderer.setClearColor(0x000000, 1);
    renderer.setRenderTarget(alvo);
    renderer.clear();
    renderer.render(cena, camera);
    renderer.setRenderTarget(null);
    renderer.setClearColor(corDeAntes, alfaDeAntes);
  }

  return { carimbar };
}

const VERTICE = /* glsl */`
attribute vec2 lugar;
uniform vec4 uCaixaDaSombra;
varying vec2 vLonge;
void main() {
  vLonge = position.xy;
  vec2 naImagem = (lugar + position.xy * ${RAIO.toFixed(1)} - uCaixaDaSombra.xy) * uCaixaDaSombra.zw;
  gl_Position = vec4(naImagem * 2.0 - 1.0, 0.0, 1.0);
}
`;

// A luz de uma lâmpada a treze metros de altura: forte embaixo dela e sumindo com a distância.
const FRAGMENTO = /* glsl */`
varying vec2 vLonge;
void main() {
  float longe = length(vLonge);
  float queda = 1.0 / (1.0 + longe * longe * 5.5) - 0.154;
  gl_FragColor = vec4(vec3(max(queda, 0.0) * 0.62), 1.0);
}
`;

/**
 * O facho do farol no chão. A luz comum bate na rua quase de lado e some; aqui ele é uma mancha vista de cima, que
 * começa no para-choque, abre com a distância e acaba uns sessenta metros à frente.
 */
export const LER_FACHO = /* glsl */`
uniform vec4 uFacho; // xz do para-choque, e a força no quarto número
uniform vec2 uFachoRumo;
vec3 lerFacho(vec3 lugar, float praCima) {
  vec2 ate = lugar.xz - uFacho.xy;
  float frente = dot(ate, uFachoRumo);
  float lado = abs(dot(ate, vec2(-uFachoRumo.y, uFachoRumo.x)));
  float abre = 1.0 - smoothstep(0.25, 1.0, lado / (1.5 + max(frente, 0.0) * 0.33));
  float alcanca = smoothstep(0.3, 6.0, frente) * exp(-max(frente, 0.0) * 0.05);
  return vec3(1.0, 0.93, 0.8) * abre * alcanca * praCima * uFacho.w * step(abs(lugar.y - uFacho.z), 4.0) * 1.5;
}
// O farol bate quase deitado: cada grão do chão tem um lado aceso e outro escuro.
float medirGraoNoFacho(vec3 lugar, vec3 normalNaVista) {
  vec3 praOFarol = normalize(vec3(uFacho.x - lugar.x, uFacho.z + 0.65 - lugar.y, uFacho.y - lugar.z));
  vec3 inclinou = normalNaVista - (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
  return clamp(1.0 + dot(inclinou, (viewMatrix * vec4(praOFarol, 0.0)).xyz) * 3.0, 0.15, 2.6);
}
`;

/**
 * Quanto da luz dos postes chega num lugar do mundo, já na cor da lâmpada. `praCima` é o quanto a face olha pro céu e `aberto`,
 * o que a sombra larga diz dali: a copa que tapa a lua tapa também boa parte do poste. É a sombra que se vê à noite.
 */
export const LER_LUZ_LARGA = /* glsl */`
uniform sampler2D uLuzLarga;
uniform float uLampadas;
vec3 lerLuzDosPostes(vec3 lugar, float praCima, float acimaDoChao, float aberto) {
  vec2 uv = (lugar.xz - uCaixaDaSombra.xy) * uCaixaDaSombra.zw;
  vec2 dentro = step(abs(uv - 0.5), vec2(0.499));
  float luz = texture2D(uLuzLarga, uv).r * dentro.x * dentro.y;
  float naAltura = 1.0 - smoothstep(5.0, 15.0, acimaDoChao);
  return vec3(1.0, 0.74, 0.46) * luz * uLampadas * 2.6 * naAltura * (0.42 + 0.58 * praCima) * mix(0.28, 1.0, aberto);
}
`;
