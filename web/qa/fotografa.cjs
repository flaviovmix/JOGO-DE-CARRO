// Tira fotos do jogo com o piloto de teste no volante, sem esperar o relógio.
//   node qa/fotografa.cjs <pasta de saída> [deitada|celular|empe] [metros,metros,...] [busca, ex.: ?qualidade=leve]
//   Junto do número: t liga o turbo (400t), l e c trocam a câmera (400c é a do capô, 400l a de longe).
const path = require('node:path');
const { abrirJogo, contarErros } = require('./navegador.cjs');

const [pasta, tela = 'deitada', metros = '60,400t,720,870,1400,1650,2100', busca = ''] = process.argv.slice(2);
if (!pasta) throw new Error('passe a pasta de saída');

(async () => {
  const { pagina, erros, isPronto, segundos, fechar } = await abrirJogo({ tela, busca });
  console.log('carregou em', segundos.toFixed(1), 's');
  if (isPronto) await tirarFotos(pagina);
  contarErros(erros);
  await fechar();
})();

async function tirarFotos(pagina) {
  await pagina.waitForTimeout(400);
  await pagina.screenshot({ path: path.join(pasta, `${tela}-menu.png`) });
  await pagina.evaluate(() => {
    globalThis.provaDoJogo.renderer.setAnimationLoop(null);
    document.querySelector('[data-acao="correr"]').click();
    globalThis.provaDoJogo.jogo.estado.isAssistindo = true;
  });
  for (const pedido of metros.split(',')) {
    const [, alvo, jeito] = pedido.match(/^(\d+)([tlc]?)$/);
    const estado = await pagina.evaluate(andarAte, { alvo: Number(alvo), jeito });
    await pagina.screenshot({ path: path.join(pasta, `${tela}-${alvo.padStart(4, '0')}${jeito}.png`) });
    console.log(pedido, JSON.stringify(estado));
  }
}

/** Roda dentro da página: o piloto anda até o metro pedido, e o último pedaço é desenhado quadro a quadro. */
function andarAte({ alvo, jeito }) {
  const { jogo, tracado, perseguicao, avancar, girar } = globalThis.provaDoJogo;
  const { estado } = jogo;
  jogo.nascer(alvo - 160);
  const { rumo } = estado.carro;
  Object.assign(estado.carro, { vx: Math.sin(rumo) * 22, vz: -Math.cos(rumo) * 22 });
  perseguicao.soltar();
  const vistas = { l: 1, c: 2 }[jeito] ?? 0;
  for (let i = 0; i < vistas; i += 1) perseguicao.trocarVista();
  const falta = () => tracado.normalizar(alvo - estado.carro.lugar.s + tracado.comprimento / 2) - tracado.comprimento / 2;
  for (let i = 0; i < 1500 && falta() > 0; i += 1) {
    if (jeito === 't') Object.assign(estado.carro.turbo, { carga: 0.6, forca: 1, isAtivo: true });
    avancar(1 / 60);
  }
  globalThis.relogioDeProva ??= 1000;
  for (let i = 0; i < 4; i += 1) {
    if (jeito === 't') Object.assign(estado.carro.turbo, { carga: 0.6, forca: 1, isAtivo: true });
    globalThis.relogioDeProva += 1000 / 60;
    girar(globalThis.relogioDeProva);
  }
  for (let i = vistas; i > 0 && i < 3; i += 1) perseguicao.trocarVista();
  const { carro } = estado;
  return { kmh: Math.round(carro.velocidade * 3.6), d: Number(carro.lugar.d.toFixed(1)), chao: carro.chao };
}
