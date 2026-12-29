import { DoubleSide, MeshStandardMaterial } from 'three';
import { vestirDeSol } from '../../ceu/material-com-sol.js';

/**
 * O material de tudo o que é construído à mão no trecho: cada ponto traz a cor, o acabamento e que desenho leva (reboco,
 * vidro, telha, chapa, concreto, folhagem, pastilha, luz, vitrine, brise). `noite` vai de 0 a 1.
 */
export function criarMaterialDaObra(grao, sombraLarga, nivel, noite) {
  return vestirDeSol(new MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0, side: DoubleSide }), sombraLarga, {
    nome: 'obra-do-trecho',
    // A parede lê a sombra dois metros à frente dela, senão leria a dela mesma; o que olha pra cima não pega nenhuma.
    sombra: 'vNormalDaObra.y > 0.5 ? 1.0 : mix(lerSombraLarga(vMundo + vNormalDaObra * 2.5, vMundo.y), 1.0, smoothstep(4.0, 11.0, vMundo.y - uNivelDoTrecho))',
    acimaDoChao: 'vMundo.y - uNivelDoTrecho',
    uniformes: { uRelevo: { value: grao }, uNoite: { value: noite }, uNivelDoTrecho: { value: nivel } },
    declaraNoVertice: 'attribute vec3 cor;\nattribute vec4 acabamento;\nvarying vec3 vCorDaObra;\nflat varying vec4 vAcabamento;\nvarying vec2 vMedida;\nvarying vec3 vNormalDaObra;',
    vertice: [['#include <begin_vertex>', '#include <begin_vertex>\nvCorDaObra = cor;\nvAcabamento = acabamento;\nvMedida = uv;\nvNormalDaObra = normal;']],
    declaraNoFragmento: DECLARA,
    fragmento: [
      ['#include <map_fragment>', DESENHA],
      ['#include <roughnessmap_fragment>', 'float roughnessFactor = aspereza;'],
      ['#include <metalnessmap_fragment>', 'float metalnessFactor = metalico;'],
      ['#include <emissivemap_fragment>', 'totalEmissiveRadiance += acesa;'],
      ['#include <normal_fragment_maps>', RELEVO],
    ],
  });
}

const DECLARA = /* glsl */`
varying vec3 vCorDaObra;
flat varying vec4 vAcabamento;
varying vec2 vMedida;
varying vec3 vNormalDaObra;
uniform sampler2D uRelevo;
uniform float uNoite;
uniform float uNivelDoTrecho;
float sortearCasa(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// Risco fino que some de longe em vez de virar serrilhado: x é a distância até o meio dele.
float riscar(float distancia, float meia) {
  float borda = fwidth(distancia) + 0.002;
  return (1.0 - smoothstep(meia - borda, meia + borda, abs(distancia))) * min(1.0, meia * 2.5 / borda);
}
`;

