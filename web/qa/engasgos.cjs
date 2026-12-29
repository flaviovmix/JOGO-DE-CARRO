// Corre de verdade pela avenida (acelerador no fundo) e lista cada quadro que demorou, com quanto foi conta do jogo.
//   node qa/engasgos.cjs [segundos] [busca] [tela]
const { abrirJogo, contarErros } = require('./navegador.cjs');

const [segundos = '20', busca = '', tela = 'deitada'] = process.argv.slice(2);

(async () => {
  const { pagina, erros, isPronto, fechar } = await abrirJogo({ busca, tela });
  if (isPronto) {
    await pagina.evaluate(correr);
    await pagina.waitForTimeout(Number(segundos) * 1000);
    const { lentos, quadros, partes, kmh, s } = await pagina.evaluate(() => {
      const { carro } = globalThis.provaDoJogo.jogo.estado;
      return { ...globalThis.engasgos, kmh: carro.velocidade * 3.6, s: carro.lugar.s };
    });
    const ordenados = quadros.sort((a, b) => a - b);
    const porSegundo = (fracao) => (1000 / ordenados[Math.floor((ordenados.length - 1) * fracao)]).toFixed(0);
    console.log(`${ordenados.length} quadros até o km ${(s / 1000).toFixed(1)}, a ${kmh.toFixed(0)} km/h: mediana ${porSegundo(0.5)}, pior de cada cem ${porSegundo(0.99)}; ${lentos.length} acima de 25 ms`);
    console.log(lentos.slice(0, 26).join('\n'));
    console.table(partes);
  }
  contarErros(erros.filter((erro) => !erro.includes('X4122')));
  await fechar();
})();

/** Roda dentro da página: mede cada parte do quadro e guarda os quadros lentos. */
function correr() {
  const { jogo, mundo, renderer } = globalThis.provaDoJogo;
  const { dirigir } = jogo.piloto;
  document.querySelector('[data-acao="correr"]').click();
  jogo.estado.isAssistindo = true;
  jogo.piloto.dirigir = (carro) => ({ ...dirigir(carro), acelera: 1, freia: 0 });
  const partes = {};
  const noQuadro = {};
  const medir = (dono, nome, apelido) => {
    const original = dono[nome];
    partes[apelido] = { 'média (ms)': 0, 'pior (ms)': 0, vezes: 0 };
    dono[nome] = function medida(...argumentos) {
      const comeco = performance.now();
      const resposta = original.apply(this, argumentos);
      const demorou = performance.now() - comeco;
      const parte = partes[apelido];
      parte.vezes += 1;
      parte['média (ms)'] += (demorou - parte['média (ms)']) / parte.vezes;
      parte['pior (ms)'] = Math.max(parte['pior (ms)'], demorou);
      noQuadro[apelido] = (noQuadro[apelido] ?? 0) + demorou;
      return resposta;
    };
  };
  medir(jogo, 'avancar', 'física');
  medir(mundo.cenario, 'acompanhar', 'cenário');
  medir(renderer, 'render', 'pedidos à placa');
  globalThis.engasgos = { lentos: [], quadros: [], partes };
  let [antes, programas] = [performance.now(), renderer.info.programs.length];
  const contar = (agora) => {
    const demorou = agora - antes;
    if (globalThis.engasgos.quadros.length > 30 && demorou > 25) {
      const contas = Object.entries(noQuadro).map(([nome, ms]) => `${nome} ${ms.toFixed(1)}`).join(', ');
      globalThis.engasgos.lentos.push(`km ${(jogo.estado.carro.lugar.s / 1000).toFixed(2)}: ${demorou.toFixed(0)} ms (${contas})${renderer.info.programs.length !== programas ? ' PROGRAMA NOVO' : ''}`);
    }
    globalThis.engasgos.quadros.push(demorou);
    Object.keys(noQuadro).forEach((nome) => { noQuadro[nome] = 0; });
    [antes, programas] = [agora, renderer.info.programs.length];
    requestAnimationFrame(contar);
  };
  requestAnimationFrame(contar);
}
