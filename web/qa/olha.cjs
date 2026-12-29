// Fotografa a avenida sem o carro, de onde passaria o carro do Street View, pra pôr do lado da foto real.
//   node qa/olha.cjs <pasta> <metros:graus:altura[:lado],...>   graus: 0 é pra frente, 90 à direita; altura da câmera em m
const path = require('node:path');
const { abrirJogo, contarErros } = require('./navegador.cjs');

const [pasta, vistas = '17420:-28:2.6,18500:0:2.6', busca = ''] = process.argv.slice(2);
if (!pasta) throw new Error('passe a pasta de saída');

(async () => {
  const { pagina, erros, isPronto, fechar } = await abrirJogo({ busca });
  if (isPronto) {
    await pagina.evaluate(() => {
      globalThis.provaDoJogo.renderer.setAnimationLoop(null);
      document.querySelector('[data-acao="correr"]').click();
      document.querySelectorAll('.tempos, .instrumentos, .atalhos').forEach((peca) => { peca.hidden = true; });
    });
    for (const vista of vistas.split(',')) {
      const [s, graus, altura, lado = 1.5] = vista.split(':').map(Number);
      await pagina.evaluate(olharDe, { s, graus, altura, lado });
      await pagina.screenshot({ path: path.join(pasta, `olha-${s}-${graus}.png`) });
    }
  }
  contarErros(erros.filter((erro) => !erro.includes('X4122')));
  await fechar();
})();

/** Roda dentro da página: monta o pedaço da avenida e desenha um quadro de lá. */
async function olharDe({ s, graus, altura, lado }) {
  const { jogo, mundo, tracado, perseguicao, avancar, desenhar } = globalThis.provaDoJogo;
  globalThis.provaDoJogo.esconderCarro();
  jogo.nascer(s, 0);
  await mundo.cenario.montar(s, () => {}, () => Promise.resolve());
  avancar(1 / 60);
  const { x, y, z, rumo } = tracado.posicionar(s, lado);
  const angulo = rumo + (graus * Math.PI) / 180;
  const { camera } = perseguicao;
  camera.position.set(x, y + altura, z);
  camera.lookAt(x + Math.sin(angulo) * 50, y + altura + 4, z - Math.cos(angulo) * 50);
  camera.fov = 62;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  mundo.cenario.acompanhar(jogo.estado, camera, 0);
  desenhar(0);
  desenhar(0);
}
