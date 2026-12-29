// Derrapa na área com o freio de mão e fotografa a fumaça, as marcas e os cones voando.
//   node qa/derrapa.cjs <pasta de saída>
const path = require('node:path');
const { abrirJogo, contarErros } = require('./navegador.cjs');

const [pasta] = process.argv.slice(2);
if (!pasta) throw new Error('passe a pasta de saída');

(async () => {
  const { pagina, erros, isPronto, fechar } = await abrirJogo({ busca: '?lugar=pista' });
  if (isPronto) {
    await pagina.evaluate(() => {
      globalThis.provaDoJogo.renderer.setAnimationLoop(null);
      document.querySelector('[data-acao="correr"]').click();
    });
    await fotografar(pagina, 'cones', { s: 160, d: -45, kmh: 70, manobra: [[3.1, { acelera: 1 }]] });
    await fotografar(pagina, 'derrapada', { s: 300, d: -95, kmh: 85, manobra: [[0.45, { direcao: 1, freioDeMao: 1 }], [1.3, { direcao: 1, acelera: 1 }]] });
    await fotografar(pagina, 'grama', { s: 560, d: -11, kmh: 110, manobra: [[1.2, { acelera: 1, direcao: -0.25 }]] });
  }
  contarErros(erros);
  await fechar();
})();

async function fotografar(pagina, nome, pedido) {
  const estado = await pagina.evaluate(manobrar, pedido);
  await pagina.screenshot({ path: path.join(pasta, `manobra-${nome}.png`) });
  console.log(nome, JSON.stringify(estado));
}

/** Roda dentro da página: nasce no lugar pedido, já andando, e segue a lista de [segundos, comandos]. */
function manobrar({ s, d, kmh, manobra }) {
  const { jogo, mundo, perseguicao, desenhar } = globalThis.provaDoJogo;
  const parado = { direcao: 0, acelera: 0, freia: 0, freioDeMao: 0, turbo: false };
  jogo.nascer(s, d);
  const { carro } = jogo.estado;
  Object.assign(carro, { vx: (Math.sin(carro.rumo) * kmh) / 3.6, vz: (-Math.cos(carro.rumo) * kmh) / 3.6 });
  perseguicao.soltar();
  manobra.forEach(([segundos, comandos]) => {
    for (let t = 0; t < segundos; t += 1 / 60) {
      jogo.avancar({ ...parado, ...comandos }, 1 / 60);
      mundo.animar(jogo.estado, null, 1 / 60);
      perseguicao.acompanhar(jogo.estado.carro, mundo.carro.chassi, jogo.estado.tempo, 1 / 60);
      mundo.cenario.acompanhar(jogo.estado, perseguicao.camera, 1 / 60);
    }
  });
  desenhar(0);
  desenhar(1 / 60);
  const agora = jogo.estado.carro;
  return { kmh: Math.round(agora.velocidade * 3.6), torto: Math.round(agora.derrapagem * 57.3), chao: agora.chao };
}
