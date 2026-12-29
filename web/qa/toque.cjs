// Joga com os dedos no celular simulado: dois dedos ao mesmo tempo, como de verdade.
//   node qa/toque.cjs [celular|empe]
const { abrirJogo, contarErros } = require('./navegador.cjs');

const [tela = 'celular'] = process.argv.slice(2);
const conferir = (nome, isCerto, medida) => console.log(`${isCerto ? 'certo ' : 'FALHOU'} ${nome}: ${medida}`);

(async () => {
  const { pagina, erros, isPronto, fechar } = await abrirJogo({ tela });
  if (isPronto) await tocar(pagina);
  contarErros(erros.filter((erro) => !erro.includes('X4122')));
  await fechar();
})();

async function tocar(pagina) {
  const controle = await pagina.context().newCDPSession(pagina);
  const ler = () => pagina.evaluate(() => {
    const { carro } = globalThis.provaDoJogo.jogo.estado;
    return { kmh: carro.velocidade * 3.6, rumo: carro.rumo, carga: carro.turbo.carga };
  });
  const segurar = async (comandos, milissegundos) => {
    const dedos = [];
    for (const [id, comando] of comandos.entries()) {
      const { x, y, width, height } = await pagina.locator(`[data-comando="${comando}"]`).boundingBox();
      dedos.push({ x: x + width / 2, y: y + height / 2, id });
    }
    await controle.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: dedos });
    await pagina.waitForTimeout(milissegundos);
    const depois = await ler();
    await controle.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    return depois;
  };

  await pagina.tap('[data-acao="correr"]');
  await pagina.waitForTimeout(3000);
  const sozinho = await ler();
  conferir('acelera sozinho', sozinho.kmh > 45, `${sozinho.kmh.toFixed(0)} km/h em 3 s`);
  const doisDedos = await segurar(['direita', 'turbo'], 900);
  conferir('virar e turbo juntos', doisDedos.rumo > sozinho.rumo + 0.1 && doisDedos.carga < 0.9, `virou ${((doisDedos.rumo - sozinho.rumo) * 57.3).toFixed(0)} graus, carga ${doisDedos.carga.toFixed(2)}`);
  const freou = await segurar(['freia'], 600);
  conferir('freio', freou.kmh < doisDedos.kmh - 20, `de ${doisDedos.kmh.toFixed(0)} pra ${freou.kmh.toFixed(0)} km/h`);
  const pequenos = await pagina.evaluate(() => [...document.querySelectorAll('.toque button, .atalho')].filter((botao) => botao.getBoundingClientRect().height < 44).length);
  conferir('botões grandes o bastante', pequenos === 0, `${pequenos} menores que 44 pontos`);
}
