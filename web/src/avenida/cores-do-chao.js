/** As cores do chão da avenida, em pedaços de programa que a rua e o trecho do BarraShopping usam. Pedem `uRelevo`. */

/** O chão do canteiro e os fios de grama leem a mesma conta: o fio nasce na cor do que está embaixo. */
export const COR_DO_GRAMADO_DA_AVENIDA = /* glsl */`
vec3 lerCorDoGramado(sampler2D relevo, vec2 lugar) {
  float largo = texture2D(relevo, lugar * 0.0071).a;
  float medio = texture2D(relevo, lugar * 0.043).a;
  vec3 verde = mix(vec3(0.088, 0.128, 0.026), vec3(0.185, 0.225, 0.062), medio);
  return mix(verde, vec3(0.3, 0.25, 0.12), smoothstep(0.44, 0.72, largo) * 0.6);
}
`;

export const CORES_DO_CHAO = /* glsl */`
float traco(float distancia, float meiaLargura) {
  float borda = fwidth(distancia) + 0.003;
  return (1.0 - smoothstep(meiaLargura - borda, meiaLargura + borda, abs(distancia))) * min(1.0, meiaLargura * 3.0 / borda);
}

vec3 corDoAsfaltoDaRua(vec2 lugar, vec4 grao, float larga, float naFaixa) {
  float mancha = texture2D(uRelevo, lugar * 0.013).a;
  float remendo = texture2D(uRelevo, lugar * vec2(0.047, 0.051)).a;
  vec3 cor = mix(vec3(0.235, 0.218, 0.193), vec3(0.355, 0.33, 0.29), mancha) * (0.72 + 0.42 * grao.b);
  cor *= mix(1.0, 0.86, smoothstep(0.6, 0.63, remendo) * 0.7);
  // Dois trilhos mais lisos por faixa, onde o pneu passa, e o óleo no meio.
  float trilho = exp(-pow((abs(naFaixa - 0.5) - 0.23) / 0.09, 2.0));
  float oleo = exp(-pow((naFaixa - 0.5) / 0.09, 2.0));
  return cor * (1.0 - 0.13 * trilho - 0.2 * oleo * larga);
}

${COR_DO_GRAMADO_DA_AVENIDA}

vec3 corDoConcreto(vec2 lugar, vec4 grao, vec3 claro) {
  float mancha = texture2D(uRelevo, lugar * 0.031).a;
  return claro * (0.68 + 0.5 * mancha) * (0.86 + 0.22 * grao.b);
}
`;
