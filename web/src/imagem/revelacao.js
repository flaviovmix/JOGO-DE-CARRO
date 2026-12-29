import { Vector3 } from 'three';
import { criarPasse } from './passe.js';

/** Último passe: a gota na lente, os raios do sol, o brilho, os riscos de vento do turbo e a passagem do HDR pra cor de tela. */
export function criarRevelacao(clima) {
  const passe = criarPasse(FRAGMENTO, {
    uCena: { value: null }, uBrilho: { value: null }, uBorrada: { value: null }, uTemBorrada: { value: 0 }, uNoAr: { value: null }, uTemNoAr: { value: 0 }, uProfundidade: { value: null },
    uSolNaTela: { value: new Vector3() }, uExposicao: { value: 1 },
    uTomDaSombra: { value: new Vector3() }, uTomDaLuz: { value: new Vector3() }, uCorDosRaios: { value: clima.corDoSol },
    uProporcao: { value: 1 }, uTempo: { value: 0 }, uVento: { value: 0 },
    uTemBrilho: { value: 1 }, uForcaDoBrilho: { value: 0 }, uTemRaios: { value: 1 }, uTemLente: { value: 0 },
  });
  clima.seguir(({ tom, brilho }) => {
    passe.uniformes.uTomDaSombra.value.fromArray(tom.sombra);
    passe.uniformes.uTomDaLuz.value.fromArray(tom.luz);
    passe.uniformes.uForcaDoBrilho.value = brilho;
  });

  function pintar(renderer, valores, alvo) {
    Object.entries(valores).forEach(([nome, valor]) => { passe.uniformes[nome].value = valor; });
    passe.pintar(renderer, alvo);
  }

  return { pintar };
}

