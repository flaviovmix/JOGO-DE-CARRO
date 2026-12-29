// O céu inteiro num panorama. As nuvens são volume de verdade: o raio atravessa a camada
// passo a passo e, em cada passo, mede quanta nuvem existe dali até o sol.
export const CEU_EM_PANORAMA = /* glsl */`
precision highp float;
precision highp int;
varying vec2 vUv;
uniform vec3 uSol;
uniform vec3 uCorDoSol;
uniform vec3 uAlto;
uniform vec3 uHorizonte;
uniform vec3 uHorizonteOposto;
uniform vec3 uSombraDaNuvem;
uniform float uCobertura;
uniform float uDensidade;

uniform float uPassos;

float sortear(ivec3 p) {
  uvec3 q = uvec3(p) * uvec3(1597334673u, 3812015801u, 2798796415u);
  uint n = (q.x ^ q.y ^ q.z) * 1597334673u;
  n ^= n >> 15u;
  n *= 2246822519u;
  n ^= n >> 13u;
  return float(n & 0xffffffu) / 16777215.0;
}

float ruido(vec3 p) {
  ivec3 i = ivec3(floor(p));
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec4 baixo = vec4(sortear(i), sortear(i + ivec3(1, 0, 0)), sortear(i + ivec3(0, 1, 0)), sortear(i + ivec3(1, 1, 0)));
  vec4 cima = vec4(sortear(i + ivec3(0, 0, 1)), sortear(i + ivec3(1, 0, 1)), sortear(i + ivec3(0, 1, 1)), sortear(i + ivec3(1, 1, 1)));
  vec4 z = mix(baixo, cima, f.z);
  vec2 x = mix(z.xz, z.yw, f.x);
  return mix(x.x, x.y, f.y);
}

float ruidoEmCamadas(vec3 p, int camadas) {
  float soma = 0.0;
  float peso = 0.5;
  for (int i = 0; i < camadas; i++) {
    soma += ruido(p) * peso;
    p = p * 2.03 + vec3(17.1, 9.2, 31.7);
    peso *= 0.5;
  }
  return soma;
}

const float BASE = 1.1;
const float TOPO = 2.6;

float quantaNuvem(vec3 p, int camadas) {
  float altura = (p.y - BASE) / (TOPO - BASE);
  if (altura < 0.0 || altura > 1.0) return 0.0;
  float forma = smoothstep(0.0, 0.16, altura) * (1.0 - smoothstep(0.45, 1.0, altura));
  float corpo = ruidoEmCamadas(p * 0.62 + vec3(4.0, 0.0, 9.0), camadas);
  return clamp((corpo - (1.0 - uCobertura)) * 3.4, 0.0, 1.0) * forma;
}

float fase(float cosseno) {
  float frente = 0.62;
  float hg = (1.0 - frente * frente) / pow(1.0 + frente * frente - 2.0 * frente * cosseno, 1.5);
  return mix(0.75, hg, 0.4);
}

vec4 atravessarNuvens(vec3 direcao) {
  float entrada = BASE / direcao.y;
  float saida = min(TOPO / direcao.y, entrada + 9.0);
  float passo = (saida - entrada) / uPassos;
  float passaLuz = 1.0;
  vec3 cor = vec3(0.0);
  float brilhoDoSol = fase(dot(direcao, uSol));
  for (float i = 0.0; i < uPassos; i += 1.0) {
    vec3 p = direcao * (entrada + (i + 0.5) * passo);
    float nuvem = quantaNuvem(p, 6);
    if (nuvem < 0.004) continue;
    float ateOSol = 0.0;
    for (int k = 1; k <= 5; k++) ateOSol += quantaNuvem(p + uSol * float(k) * 0.16, 4) * 0.16;
    float luz = exp(-ateOSol * uDensidade * 1.1) * 0.8 + exp(-ateOSol * uDensidade * 0.22) * 0.2;
    float altura = (p.y - BASE) / (TOPO - BASE);
    vec3 iluminada = uSombraDaNuvem * (0.55 + 0.6 * altura) + uCorDoSol * luz * brilhoDoSol;
    float some = exp(-nuvem * uDensidade * passo * 3.0);
    cor += passaLuz * (1.0 - some) * iluminada;
    passaLuz *= some;
    if (passaLuz < 0.02) break;
  }
  return vec4(cor, 1.0 - passaLuz);
}

void main() {
  float azimute = (vUv.x - 0.5) * 6.28318531;
  float elevacao = (vUv.y - 0.5) * 3.14159265;
  vec3 direcao = vec3(cos(elevacao) * cos(azimute), sin(elevacao), cos(elevacao) * sin(azimute));
  float alto = max(direcao.y, 0.0);
  float praOLadoDoSol = pow(max(0.5 + 0.5 * dot(normalize(direcao.xz), normalize(uSol.xz)), 0.0), 1.6);
  vec3 horizonte = mix(uHorizonteOposto, uHorizonte, praOLadoDoSol);
  vec3 cor = mix(horizonte, uAlto, 1.0 - exp(-alto * 4.6));
  float pertoDoSol = max(dot(direcao, uSol), 0.0);
  cor += uCorDoSol * (pow(pertoDoSol, 900.0) * 6.0 + pow(pertoDoSol, 12.0) * 0.06) * (1.0 - uCobertura * 0.6);
  if (direcao.y > 0.012) {
    vec4 nuvens = atravessarNuvens(direcao);
    float neblina = exp(-0.05 / max(direcao.y - 0.012, 0.0001));
    cor = mix(cor, cor * (1.0 - nuvens.a) + nuvens.rgb, neblina);
  }
  // Abaixo do horizonte: o chão visto de longe, pra luz ambiente que vem de baixo.
  cor = mix(cor, horizonte * vec3(0.3, 0.34, 0.2), (1.0 - smoothstep(-0.06, 0.0, direcao.y)));
  gl_FragColor = vec4(cor, 1.0);
}
`;
