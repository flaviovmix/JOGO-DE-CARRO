// Puxa o freio de mão numa curva em dois lugares da avenida e mede quanto o carro sai de lado, sem esperar o relógio.
//   node qa/freio-de-mao.cjs [busca]
const { abrirJogo, contarErros } = require('./navegador.cjs');

const [busca = ''] = process.argv.slice(2);

(async () => {
  const { pagina, erros, isPronto, fechar } = await abrirJogo({ busca });
  if (isPronto) {
    for (const [s, kmh] of [[17500, 70], [17500, 100], [21050, 100]]) {
      const { graus, chao } = await pagina.evaluate(puxar, { s, kmh });
      console.log(`${graus > 14 ? 'certo ' : 'FALHOU'} a ${kmh} km/h no km ${(s / 1000).toFixed(1)}: ${graus.toFixed(0)} graus de lado, no ${chao}`);
    }
  }
  contarErros(erros.filter((erro) => !erro.includes('X4122')));
  await fechar();
})();

/** Roda na página: nasce na velocidade pedida, vira e puxa a mão por meio segundo, e devolve o maior ângulo. */
function puxar({ s, kmh }) {
  const { jogo, renderer } = globalThis.provaDoJogo;
  renderer.setAnimationLoop(null);
  jogo.recomecar({ isAssistindo: false });
  jogo.nascer(s, -3);
  const { carro } = jogo.estado;
  const v = kmh / 3.6;
  Object.assign(carro, { vx: Math.sin(carro.rumo) * v, vz: -Math.cos(carro.rumo) * v, velocidade: v });
  let [maior, chao] = [0, ''];
  for (let i = 0; i < 80; i += 1) {
    jogo.avancar({ direcao: 1, acelera: i > 30 ? 1 : 0, freia: 0, freioDeMao: i < 30 ? 1 : 0, turbo: false }, 1 / 60);
    const graus = Math.abs(jogo.estado.carro.derrapagem) * 57.3;
    if (graus > maior) [maior, chao] = [graus, jogo.estado.carro.chao];
  }
  return { graus: maior, chao };
}
