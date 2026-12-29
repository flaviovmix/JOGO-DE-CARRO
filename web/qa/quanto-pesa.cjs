// Quanto custa cada quadro na placa que o Chrome usa de verdade, com tudo e sem cada efeito. Espera a placa acabar cada
// quadro, então mede o trabalho inteiro e não depende do relógio da tela.
//   node qa/quanto-pesa.cjs [busca] [efeito,efeito...]     PLACA=forte força a placa boa do notebook
const { abrirJogo, contarErros } = require('./navegador.cjs');

const [busca = '', pedidos = 'reflexo,luz,sombras,multidao,brilho,desfoque,lente,particulas'] = process.argv.slice(2);

(async () => {
  const { pagina, erros, isPronto, fechar } = await abrirJogo({ tela: 'dele', busca });
  if (isPronto) {
    console.log(await pagina.evaluate(preparar));
    for (const sem of [null, ...pedidos.split(',').filter(Boolean), null]) {
      const ms = await pagina.evaluate(medir, sem);
      console.log(`${sem ? `sem ${sem}` : 'com tudo'}: ${ms.toFixed(1)} ms`);
    }
  }
  contarErros(erros.filter((erro) => !erro.includes('X4122')));
  await fechar();
})();

/** Roda na página: para o relógio do jogo logo, antes de ele baixar a nitidez, e põe o carro andando na avenida. */
function preparar() {
  const { renderer, jogo, ritmo, avancar } = globalThis.provaDoJogo;
  renderer.setAnimationLoop(null);
  document.querySelector('[data-acao="correr"]').click();
  jogo.estado.isAssistindo = true;
  for (let i = 0; i < 90; i += 1) avancar(1 / 60);
  const gl = renderer.getContext();
  const placa = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
  return `${placa.replace(/ Direct3D.*/, '')}; tela ${renderer.domElement.width}x${renderer.domElement.height}, nitidez ${ritmo.lerNitidez().toFixed(2)}`;
}

/** A mediana de alguns quadros, cada um esperando a placa devolver um ponto da imagem. */
async function medir(sem) {
  const { renderer, avancar, desenhar, aplicarEfeitos } = globalThis.provaDoJogo;
  const gl = renderer.getContext();
  const ponto = new Uint8Array(4);
  if (sem) aplicarEfeitos({ [sem]: false });
  const tempos = [];
  for (let i = 0; i < 24; i += 1) {
    const comeco = performance.now();
    avancar(1 / 60);
    desenhar(1 / 60);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, ponto);
    if (i > 5) tempos.push(performance.now() - comeco);
    if (i % 6 === 0) await new Promise((pronto) => { setTimeout(pronto, 0); });
  }
  if (sem) aplicarEfeitos({ [sem]: true });
  return tempos.sort((a, b) => a - b)[tempos.length >> 1];
}
