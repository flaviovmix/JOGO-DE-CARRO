import { LER_FACHO, LER_LUZ_LARGA } from './luz-larga.js';

/**
 * Ensina um material do three a receber a luz deste jogo: a sombra larga (a das árvores e dos prédios), a luz dos
 * postes e o liga e desliga dos materiais físicos. Cada dono acrescenta os pedaços dele: `vertice` e `fragmento` são
 * listas de [marca do three, código que entra no lugar].
 * `sombra` é a conta de quanto sol chega ali; a parede de prédio tem a dela, senão leria a sombra dela mesma.
 * `acimaDoChao` diz a altura do ponto, porque a luz do poste não sobe até o décimo andar.
 */
export function vestirDeSol(material, sombraLarga, {
  nome, vertice = [], fragmento = [], uniformes = {}, declaraNoVertice = '', declaraNoFragmento = '',
  sombra = 'lerSombraLarga(vMundo, ALTURA_DO_CHAO)', acimaDoChao = '0.0',
}) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, sombraLarga.uniformes, uniformes);
    shader.vertexShader = trocar(shader.vertexShader, [
      ['#include <common>', `#include <common>\nvarying vec3 vMundo;\n${declaraNoVertice}`],
      ['#include <fog_vertex>', `#include <fog_vertex>\n${ONDE_ESTOU}`],
      ...vertice,
    ]);
    shader.fragmentShader = trocar(shader.fragmentShader, [
      ['#include <common>', `#include <common>\nvarying vec3 vMundo;\nuniform float uFisicos;\nuniform float uNormais;\n${LER_SOMBRA_LARGA}\n${LER_LUZ_LARGA}\n${LER_FACHO}\n${declaraNoFragmento}`],
      ['#include <lights_fragment_end>', `#include <lights_fragment_end>\n${iluminar(sombra, acimaDoChao)}`],
      ...(material.isMeshStandardMaterial ? [['#include <lights_physical_fragment>', MATERIAL_FISICO]] : []),
      ...fragmento,
    ]);
  };
  // O three guarda os programas pelo texto da função; aqui a função é a mesma pra todos, então o nome separa.
  material.customProgramCacheKey = () => nome;
  return material;
}

/** Materiais sem nada de especial (poste, abrigo, lataria do trânsito): só recebem a mesma luz dos outros. */
export function vestirTodosDeSol(materiais, sombraLarga) {
  Object.values(materiais).forEach((material) => vestirDeSol(material, sombraLarga, { nome: 'comum' }));
  return materiais;
}

function trocar(codigo, trocas) {
  return trocas.reduce((texto, [marca, novo]) => {
    if (!texto.includes(marca)) throw new Error(`o material não tem o pedaço ${marca}`);
    return texto.replace(marca, () => novo);
  }, codigo);
}

const ONDE_ESTOU = /* glsl */`
vec4 lugarNoMundo = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
lugarNoMundo = instanceMatrix * lugarNoMundo;
#endif
vMundo = (modelMatrix * lugarNoMundo).xyz;
`;

/** Quanto do sol chega em (x, z) do chão; `alturaDoChao` desconta o que está acima dele. */
export const LER_SOMBRA_LARGA = /* glsl */`
uniform sampler2D uSombraLarga;
uniform vec4 uCaixaDaSombra;
uniform vec2 uSolDeitado;
uniform float uTemSombraLarga;
// x é a sombra das construções e y a das plantas e postes: 1 é sol cheio.
vec2 pegarSombras(vec2 noChao) {
  vec2 uv = (noChao - uCaixaDaSombra.xy) * uCaixaDaSombra.zw;
  vec2 dentro = 1.0 - smoothstep(vec2(0.47), vec2(0.5), abs(uv - 0.5));
  return mix(vec2(1.0), texture2D(uSombraLarga, uv).rg, uTemSombraLarga * dentro.x * dentro.y);
}
float lerSombraLarga(vec3 lugar, float alturaDoChao) {
  vec2 sombras = pegarSombras(lugar.xz - uSolDeitado * max(lugar.y - alturaDoChao, 0.0));
  return sombras.x * sombras.y;
}
// Na parede: a sombra da planta cai no ponto em que o raio de sol que passa ali chegaria no chão, e por isso sobe com a copa
// certa. Com a das construções não dá pra fazer essa conta, que a parede leria a dela mesma: ela é lida um pouco à frente e some no alto.
float lerSombraNaParede(vec3 lugar, vec3 praFora, float alto, vec2 some) {
  float daConstrucao = pegarSombras(lugar.xz + praFora.xz * 2.5).x;
  float daPlanta = pegarSombras(lugar.xz - uSolDeitado * max(alto, 0.0)).y;
  return mix(daConstrucao, 1.0, smoothstep(some.x, some.y, alto)) * daPlanta;
}
`;

/** Com os materiais físicos desligados tudo vira a mesma massa fosca. */
const MATERIAL_FISICO = /* glsl */`
roughnessFactor = mix(1.0, roughnessFactor, uFisicos);
metalnessFactor *= uFisicos;
#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
material.clearcoat *= uFisicos;
#endif
`;

const iluminar = (sombra, acimaDoChao) => /* glsl */`
#ifndef ALTURA_DO_CHAO
#define ALTURA_DO_CHAO vMundo.y
#endif
float solQueChega = ${sombra};
reflectedLight.directDiffuse *= solQueChega;
reflectedLight.directSpecular *= solQueChega;
float olhaPraCima = max(dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), 0.0);
reflectedLight.indirectDiffuse += diffuseColor.rgb * (lerLuzDosPostes(vMundo, olhaPraCima, ${acimaDoChao}, solQueChega) + lerFacho(vMundo, olhaPraCima) * medirGraoNoFacho(vMundo, normal));
`;
