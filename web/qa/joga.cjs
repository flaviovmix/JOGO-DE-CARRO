// Joga pelo teclado, no relógio de verdade, e confere se cada comando faz o que promete. Mede o ritmo junto.
//   node qa/joga.cjs [deitada|celular] [busca, ex.: ?qualidade=leve]
const { abrirJogo, contarErros } = require('./navegador.cjs');

const [tela = 'deitada', busca = ''] = process.argv.slice(2);

(async () => {
  const { pagina, erros, isPronto, fechar } = await abrirJogo({ tela, busca });
  if (isPronto) await jogar(pagina);
  contarErros(erros);
  await fechar();
})();

async function jogar(pagina) {
  const ler = () => pagina.evaluate(() => {
    const { carro } = globalThis.provaDoJogo.jogo.estado;
    return { kmh: carro.velocidade * 3.6, d: carro.lugar.d, carga: carro.turbo.carga, rumo: carro.rumo, torto: carro.derrapagem * 57.3 };
  });
  const segurar = async (teclas, milissegundos) => {
    for (const tecla of teclas) await pagina.keyboard.down(tecla);
    await pagina.waitForTimeout(milissegundos);
    const depois = await ler();
    for (const tecla of teclas) await pagina.keyboard.up(tecla);
    return depois;
  };
  const conferir = (nome, isCerto, medida) => console.log(`${isCerto ? 'certo ' : 'FALHOU'} ${nome}: ${medida}`);

  await pagina.click('[data-acao="correr"]');
  await pagina.evaluate(contarQuadros);
  const acelerou = await segurar(['KeyW'], 4000);
  conferir('W acelera', acelerou.kmh > 60, `${acelerou.kmh.toFixed(0)} km/h em 4 s`);
  const comTurbo = await segurar(['KeyW', 'ShiftLeft'], 1500);
  conferir('Shift é o turbo', comTurbo.carga < 0.65 && comTurbo.kmh > acelerou.kmh + 40, `${comTurbo.kmh.toFixed(0)} km/h, carga ${comTurbo.carga.toFixed(2)}`);
  const virou = await segurar(['KeyW', 'ArrowLeft'], 700);
  conferir('seta vira pra esquerda', virou.rumo < comTurbo.rumo - 0.1, `${((comTurbo.rumo - virou.rumo) * 57.3).toFixed(0)} graus`);
  const freou = await segurar(['KeyS'], 700);
  conferir('S freia', freou.kmh < virou.kmh - 30, `de ${virou.kmh.toFixed(0)} pra ${freou.kmh.toFixed(0)} km/h`);
  const derrapou = await segurar(['Space', 'ArrowRight'], 700);
  conferir('Espaço derrapa', Math.abs(derrapou.torto) > 12, `${Math.abs(derrapou.torto).toFixed(0)} graus de lado`);
  const quadros = await pagina.evaluate(() => globalThis.quadrosContados);
  const ordenados = quadros.sort((a, b) => a - b);
  console.log(`ritmo: mediana ${(1000 / ordenados[ordenados.length >> 1]).toFixed(0)} quadros por segundo, pior de cada cem ${(1000 / ordenados[Math.floor(ordenados.length * 0.99)]).toFixed(0)}; nitidez ${(await pagina.evaluate(() => globalThis.provaDoJogo.ritmo.lerNitidez())).toFixed(2)}`);
  await pagina.keyboard.press('Escape');
  conferir('Esc pausa', await pagina.evaluate(() => document.body.dataset.tela) === 'pausa', 'tela de pausa');
}

/** Roda dentro da página: guarda quanto cada quadro demorou. */
function contarQuadros() {
  globalThis.quadrosContados = [];
  let antes = performance.now();
  const contar = (agora) => {
    globalThis.quadrosContados.push(agora - antes);
    antes = agora;
    requestAnimationFrame(contar);
  };
  requestAnimationFrame(contar);
}
