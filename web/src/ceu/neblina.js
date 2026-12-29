import { FogExp2, ShaderChunk, ShaderLib, UniformsLib } from 'three';

/**
 * Troca a neblina de todos os materiais do three: ela pega a cor do céu na direção em que se olha
 * (quente pro lado do sol, azulada do outro), então o morro de longe some no céu sem emenda.
 * Precisa rodar antes de o primeiro material ser montado.
 */
export function ligarNeblina(cena, clima) {
  cena.fog = new FogExp2(clima.horizonteOposto, clima.neblina);
  // Cada material copia a lista de números do three. Cor e vetor ele duplica; objeto simples ele aponta pro mesmo: assim
  // uma mudança aqui chega em todos.
  const [doSol, oposta, rumo] = [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0 }];
  const numeros = { uNeblinaDoSol: { value: doSol }, uNeblinaOposta: { value: oposta }, uRumoDoSol: { value: rumo } };
  Object.assign(UniformsLib.fog, numeros);
  Object.values(ShaderLib).filter(({ uniforms }) => uniforms?.fogColor).forEach(({ uniforms }) => Object.assign(uniforms, numeros));
  trocarOsPedacos();

  clima.seguir(({ horizonte, horizonteOposto, neblina, direcaoDoSol: { x, z } }) => {
    const deitado = Math.hypot(x, z) || 1;
    Object.assign(doSol, { x: horizonte.r, y: horizonte.g, z: horizonte.b });
    Object.assign(oposta, { x: horizonteOposto.r, y: horizonteOposto.g, z: horizonteOposto.b });
    Object.assign(rumo, { x: x / deitado, y: z / deitado });
    cena.fog.color.copy(horizonteOposto);
    cena.fog.density = neblina;
  });
}

function trocarOsPedacos() {
  ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vNeblina;\n#endif';
  ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvNeblina = transpose(mat3(viewMatrix)) * mvPosition.xyz;\n#endif';
  ShaderChunk.fog_pars_fragment = /* glsl */`
#ifdef USE_FOG
varying vec3 vNeblina;
uniform vec3 fogColor;
uniform float fogDensity;
uniform vec3 uNeblinaDoSol;
uniform vec3 uNeblinaOposta;
uniform vec2 uRumoDoSol;
vec3 lerCorDaNeblina(vec3 direcao) {
  float praOLadoDoSol = pow(max(0.5 + 0.5 * dot(normalize(direcao.xz + 0.0001), uRumoDoSol), 0.0), 1.6);
  return mix(uNeblinaOposta, uNeblinaDoSol, praOLadoDoSol) * 0.92;
}
#endif`;
  ShaderChunk.fog_fragment = /* glsl */`
#ifdef USE_FOG
float longeDaCamera = length(vNeblina);
float quantaNeblina = 1.0 - exp(-fogDensity * longeDaCamera * (1.0 - exp(-longeDaCamera * 0.004)));
gl_FragColor.rgb = mix(gl_FragColor.rgb, lerCorDaNeblina(vNeblina), quantaNeblina);
#endif`;
}
