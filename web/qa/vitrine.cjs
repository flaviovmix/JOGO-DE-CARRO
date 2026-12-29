// Fotografa o carro parado na largada, de vários lados, pra conferir a lataria.
//   node qa/vitrine.cjs <pasta de saída> [graus:altura:distância,...] [busca]  0 é por trás, 90 pela direita, 180 de frente
const path = require('node:path');
const { abrirJogo, contarErros } = require('./navegador.cjs');

const [pasta, lados = '20:1.3:5,90:1:5.4,155:1.2:5,200:2.6:5.5', busca = ''] = process.argv.slice(2);
if (!pasta) throw new Error('passe a pasta de saída');

(async () => {
  const { pagina, erros, isPronto, fechar } = await abrirJogo({ busca });
  if (isPronto) {
    await pagina.evaluate(() => {
      globalThis.provaDoJogo.renderer.setAnimationLoop(null);
      document.querySelector('[data-acao="correr"]').click();
      document.querySelectorAll('.tempos, .instrumentos, .atalhos').forEach((peca) => { peca.hidden = true; });
    });
    for (const [i, lado] of lados.split(',').entries()) {
      await pagina.evaluate(olharDe, lado.split(':').map(Number));
      await pagina.screenshot({ path: path.join(pasta, `vitrine-${i + 1}.png`) });
    }
  }
  contarErros(erros);
  await fechar();
})();

/** Roda dentro da página: põe a câmera em volta do carro e desenha um quadro. */
function olharDe([graus, altura, distancia]) {
  const { jogo, perseguicao, avancar, desenhar } = globalThis.provaDoJogo;
  for (let i = 0; i < 20; i += 1) avancar(1 / 60);
  const { x, y, z, rumo } = jogo.estado.carro;
  const angulo = rumo + Math.PI + (graus * Math.PI) / 180;
  const { camera } = perseguicao;
  camera.position.set(x + Math.sin(angulo) * distancia, y + altura, z - Math.cos(angulo) * distancia);
  camera.lookAt(x, y + 0.62, z);
  camera.fov = 34;
  camera.updateProjectionMatrix();
  desenhar(0);
  desenhar(0);
}
