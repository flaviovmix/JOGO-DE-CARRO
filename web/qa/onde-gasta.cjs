// O raio-x do processador: roda o jogo alguns segundos e diz que funções gastam o tempo de cada quadro.
//   node qa/onde-gasta.cjs [celular|deitada] [busca] [segundos]
const { abrirJogo, contarErros } = require('./navegador.cjs');

const [tela = 'celular', busca = '', segundos = '5'] = process.argv.slice(2);
const QUANTAS = 22;

(async () => {
  const { pagina, erros, isPronto, fechar } = await abrirJogo({ tela, busca });
  if (isPronto) {
    await pagina.evaluate(() => {
      document.querySelector('[data-acao="correr"]').click();
      globalThis.provaDoJogo.jogo.estado.isAssistindo = true;
      globalThis.quadros = 0;
      const contar = () => { globalThis.quadros += 1; requestAnimationFrame(contar); };
      requestAnimationFrame(contar);
    });
    await pagina.waitForTimeout(2500);
    const controle = await pagina.context().newCDPSession(pagina);
    await controle.send('Profiler.enable');
    await controle.send('Profiler.setSamplingInterval', { interval: 200 });
    const antes = await pagina.evaluate(() => globalThis.quadros);
    await controle.send('Profiler.start');
    await pagina.waitForTimeout(Number(segundos) * 1000);
    const { profile } = await controle.send('Profiler.stop');
    mostrar(profile, (await pagina.evaluate(() => globalThis.quadros)) - antes);
  }
  contarErros(erros.filter((erro) => !erro.includes('X4122')));
  await fechar();
})();

function mostrar({ nodes, samples, timeDeltas }, quadros) {
  const porNo = new Map();
  samples.forEach((id, i) => porNo.set(id, (porNo.get(id) ?? 0) + timeDeltas[i] / 1000));
  const porFuncao = new Map();
  nodes.forEach(({ id, callFrame: { functionName, url, lineNumber, columnNumber } }) => {
    const nome = `${functionName || '(sem nome)'} ${url.split('/').pop()}:${lineNumber + 1}${url.includes('three') ? `:${columnNumber}` : ''}`;
    porFuncao.set(nome, (porFuncao.get(nome) ?? 0) + (porNo.get(id) ?? 0));
  });
  console.log(`${quadros} quadros; milissegundos por quadro em cada função:`);
  [...porFuncao].sort((a, b) => b[1] - a[1]).slice(0, QUANTAS).forEach(([nome, ms]) => console.log((ms / quadros).toFixed(2).padStart(7), nome));
}