const DESENHA = /* glsl */`
float padrao = floor(vAcabamento.z + 0.5);
float aspereza = vAcabamento.x;
float metalico = vAcabamento.y;
float acende = vAcabamento.w;
vec3 acesa = vec3(0.0);
vec3 pintura = vCorDaObra;
float alto = vMundo.y - uNivelDoTrecho;
bool isDeitada = abs(vNormalDaObra.y) > 0.5;
vec2 noLugar = isDeitada ? vMundo.xz : vec2(vMundo.x + vMundo.z, vMundo.y);
float sujeira = texture2D(uRelevo, noLugar * vec2(0.021, isDeitada ? 0.021 : 0.009)).a;
float granulado = texture2D(uRelevo, noLugar * 0.31).b;
float torto = 0.0;
if (padrao < 0.5) {
  // Reboco: a chuva escorre do alto e o pé da parede fica encardido.
  pintura *= (0.8 + 0.3 * sujeira) * (0.93 + 0.12 * granulado) * mix(1.0, 0.82, (1.0 - smoothstep(0.0, 1.1, alto)) * (isDeitada ? 0.0 : 1.0));
} else if (padrao < 1.5 || padrao > 7.5) {
  // Vidro: a malha dos caixilhos, cada folha um tiquinho torta, e de noite uma sala acesa aqui e ali.
  vec2 modulo = padrao < 1.5 ? vec2(1.5, 3.5) : padrao < 8.5 ? vec2(2.4, 3.2) : vec2(0.9, 40.0);
  vec2 casa = floor(vMedida / modulo);
  vec2 p = (fract(vMedida / modulo) - 0.5) * modulo;
  float caixilho = max(riscar(modulo.x * 0.5 - abs(p.x), 0.05), riscar(modulo.y * 0.5 - abs(p.y), 0.07));
  float sorte = sortearCasa(casa + floor(vCorDaObra.b * 97.0));
  if (padrao > 8.5) {
    // Brise: lâminas claras em pé na frente do vidro.
    float lamina = smoothstep(0.24, 0.28, abs(p.x));
    pintura = mix(vec3(0.03, 0.045, 0.05), pintura, mix(0.62, lamina, 1.0 - smoothstep(0.1, 0.5, fwidth(vMedida.x))));
    aspereza = mix(0.2, 0.6, lamina);
    metalico = 0.0;
  } else {
    pintura *= 0.72 + 0.5 * sorte;
    float peitoril = padrao < 1.5 ? step(p.y, -0.95) : 0.0;
    pintura = mix(pintura, pintura * 0.55, peitoril);
    pintura = mix(pintura, vec3(0.2, 0.2, 0.195), caixilho);
    aspereza = mix(aspereza, 0.5, caixilho);
    torto = 1.0 - caixilho;
    if (padrao < 1.5) {
      acesa = vec3(0.86, 0.93, 1.0) * (1.0 - caixilho) * (1.0 - peitoril) * step(0.62, sortearCasa(casa * 0.37 + 3.0)) * uNoite * acende;
    } else {
      // Vitrine: dentro tem luz do teto, prateleira e mercadoria.
      float mercadoria = step(0.42, sortearCasa(floor(vMedida * vec2(1.4, 1.0) + 7.0))) * step(alto, 0.6 + 1.2 * sortearCasa(vec2(floor(vMedida.x * 1.4), 5.0)));
      pintura = mix(pintura, vec3(0.13, 0.11, 0.09) * (0.5 + sorte), mercadoria * 0.55 * (1.0 - caixilho));
      vec3 luzDaLoja = mix(vec3(1.0, 0.82, 0.56), vec3(0.82, 0.92, 1.0), step(0.55, sortearCasa(vec2(floor(vMedida.x / 9.6), 2.0))));
      acesa = luzDaLoja * mix(0.35, 0.95, smoothstep(0.2, 3.0, alto)) * (1.0 - 0.7 * mercadoria) * (1.0 - caixilho) * uNoite * acende;
    }
  }
} else if (padrao < 2.5) {
  // Telha de barro: as fileiras de cima pra baixo e a emenda de cada uma.
  float nitida = 1.0 - smoothstep(0.08, 0.3, fwidth(vMedida.x));
  float canal = 0.5 + 0.5 * cos(vMedida.x * 6.2832 / 0.26);
  float emenda = smoothstep(0.8, 1.0, fract(vMedida.y / 0.42));
  pintura *= (0.7 + 0.45 * sujeira) * (0.8 + 0.35 * sortearCasa(floor(vMedida / vec2(0.26, 0.42)))) * mix(0.82, (0.55 + 0.55 * canal) * (1.0 - 0.35 * emenda), nitida);
} else if (padrao < 3.5) {
  // Chapa: a onda do metal.
  float nitida = 1.0 - smoothstep(0.05, 0.25, fwidth(vMedida.x));
  pintura *= (0.86 + 0.2 * sujeira) * mix(0.9, 0.78 + 0.28 * (0.5 + 0.5 * cos(vMedida.x * 6.2832 / 0.22)), nitida);
} else if (padrao < 4.5) {
  float escorrido = texture2D(uRelevo, vec2(noLugar.x * 0.11, vMundo.y * 0.02)).a;
  float forma = max(riscar((fract(vMedida.x / 2.4) - 0.5) * 2.4, 0.012), riscar((fract(vMedida.y / 1.2) - 0.5) * 1.2, 0.012));
  pintura *= (0.55 + 0.6 * escorrido) * (0.86 + 0.24 * granulado) * (1.0 - 0.3 * forma);
} else if (padrao < 5.5) {
  // Jardim vertical: moitas de folha clara e escura.
  float folha = texture2D(uRelevo, noLugar * 0.9).b * 0.55 + texture2D(uRelevo, noLugar * 0.27).b * 0.45;
  pintura *= 0.25 + 1.6 * folha * folha;
  aspereza = 0.95;
} else if (padrao < 6.5) {
  float junta = max(riscar((fract(vMedida.x / 0.4) - 0.5) * 0.4, 0.008), riscar((fract(vMedida.y / 0.2) - 0.5) * 0.2, 0.008));
  pintura *= (0.84 + 0.26 * sujeira) * (0.92 + 0.16 * sortearCasa(floor(vMedida / vec2(0.4, 0.2)))) * (1.0 - 0.25 * junta);
}
if (padrao > 6.5 && padrao < 7.5) acesa = pintura * acende * (0.18 + uNoite);
// Parede iluminada de baixo pra cima, como as do shopping à noite.
else if (padrao < 0.5 || (padrao > 1.5 && padrao < 7.5)) acesa = pintura * acende * uNoite * mix(1.0, 0.3, smoothstep(1.0, 17.0, alto));
diffuseColor.rgb = pintura;
`;

const RELEVO = /* glsl */`
float pertoDaObra = 1.0 / (1.0 + length(vMundo - cameraPosition) * 0.03);
vec3 aoLongoDaObra = normalize(vec3(-vNormalDaObra.z, 0.0001, vNormalDaObra.x));
vec2 graoDaObra = (texture2D(uRelevo, noLugar * 0.45).rg - 0.5) * pertoDaObra * smoothstep(0.3, 0.7, aspereza);
if (padrao > 4.5 && padrao < 5.5) graoDaObra = (texture2D(uRelevo, noLugar * 0.9).rg - 0.5) * 3.0 * pertoDaObra;
vec2 folhaTorta = (vec2(sortearCasa(floor(vMedida / 1.6)), sortearCasa(floor(vMedida / 1.6) + 7.0)) - 0.5) * 0.03 * torto;
vec3 inclinaDaObra = aoLongoDaObra * (graoDaObra.x + folhaTorta.x) + vec3(0.0, graoDaObra.y + folhaTorta.y, 0.0);
vec3 praFora = normalize(vNormal);
if (dot(praFora, normalize(vViewPosition)) < 0.0) praFora = -praFora; // folha fina: as duas faces recebem luz do lado de quem olha
normal = normalize(praFora + (viewMatrix * vec4(inclinaDaObra, 0.0)).xyz * uNormais);
`;
