/**
 * Ensina um material do three a receber a sombra larga (a das árvores, da pista inteira) e deixa cada
 * dono acrescentar os pedaços dele. `trocas` é uma lista de [marca do three, código que entra no lugar].
 * `sombra` é a conta de quanto sol chega ali; a parede de prédio tem a dela, senão leria a sombra dela mesma.
 */
export function vestirDeSol(material, sombraLarga, { nome, vertice = [], fragmento = [], uniformes = {}, declaraNoVertice = '', declaraNoFragmento = '', sombra = 'lerSombraLarga(vMundo, ALTURA_DO_CHAO)' }) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, sombraLarga.uniformes, uniformes);
    shader.vertexShader = trocar(shader.vertexShader, [
      ['#include <common>', `#include <common>\nvarying vec3 vMundo;\n${declaraNoVertice}`],
      ['#include <fog_vertex>', `#include <fog_vertex>\n${ONDE_ESTOU}`],
      ...vertice,
    ]);
    shader.fragmentShader = trocar(shader.fragmentShader, [
      ['#include <common>', `#include <common>\nvarying vec3 vMundo;\n${LER_SOMBRA_LARGA}\n${declaraNoFragmento}`],
      ['#include <lights_fragment_end>', `#include <lights_fragment_end>\n${apagarOSol(sombra)}`],
      ...fragmento,
    ]);
  };
  // O three guarda os programas pelo texto da função; aqui a função é a mesma pra todos, então o nome separa.
  material.customProgramCacheKey = () => nome;
  return material;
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
float lerSombraLarga(vec3 lugar, float alturaDoChao) {
  vec2 noChao = lugar.xz - uSolDeitado * max(lugar.y - alturaDoChao, 0.0);
  vec2 uv = (noChao - uCaixaDaSombra.xy) * uCaixaDaSombra.zw;
  vec2 dentro = 1.0 - smoothstep(vec2(0.47), vec2(0.5), abs(uv - 0.5));
  return mix(1.0, texture2D(uSombraLarga, uv).r, uTemSombraLarga * dentro.x * dentro.y);
}
`;

const apagarOSol = (sombra) => /* glsl */`
#ifndef ALTURA_DO_CHAO
#define ALTURA_DO_CHAO vMundo.y
#endif
float solQueChega = ${sombra};
reflectedLight.directDiffuse *= solQueChega;
reflectedLight.directSpecular *= solQueChega;
`;
