// Mede os quadros por segundo com o piloto dando a volta no relógio de verdade.
//   node qa/ritmo.cjs [deitada|celular|empe] [segundos] [freio do processador, ex.: 4] [busca]
const { abrirJogo, contarErros } = require('./navegador.cjs');

const [tela = 'deitada', segundos = '22', freio = '1', busca = ''] = process.argv.slice(2);

(async () => {
  const { pagina, erros, isPronto, fechar } = await abrirJogo({ tela, busca });
  if (isPronto) {
    const controle = await pagina.context().newCDPSession(pagina);
    await controle.send('Emulation.setCPUThrottlingRate', { rate: Number(freio) });
    await pagina.evaluate(largar);
    await pagina.waitForTimeout(Number(segundos) * 1000);
    const { tempos, nitidez, chamadas, triangulos, desenhados } = await pagina.evaluate(() => {
      const { ritmo, renderer } = globalThis.provaDoJogo;
      return { tempos: globalThis.quadrosContados, nitidez: ritmo.lerNitidez(), chamadas: renderer.info.render.calls, triangulos: renderer.info.render.triangles, desenhados: globalThis.quadrosContados.length };
    });
    // Os primeiros dois segundos são a página se ajeitando.
    const valendo = tempos.slice(120).sort((a, b) => a - b);
    const porSegundo = (fracao) => (1000 / valendo[Math.floor((valendo.length - 1) * fracao)]).toFixed(0);
    console.log(`${tela}, processador ${freio}x mais lento: mediana ${porSegundo(0.5)}, pior de cada vinte ${porSegundo(0.95)}, pior de cada cem ${porSegundo(0.99)} quadros por segundo; nitidez ${nitidez.toFixed(2)}; ${valendo.length} quadros medidos`);
    console.log(`por quadro: ${Math.round(chamadas / desenhados)} pedidos, ${Math.round(triangulos / desenhados / 1000)} mil triângulos`);
  }
  contarErros(erros.filter((erro) => !erro.includes('X4122')));
  await fechar();
})();

/** Roda dentro da página: o piloto no volante, a câmera do jogo e a contagem de quadros. */
function largar() {
  document.querySelector('[data-acao="correr"]').click();
  globalThis.provaDoJogo.jogo.estado.isAssistindo = true;
  const { info } = globalThis.provaDoJogo.renderer;
  info.autoReset = false;
  info.reset();
  globalThis.quadrosContados = [];
  let antes = performance.now();
  const contar = (agora) => {
    globalThis.quadrosContados.push(agora - antes);
    antes = agora;
    requestAnimationFrame(contar);
  };
  requestAnimationFrame(contar);
}
