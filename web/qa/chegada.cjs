// Larga do Jardim Oceânico e vai com o piloto de teste até o túnel do Joá: confere o cronômetro, o aviso, o recorde e o
// carro parando sozinho. Fotografa a chegada e a câmera do capô.
//   node qa/chegada.cjs <pasta de saída> [busca]
const path = require('node:path');
const { abrirJogo, contarErros } = require('./navegador.cjs');

const [pasta, busca = ''] = process.argv.slice(2);
if (!pasta) throw new Error('passe a pasta de saída');
const conferir = (nome, isCerto, medida) => console.log(`${isCerto ? 'certo ' : 'FALHOU'} ${nome}: ${medida}`);

(async () => {
  const { pagina, erros, isPronto, fechar } = await abrirJogo({ busca });
  if (isPronto) await provar(pagina);
  contarErros(erros.filter((erro) => !erro.includes('X4122')));
  await fechar();
})();

async function provar(pagina) {
  await pagina.click('[data-opcao="oceanico"]');
  await pagina.waitForFunction(() => globalThis.provaDoJogo.jogo.estado.carro.lugar.s > 20900, null, { timeout: 20000 });
  await pagina.waitForTimeout(1500);
  await pagina.evaluate(() => {
    globalThis.provaDoJogo.renderer.setAnimationLoop(null);
    localStorage.clear();
    document.querySelector('[data-acao="correr"]').click();
    document.querySelector('.atalhos [data-acao="camera"]').click();
    document.querySelector('.atalhos [data-acao="camera"]').click();
  });
  await pagina.evaluate(dirigir, 6);
  await pagina.screenshot({ path: path.join(pasta, 'chegada-capo.png') });
  await pagina.evaluate(() => document.querySelector('.atalhos [data-acao="camera"]').click());
  const fim = await pagina.evaluate(dirigir, 150);
  await pagina.screenshot({ path: path.join(pasta, 'chegada-joa.png') });
  conferir('chega no Joá', fim.isNoFim, `${fim.tempo.toFixed(1)} s desde o Jardim Oceânico, no km ${(fim.s / 1000).toFixed(2)}`);
  conferir('avisa na tela', fim.aviso.length > 0, `"${fim.aviso}"`);
  conferir('guarda o recorde', fim.guardado, 'no navegador');
  conferir('para sozinho', fim.kmh < 3, `${fim.kmh.toFixed(0)} km/h`);
}

/** Roda na página: o piloto no volante, passo a passo, até chegar e parar ou acabar o tempo (em segundos de jogo). */
async function dirigir(segundos) {
  const { jogo, mundo, perseguicao, desenhar } = globalThis.provaDoJogo;
  const { estado } = jogo;
  let aviso = document.querySelector('.aviso').textContent;
  let parado = 0;
  for (let i = 0; i < segundos * 60 && parado < 40; i += 1) {
    const comandos = { ...jogo.piloto.dirigir(estado.carro), acelera: 1, freia: 0, turbo: true };
    const evento = jogo.avancar(comandos, 1 / 60);
    if (evento?.evento === 'chegou') aviso = `chegou em ${evento.tempo.toFixed(1)} s${evento.isRecorde ? ', recorde' : ''}`;
    mundo.animar(estado, jogo.lerFantasma(), 1 / 60);
    perseguicao.acompanhar(estado.carro, mundo.carro.chassi, estado.tempo, 1 / 60);
    if (i % 5 === 0) mundo.cenario.acompanhar(estado, perseguicao.camera, 1 / 12);
    if (jogo.volta.isNoFim && estado.carro.velocidade < 1) parado += 1;
  }
  await mundo.cenario.montar(estado.carro.lugar.s, () => {}, () => Promise.resolve());
  mundo.cenario.acompanhar(estado, perseguicao.camera, 0);
  desenhar(0);
  desenhar(0);
  return { isNoFim: jogo.volta.isNoFim === true, tempo: jogo.volta.tempo, s: estado.carro.lugar.s, kmh: estado.carro.velocidade * 3.6, aviso, guardado: Object.keys(localStorage).length > 0 };
}
