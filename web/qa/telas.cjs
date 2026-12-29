// Fotografa as telas do jogo (menu, correndo, pausa e o painel dos efeitos) num tamanho de tela.
//   node qa/telas.cjs <pasta> [deitada|celular|empe] [busca]
const path = require('node:path');
const { abrirJogo, contarErros } = require('./navegador.cjs');

const [pasta, tela = 'deitada', busca = ''] = process.argv.slice(2);
if (!pasta) throw new Error('passe a pasta de saída');

(async () => {
  const { pagina, erros, isPronto, fechar } = await abrirJogo({ tela, busca });
  const fotografar = (nome) => pagina.screenshot({ path: path.join(pasta, `tela-${tela}-${nome}.png`) });
  if (isPronto) {
    await pagina.waitForTimeout(500);
    await fotografar('menu');
    await pagina.click('[data-acao="correr"]');
    await pagina.evaluate(() => { globalThis.provaDoJogo.jogo.estado.isAssistindo = true; });
    await pagina.waitForTimeout(3500);
    await fotografar('correndo');
    await pagina.click('.atalhos [data-acao="pausar"]');
    await pagina.waitForTimeout(300);
    await fotografar('pausa');
    console.log('pausa', await pagina.evaluate(medirTelas));
    await pagina.click('.pausa [data-acao="efeitos"]');
    await pagina.waitForTimeout(300);
    await fotografar('efeitos');
    console.log('efeitos', await pagina.evaluate(medirTelas));
  }
  contarErros(erros.filter((erro) => !erro.includes('X4122')));
  await fechar();
})();

/** Roda na página: algum botão visível saiu da tela ou ficou pequeno demais pro dedo? */
function medirTelas() {
  const visiveis = [...document.querySelectorAll('button')].filter((peca) => peca.offsetParent !== null);
  const problemas = visiveis.filter((peca) => {
    const { left, right, height } = peca.getBoundingClientRect();
    return left < -1 || right > innerWidth + 1 || height < 40;
  });
  return { botoes: visiveis.length, foraOuPequenos: problemas.map((peca) => peca.textContent.trim().slice(0, 30)), rolaDeLado: document.documentElement.scrollWidth > innerWidth };
}
