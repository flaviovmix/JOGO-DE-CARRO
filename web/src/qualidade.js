const PERFIS = {
  alta: {
    nome: 'alta', nitidezMaxima: 1.5, amostras: 4, temDesfoque: true,
    larguraDoPanorama: 2048, passosDaNuvem: 44, tamanhoDaSombra: 2048, sombraLarga: 4096,
    saltoDoTerreno: 1, arvores: 2600, fiosDeGrama: 26000, alcanceDaGrama: 78, torcedores: 2400, fumaca: 420, faiscas: 260,
    densidadeDasPlantas: 1, carrosNoTransito: 90, avenida: { naFrente: 1500, atras: 480, prediosAte: 5200 },
  },
  leve: {
    nome: 'leve', nitidezMaxima: 1.25, amostras: 2, temDesfoque: false,
    larguraDoPanorama: 1024, passosDaNuvem: 26, tamanhoDaSombra: 1024, sombraLarga: 2048,
    saltoDoTerreno: 2, arvores: 1000, fiosDeGrama: 7000, alcanceDaGrama: 46, torcedores: 900, fumaca: 160, faiscas: 100,
    densidadeDasPlantas: 0.55, carrosNoTransito: 36, avenida: { naFrente: 850, atras: 300, prediosAte: 2600 },
  },
};
const LENTO = 1 / 44;
const FOLGADO = 1 / 57;
const NITIDEZ_MINIMA = 0.55;

/** Celular começa no perfil leve. `?qualidade=alta` ou `leve` no endereço força um dos dois. */
export function escolherPerfil() {
  const pedido = new URLSearchParams(location.search).get('qualidade');
  if (Object.hasOwn(PERFIS, pedido ?? '')) return PERFIS[pedido];
  return matchMedia('(pointer: coarse)').matches ? PERFIS.leve : PERFIS.alta;
}

/** Mede o ritmo e mexe na nitidez aos poucos: antes perder ponto na tela do que perder quadro. */
export function criarVigiaDoRitmo(perfil, aoMudarNitidez) {
  const nitidezCheia = Math.min(devicePixelRatio, perfil.nitidezMaxima);
  let nitidez = nitidezCheia;
  let media = 1 / 60;
  let espera = 2;

  function medir(dt) {
    media += (dt - media) * 0.04;
    espera -= dt;
    if (espera > 0) return;
    if (media > LENTO && nitidez > NITIDEZ_MINIMA) mudar(nitidez * 0.85);
    else if (media < FOLGADO && nitidez < nitidezCheia) mudar(nitidez * 1.08);
  }

  function mudar(nova) {
    nitidez = Math.max(NITIDEZ_MINIMA, Math.min(nitidezCheia, nova));
    espera = 1.5;
    aoMudarNitidez();
  }

  return { medir, lerNitidez: () => nitidez, lerQuadrosPorSegundo: () => Math.round(1 / media) };
}
