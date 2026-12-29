// Os 12 efeitos aparecem ao mesmo tempo? Para o carro num lugar só, com tudo ligado, desliga um por vez e mede quanto a
// imagem muda, de dia e de noite, trocando a hora sem recarregar. Efeito que não muda nada é efeito que ninguém vê.
//   node qa/efeitos.cjs <pasta> [dia,noite] [km] [km/h]
const fs = require('node:fs');
const path = require('node:path');
const { abrirJogo, contarErros } = require('./navegador.cjs');

const VE_SE_MUDAR = 0.5; //   % da tela que tem que mudar pra valer como visto

const [pasta, horas = 'dia,noite', km = '16.3', kmh = '110'] = process.argv.slice(2);
if (!pasta) throw new Error('passe a pasta de saída');

(async () => {
  fs.mkdirSync(pasta, { recursive: true });
  const { pagina, erros, isPronto, segundos, fechar } = await abrirJogo({ tela: process.env.TELA ?? 'deitada' });
  console.log(`menu em ${segundos.toFixed(1)} s`);
  let quantosSumidos = isPronto ? 0 : 1;
  if (isPronto) {
    await pagina.evaluate(porEmCena, { s: Number(km) * 1000, kmh: Number(kmh) });
    for (const hora of horas.split(',')) {
      const medidas = await pagina.evaluate(desligarUmPorVez, hora);
      medidas.forEach(({ id, foto }) => fs.writeFileSync(path.join(pasta, `${hora}-${id}.jpg`), Buffer.from(foto.split(',')[1], 'base64')));
      quantosSumidos += contar(hora, medidas.slice(1));
    }
  }
  contarErros(erros.filter((erro) => !erro.includes('X4122')));
  await fechar();
  process.exitCode = quantosSumidos ? 1 : 0;
})();

function contar(hora, medidas) {
  console.log(`\n${hora}: quanto da tela muda ao desligar cada um`);
  medidas.forEach(({ id, muda, media }) => console.log(`  ${id.padEnd(11)} ${muda.toFixed(1).padStart(5)} %   força ${media.toFixed(1)}${muda < VE_SE_MUDAR ? '   <- não se vê' : ''}`));
  return medidas.filter(({ muda }) => muda < VE_SE_MUDAR).length;
}

/** Roda na página: larga o carro no lugar, na velocidade pedida, e anda um pouco pra encher a rua de água e de rastro. */
async function porEmCena({ s, kmh }) {
  const { jogo, mundo, avancar, desenhar, renderer } = globalThis.provaDoJogo;
  renderer.setAnimationLoop(null);
  document.querySelector('.menu [data-acao="correr"]').click();
  jogo.nascer(s, 0);
  await mundo.cenario.montar(s, () => {}, () => Promise.resolve());
  const { carro } = jogo.estado;
  const v = kmh / 3.6;
  Object.assign(carro, { vx: Math.sin(carro.rumo) * v, vz: -Math.cos(carro.rumo) * v, velocidade: v });
  for (let i = 0; i < 80; i += 1) avancar(1 / 60);
  for (let i = 0; i < 2; i += 1) { desenhar(1 / 60); avancar(1 / 60); }
  desenhar(1 / 60);
}

/** Roda na página, com o jogo parado como no painel: a foto com tudo e a de cada efeito desligado. */
function desligarUmPorVez(hora) {
  const { desenhar, avancar, aplicarEfeitos, trocarHora, efeitos, renderer } = globalThis.provaDoJogo;
  const caderno = document.createElement('canvas');
  Object.assign(caderno, { width: renderer.domElement.width, height: renderer.domElement.height });
  const pincel = caderno.getContext('2d', { willReadFrequently: true });
  trocarHora(hora);
  aplicarEfeitos(Object.fromEntries(efeitos.map(({ id }) => [id, true])));
  const cheia = fotografar();
  const desligados = efeitos.map(({ id }) => {
    aplicarEfeitos({ [id]: false });
    const sem = fotografar();
    aplicarEfeitos({ [id]: true });
    return { id, foto: sem.foto, ...comparar(cheia.pontos, sem.pontos) };
  });
  return [{ id: 'todos', foto: cheia.foto }, ...desligados];

  function fotografar() {
    for (let i = 0; i < 2; i += 1) { avancar(0); desenhar(0); }
    pincel.drawImage(renderer.domElement, 0, 0);
    return { foto: caderno.toDataURL('image/jpeg', 0.9), pontos: pincel.getImageData(0, 0, caderno.width, caderno.height).data };
  }

  function comparar(a, b) {
    let [mudaram, soma] = [0, 0];
    for (let i = 0; i < a.length; i += 4) {
      const quanto = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
      if (quanto > 24) { mudaram += 1; soma += quanto / 3; }
    }
    return { muda: (mudaram / (a.length / 4)) * 100, media: mudaram ? soma / mudaram : 0 };
  }
}