const FRAGMENTO = /* glsl */`
varying vec2 vUv;
uniform sampler2D uCena;
uniform sampler2D uBrilho;
uniform sampler2D uBorrada;
uniform float uTemBorrada;
uniform sampler2D uNoAr;
uniform float uTemNoAr;
uniform sampler2D uProfundidade;
uniform vec3 uSolNaTela;
uniform float uExposicao;
uniform vec3 uTomDaSombra;
uniform vec3 uTomDaLuz;
uniform vec3 uCorDosRaios;
uniform float uProporcao;
uniform float uTempo;
uniform float uVento;
uniform float uTemBrilho;
uniform float uForcaDoBrilho;
uniform float uTemRaios;
uniform float uTemLente;

// A cena nítida, trocada pela borrada onde o chão corre.
vec3 lerImagem(vec2 uv) {
  vec4 borrada = texture2D(uBorrada, uv);
  return mix(texture2D(uCena, uv).rgb, borrada.rgb, borrada.a * uTemBorrada);
}

// A luz no ar vem em metade da tela e com um passo sorteado por ponto: a média de nove apaga o sorteio.
vec3 lerLuzNoAr(vec2 uv) {
  vec2 ponto = 1.0 / vec2(textureSize(uNoAr, 0));
  vec3 soma = vec3(0.0);
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) soma += texture2D(uNoAr, uv + vec2(x, y) * ponto).rgb;
  return soma / 9.0;
}

float sortear(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.103, 0.0973));
  q += dot(q, q.yxz + 33.33);
  return fract((q.x + q.y) * q.z);
}

// Raios do sol: anda da tela até o sol e conta quanto céu aberto tem no caminho.
float medirRaios(vec2 uv) {
  if (uSolNaTela.z < 0.5) return 0.0;
  vec2 ate = (uSolNaTela.xy - uv);
  float longe = length(ate * vec2(uProporcao, 1.0));
  vec2 passo = ate / 14.0 * min(1.0, 0.75 / max(longe, 0.001));
  float sorte = sortear(gl_FragCoord.xy);
  float aberto = 0.0;
  for (int i = 0; i < 14; i++) {
    vec2 onde = uv + passo * (float(i) + sorte);
    if (onde.x < 0.0 || onde.x > 1.0 || onde.y < 0.0 || onde.y > 1.0) { aberto += 0.5; continue; }
    aberto += step(0.99995, texture2D(uProfundidade, onde).r);
  }
  float naBeira = (1.0 - smoothstep(0.2, 1.5, length((uSolNaTela.xy - 0.5) * 2.0) * 0.6));
  return aberto / 14.0 * exp(-longe * 2.1) * naBeira;
}

// Riscos em leque saindo do meio, como no original: 220 fatias, metade delas com risco, cada uma na sua pressa.
float riscarVento(vec2 uv) {
  vec2 p = (uv - 0.5) * vec2(uProporcao, 1.0);
  float raio = length(p);
  float volta = atan(p.y, p.x) / 6.28318 + 0.5;
  float fatia = floor(volta * 220.0);
  float sorteio = fract(sin(fatia * 12.9898) * 43758.5453);
  float fino = 1.0 - smoothstep(0.0, 0.22, abs(fract(volta * 220.0) - 0.5));
  float corre = fract(raio * 1.4 - uTempo * (1.8 + 2.2 * sorteio) + sorteio * 9.0);
  float traco = smoothstep(0.0, 0.06, corre) * (1.0 - smoothstep(0.22, 0.42, corre));
  float beira = smoothstep(0.42, 0.95, raio / max(uProporcao * 0.5625, 0.7));
  return fino * traco * beira * step(0.5, sorteio);
}

vec3 sortear3(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.103, 0.0973));
  q += dot(q, q.yxz + 33.33);
  return fract((q.xxy + q.yzz) * q.zyx);
}

// Gota parada: nasce, segura e escorre pro lado de fora com o vento da corrida.
vec3 gotasParadas(vec2 uv, float casas, float ritmo) {
  vec2 grade = uv * casas;
  vec2 casa = floor(grade);
  vec3 sorte = sortear3(casa + casas * 7.0);
  float vida = uTempo * ritmo * (0.5 + sorte.x) + sorte.y * 9.0;
  sorte = sortear3(casa + casas * 7.0 + floor(vida) * 3.7);
  float idade = fract(vida);
  float raio = (0.1 + 0.2 * sorte.z * sorte.z) * smoothstep(0.0, 0.05, idade) * (1.0 - smoothstep(0.7, 1.0, idade)) * step(0.42, sorte.x);
  vec2 centro = 0.32 + 0.36 * sorte.yz + normalize(uv + 0.001) * idade * idade * 0.12;
  vec2 ate = (fract(grade) - centro) / max(raio, 0.0001);
  float dentro = (1.0 - smoothstep(0.82, 1.0, length(ate))) * step(0.02, raio);
  return vec3(-ate * raio / casas * 5.2, dentro);
}

// Gota que escorre: desce torto, em arrancos, e deixa um fio de água pra trás.
vec3 gotasQueEscorrem(vec2 uv) {
  vec2 grade = vec2(uv.x * 7.0, uv.y * 1.6);
  float coluna = floor(grade.x);
  vec3 sorte = sortear3(vec2(coluna, 41.0));
  float tempo = uTempo * (0.16 + 0.2 * sorte.x) + sorte.y * 10.0;
  float linha = floor(grade.y + tempo);
  sorte = sortear3(vec2(coluna, linha));
  if (sorte.x < 0.5) return vec3(0.0);
  float y = fract(grade.y + tempo);
  float torto = 0.5 + (sorte.y - 0.5) * 0.4 + sin(uv.y * 24.0 + sorte.z * 6.0) * 0.07;
  vec2 ate = vec2((fract(grade.x) - torto) / 7.0, (y - 0.3) / 1.6);
  float cabeca = 1.0 - smoothstep(0.015, 0.021, length(ate * vec2(1.0, 0.72)));
  float fio = (1.0 - smoothstep(0.003, 0.0065, abs(ate.x))) * step(0.3, y) * (1.0 - smoothstep(0.35, 0.95, y));
  float contas = fio * smoothstep(0.35, 0.6, sin(uv.y * 190.0 + sorte.z * 20.0) * 0.5 + 0.5);
  return vec3(-ate * vec2(5.0, 4.0) * cabeca + vec2(-ate.x * 4.0, 0.0) * contas, max(cabeca, contas * 0.8));
}

// O desvio que a água da lente dá na imagem (xy) e quanto de gota tem ali (z).
vec3 desviarPelaLente(vec2 uv) {
  if (uTemLente < 0.01) return vec3(0.0);
  vec2 centrado = vec2((uv.x - 0.5) * uProporcao, uv.y - 0.5);
  vec3 grandes = gotasParadas(centrado, 6.0, 0.2);
  vec3 miudas = gotasParadas(centrado + 3.7, 17.0, 0.32);
  vec3 escorrem = gotasQueEscorrem(centrado + 9.0);
  vec2 desvio = grandes.xy * grandes.z + miudas.xy * miudas.z + escorrem.xy;
  return vec3(desvio / vec2(uProporcao, 1.0), max(max(grandes.z, miudas.z), escorrem.z)) * uTemLente;
}

vec3 passarProFilme(vec3 cor) {
  // Curva ACES na aproximação de Stephen Hill, com as matrizes de entrada e saída.
  cor = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * cor;
  vec3 a = cor * (cor + 0.0245786) - 0.000090537;
  vec3 b = cor * (0.983729 * cor + 0.4329510) + 0.238081;
  return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * (a / b), 0.0, 1.0);
}

vec3 emSrgb(vec3 cor) {
  return mix(cor * 12.92, 1.055 * pow(max(cor, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, cor));
}

void main() {
  vec2 doMeio = vUv - 0.5;
  // No turbo as cores se separam de leve na beira da lente.
  vec2 separa = doMeio * dot(doMeio, doMeio) * 0.016 * uVento;
  vec3 lente = desviarPelaLente(vUv);
  vec2 uv = clamp(vUv + lente.xy, 0.001, 0.999);
  vec3 cor = lerImagem(uv);
  if (uVento > 0.01) cor = vec3(lerImagem(uv - separa).r, cor.g, lerImagem(uv + separa).b);
  if (uTemNoAr > 0.5) cor += lerLuzNoAr(uv);
  // Sem o HDR, o que passa do branco é cortado: é por isso que luz forte vira mancha chapada.
  cor = mix(min(cor, vec3(1.0)), cor, uTemBrilho);
  cor += texture2D(uBrilho, uv).rgb * uForcaDoBrilho * uTemBrilho;
  cor += uCorDosRaios * medirRaios(uv) * 0.42 * uTemRaios;
  cor *= 1.0 + lente.z * 0.12;
  cor += vec3(0.75, 0.86, 1.0) * riscarVento(vUv) * uVento * 0.75;
  cor *= 1.0 - dot(doMeio, doMeio) * (0.62 + 0.3 * uVento);
  vec3 naTela = emSrgb(passarProFilme(cor * uExposicao * 1.55));
  // Cada clima puxa a sombra pra uma cor e a luz pra outra: no fim de tarde, azul e dourado.
  float claro = dot(naTela, vec3(0.299, 0.587, 0.114));
  naTela = mix(naTela, naTela * mix(uTomDaSombra, uTomDaLuz, smoothstep(0.08, 0.75, claro)), 0.8);
  naTela += (sortear(gl_FragCoord.xy + fract(uTempo) * 91.0) - 0.5) * 0.014;
  gl_FragColor = vec4(naTela, 1.0);
}
`;
