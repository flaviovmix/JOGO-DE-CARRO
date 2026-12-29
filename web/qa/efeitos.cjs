// Fotografa cada um dos 12 efeitos duas vezes no mesmo lugar: sem ele e com ele (os outros onze ligados nas duas).
//   node qa/efeitos.cjs <pasta> [clima] [efeito,efeito...]     clima: sol, chuva ou noite
const path = require('node:path');
const { abrirJogo, contarErros } = require('./navegador.cjs');

/** Onde cada efeito aparece melhor. `kmh` é a velocidade do carro na foto; `vista` põe a câmera em volta dele. */
const CENAS = {
  malha: { clima: 'sol', s: 17360, kmh: 0, vista: { graus: 150, longe: 5.2, altura: 1.35 } },
  materiais: { clima: 'sol', s: 17360, kmh: 0, vista: { graus: 28, longe: 4.6, altura: 1.1 } },
  normais: { clima: 'sol', s: 21060, kmh: 0, vista: { graus: 38, longe: 4.4, altura: 0.55, mira: -0.15 } },
  multidao: { clima: 'sol', s: 18590, kmh: 60 },
  sombras: { clima: 'sol', s: 17600, kmh: 60 },
  nuvens: { clima: 'sol', s: 21900, kmh: 60 },
  desfoque: { clima: 'sol', s: 17000, kmh: 210 },
  reflexo: { clima: 'chuva', s: 17420, kmh: 40 },
  particulas: { clima: 'chuva', s: 18100, kmh: 170 },
  luz: { clima: 'chuva', s: 19500, kmh: 40 },
  lente: { clima: 'chuva', s: 20900, kmh: 90 },
  brilho: { clima: 'noite', s: 17420, kmh: 40 },
};

const [pasta, clima = 'sol', pedidos] = process.argv.slice(2);
if (!pasta) throw new Error('passe a pasta de saída');

(async () => {
  const { pagina, erros, isPronto, fechar } = await abrirJogo({ busca: `?clima=${clima}` });
  const quais = pedidos ? pedidos.split(',') : Object.keys(CENAS).filter((id) => CENAS[id].clima === clima);
  if (isPronto) {
    await pagina.evaluate(() => {
      globalThis.provaDoJogo.renderer.setAnimationLoop(null);
      document.querySelector('[data-acao="correr"]').click();
      document.querySelectorAll('.tempos, .instrumentos, .atalhos, .aviso').forEach((peca) => { peca.style.display = 'none'; });
    });
    for (const id of quais) {
      await pagina.evaluate(porEmCena, CENAS[id]);
      for (const jeito of ['sem', 'com']) {
        await pagina.evaluate(revelar, { id, isLigado: jeito === 'com', vista: CENAS[id].vista });
        await pagina.screenshot({ path: path.join(pasta, `${id}-${jeito}.png`) });
      }
    }
  }
  contarErros(erros.filter((erro) => !erro.includes('X4122')));
  await fechar();
})();

/** Roda na página: larga o carro no lugar, na velocidade pedida, e anda um segundo pra encher a rua de água e de rastro. */
async function porEmCena({ s, kmh }) {
  const { jogo, mundo, avancar } = globalThis.provaDoJogo;
  jogo.nascer(s, 0);
  await mundo.cenario.montar(s, () => {}, () => Promise.resolve());
  const { carro } = jogo.estado;
  const v = kmh / 3.6;
  Object.assign(carro, { vx: Math.sin(carro.rumo) * v, vz: -Math.cos(carro.rumo) * v, velocidade: v });
  for (let i = 0; i < 80; i += 1) avancar(1 / 60);
}

/** Roda na página: o mesmo quadro, com o efeito ligado ou não. O tempo não anda entre as duas fotos. */
function revelar({ id, isLigado, vista }) {
  const { jogo, mundo, perseguicao, avancar, desenhar, aplicarEfeitos } = globalThis.provaDoJogo;
  aplicarEfeitos({ [id]: isLigado });
  avancar(0);
  if (vista) olharDeLado(vista);
  desenhar(1 / 60);
  mundo.cenario.acompanhar(jogo.estado, perseguicao.camera, 0);
  if (id === 'desfoque') {
    // O borrão compara com o quadro anterior: anda um quadro de verdade e volta.
    desenhar(1 / 60);
    avancar(1 / 60);
  }
  desenhar(1 / 60);

  function olharDeLado({ graus, longe, altura, mira = 0.55 }) {
    const { x, y, z, rumo } = jogo.estado.carro;
    const angulo = rumo + (graus * Math.PI) / 180;
    const { camera } = perseguicao;
    camera.position.set(x + Math.sin(angulo) * longe, y + altura, z - Math.cos(angulo) * longe);
    camera.lookAt(x, y + mira, z);
    camera.fov = 45;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }
}
