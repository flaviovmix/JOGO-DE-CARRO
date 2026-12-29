// O navegador de prova, igual pra todas as provas: sem janela, sem som, e na placa de vídeo em que o Chrome comum abre.
// Notebook com duas placas: o Chrome usa a fraca. PLACA=forte força a boa; prova de ritmo vale é na de sempre.
const path = require('node:path');

const PLAYWRIGHT = process.env.PLAYWRIGHT_PATH ?? path.join(process.env.LOCALAPPDATA ?? '', 'notebooklm-lab', 'node_modules', 'playwright');
const ENDERECO = process.env.ENDERECO ?? 'http://localhost:8815/';
const PLACA_FORTE = process.env.PLACA === 'forte' ? ['--use-angle=d3d11', '--force_high_performance_gpu'] : [];
const TELAS = {
  dele: { viewport: { width: 1536, height: 730 }, deviceScaleFactor: 1.25 }, // o Chrome aberto na tela do notebook
  deitada: { viewport: { width: 1280, height: 720 } },
  cheia: { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1.25 },
  celular: { viewport: { width: 852, height: 393 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  empe: { viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};

/** Abre o jogo e espera o menu. Devolve a página, a lista de erros e quem fecha tudo. */
async function abrirJogo({ tela = 'deitada', busca = '' } = {}) {
  const { chromium } = require(PLAYWRIGHT);
  const navegador = await chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--enable-gpu', '--ignore-gpu-blocklist', ...PLACA_FORTE] });
  const pagina = await navegador.newPage(TELAS[tela]);
  const erros = [];
  pagina.on('console', (linha) => { if (['error', 'warning'].includes(linha.type())) erros.push(`${linha.type()}: ${linha.text().slice(0, 1400)}`); });
  pagina.on('pageerror', (erro) => erros.push(`quebrou: ${erro.message}\n${erro.stack?.slice(0, 600)}`));
  const comeco = Date.now();
  await pagina.goto(ENDERECO + busca);
  const isPronto = await pagina.waitForFunction(() => document.body.dataset.tela === 'menu', null, { timeout: 60000 }).then(() => true, () => false);
  if (!isPronto) erros.push('não chegou no menu');
  return { pagina, erros, isPronto, segundos: (Date.now() - comeco) / 1000, fechar: () => navegador.close() };
}

function contarErros(erros) {
  console.log(erros.length ? [...new Set(erros)].slice(0, 10).join('\n') : 'sem erro no console');
}

module.exports = { abrirJogo, contarErros };
