// Abre o jogo numa janela de verdade, do mesmo jeito que o jogar.cmd, e confere em que placa caiu, o ritmo e os efeitos.
//   node qa/na-placa-certa.cjs <pasta das fotos> [clima,clima...]
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');

const { chromium } = require(process.env.PLAYWRIGHT_PATH ?? path.join(process.env.LOCALAPPDATA ?? '', 'notebooklm-lab', 'node_modules', 'playwright'));
const [pasta, climas = 'sol,chuva,noite'] = process.argv.slice(2);
const ENDERECO = process.env.ENDERECO ?? 'http://localhost:8815/';
if (!pasta) throw new Error('passe a pasta das fotos');

(async () => {
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'jogo-de-carro-prova-'));
  const janela = await chromium.launchPersistentContext(perfil, { channel: 'chrome', headless: false, viewport: null, args: ['--mute-audio', '--force_high_performance_gpu', '--start-maximized'] });
  const pagina = janela.pages()[0] ?? await janela.newPage();
  for (const clima of climas.split(',')) {
    await pagina.goto(`${ENDERECO}?clima=${clima}`);
    await pagina.waitForFunction(() => document.body.dataset.tela === 'menu', null, { timeout: 60000 });
    await pagina.click('[data-acao="correr"]');
    await pagina.evaluate(() => { globalThis.provaDoJogo.jogo.estado.isAssistindo = true; });
    await pagina.waitForTimeout(7000);
    console.log(clima, await pagina.evaluate(lerRitmo));
    await pagina.screenshot({ path: path.join(pasta, `janela-${clima}.png`) });
  }
  await janela.close();
  fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
})();

/** Roda na página: a placa em que o jogo está desenhando, a nitidez, o ritmo e os efeitos desligados. */
function lerRitmo() {
  const { renderer, ritmo } = globalThis.provaDoJogo;
  const gl = renderer.getContext();
  const placa = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL).match(/, ([^,(]*)/)?.[1];
  const desligados = [...document.querySelectorAll('.efeito[aria-pressed="false"] strong')].map((peca) => peca.textContent);
  return `${placa}; ${ritmo.lerQuadrosPorSegundo()} quadros por segundo; tela ${renderer.domElement.width}x${renderer.domElement.height}; efeitos desligados: ${desligados.join(', ') || 'nenhum'}`;
}
