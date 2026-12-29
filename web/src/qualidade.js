const PERFIS = {
  alta: {
    nome: 'alta', nitidezMaxima: 1.5, amostras: 4, temDesfoque: true,
    larguraDoPanorama: 2048, passosDaNuvem: 44, tamanhoDaSombra: 2048, sombraLarga: 4096,
    saltoDoTerreno: 1, arvores: 2600, fiosDeGrama: 26000, alcanceDaGrama: 78, torcedores: 2400, fumaca: 420, faiscas: 260,
    densidadeDasPlantas: 1, densidadeDaGente: 1, carrosNoTransito: 90, gotas: 13000, borrifo: 1600, escalaDoReflexo: 0.36, reflexoACada: 1, plantaRefleteAte: 260, avenida: { naFrente: 1500, atras: 480, prediosAte: 5200 },
  },
  leve: {
    nome: 'leve', nitidezMaxima: 1.25, amostras: 2, temDesfoque: false,
    larguraDoPanorama: 1024, passosDaNuvem: 26, tamanhoDaSombra: 1024, sombraLarga: 2048,
    saltoDoTerreno: 2, arvores: 1000, fiosDeGrama: 7000, alcanceDaGrama: 46, torcedores: 900, fumaca: 160, faiscas: 100,
    densidadeDasPlantas: 0.55, densidadeDaGente: 0.45, carrosNoTransito: 36, gotas: 4200, borrifo: 480, escalaDoReflexo: 0.28, reflexoACada: 2, plantaRefleteAte: 0, avenida: { naFrente: 850, atras: 300, prediosAte: 2600 },
  },
};
const LENTO = 1 / 44;
const FOLGADO = 1 / 57;
const NITIDEZ_MINIMA = 0.55;
const NITIDEZ_NO_MOLHADO = 1;

/** Celular começa no perfil leve. `?qualidade=alta` ou `leve` no endereço força um dos dois. */
export function escolherPerfil() {
  const pedido = new URLSearchParams(location.search).get('qualidade');
  if (Object.hasOwn(PERFIS, pedido ?? '')) return PERFIS[pedido];
  return matchMedia('(pointer: coarse)').matches ? PERFIS.leve : PERFIS.alta;
}

/**
 * Mede o ritmo e mexe na nitidez aos poucos: antes perder ponto na tela do que perder quadro. Se nem na menor nitidez
 * o aparelho acompanha, `aoNaoAguentar` é chamado (uma vez) pra tirar o que mais pesa.
 */
export function criarVigiaDoRitmo(perfil, clima, { aoMudarNitidez, aoNaoAguentar }) {
  // Na rua molhada a cena é desenhada duas vezes: a tela já começa um pouco menos nítida, em vez de tropeçar pra chegar lá.
  const nitidezCheia = Math.min(devicePixelRatio, clima.molhado > 0 ? NITIDEZ_NO_MOLHADO : perfil.nitidezMaxima);
  let nitidez = nitidezCheia;
  let media = 1 / 60;
  let espera = 2;
  let desistiu = false;

  function medir(dt) {
    media += (dt - media) * 0.04;
    espera -= dt;
    if (espera > 0) return;
    if (media > LENTO && nitidez > NITIDEZ_MINIMA) mudar(nitidez * 0.85);
    else if (media > LENTO && !desistiu) desistir();
    else if (media < FOLGADO && nitidez < nitidezCheia) mudar(nitidez * 1.08);
  }

  function desistir() {
    desistiu = true;
    espera = 1.5;
    aoNaoAguentar();
  }

  function mudar(nova) {
    nitidez = Math.max(NITIDEZ_MINIMA, Math.min(nitidezCheia, nova));
    espera = 1.5;
    aoMudarNitidez();
  }

  return { medir, lerNitidez: () => nitidez, lerQuadrosPorSegundo: () => Math.round(1 / media) };
}
