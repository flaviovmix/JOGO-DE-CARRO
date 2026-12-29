import { FogExp2, ShaderChunk } from 'three';

/**
 * Troca a neblina de todos os materiais do three: ela pega a cor do céu na direção em que se olha
 * (quente pro lado do sol, azulada do outro), então o morro de longe some no céu sem emenda.
 * Precisa rodar antes de o primeiro material ser montado.
 */
export function ligarNeblina(cena, clima) {
  const emGlsl = (cor) => `vec3(${cor.toArray().map((valor) => valor.toFixed(4)).join(', ')})`;
  const { x, z } = clima.direcaoDoSol.clone().setY(0).normalize();
  cena.fog = new FogExp2(clima.horizonteOposto, clima.neblina);
  ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vNeblina;\n#endif';
  ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvNeblina = transpose(mat3(viewMatrix)) * mvPosition.xyz;\n#endif';
  ShaderChunk.fog_pars_fragment = /* glsl */`
#ifdef USE_FOG
varying vec3 vNeblina;
uniform vec3 fogColor;
uniform float fogDensity;
vec3 lerCorDaNeblina(vec3 direcao) {
  float praOLadoDoSol = pow(max(0.5 + 0.5 * dot(normalize(direcao.xz + 0.0001), vec2(${x.toFixed(4)}, ${z.toFixed(4)})), 0.0), 1.6);
  return mix(${emGlsl(clima.horizonteOposto)}, ${emGlsl(clima.horizonte)}, praOLadoDoSol) * 0.92;
}
#endif`;
  ShaderChunk.fog_fragment = /* glsl */`
#ifdef USE_FOG
float longeDaCamera = length(vNeblina);
float quantaNeblina = 1.0 - exp(-fogDensity * longeDaCamera * (1.0 - exp(-longeDaCamera * 0.004)));
gl_FragColor.rgb = mix(gl_FragColor.rgb, lerCorDaNeblina(vNeblina), quantaNeblina);
#endif`;
}
