import { escreverTempo } from '../volta/cronometro.js';

const SEGUNDOS_DO_AVISO = 4;

/** Tudo o que se lê dirigindo: velocidade, carga do turbo, tempos e o mapinha. */
export function criarPainel(documento, tracado) {
  const pegar = (seletor) => documento.querySelector(seletor);
  const pecas = {
    velocidade: pegar('.velocidade-numero'), turbo: pegar('.turbo'), carga: pegar('.turbo-carga'),
    tempo: pegar('.tempos-agora'), ultima: pegar('.tempos-ultima'), melhor: pegar('.tempos-melhor'), aviso: pegar('.aviso'),
  };
  const ponto = desenharMapa(pegar('.mapa'), tracado);
  let apagarAviso = 0;

  function mostrar(carro, volta, melhor) {
    escrever(pecas.velocidade, String(Math.round(Math.abs(carro.velocidade) * 3.6)));
    escrever(pecas.tempo, volta.isValendo ? escreverTempo(volta.tempo) : '0:00,00');
    pecas.tempo.classList.toggle('cortada', volta.isCortada);
    escrever(pecas.ultima, escreverTempo(volta.ultima));
    escrever(pecas.melhor, escreverTempo(melhor));
    pecas.carga.style.setProperty('transform', `scaleX(${carro.turbo.carga.toFixed(3)})`);
    pecas.turbo.classList.toggle('ativo', carro.turbo.isAtivo);
    pecas.turbo.classList.toggle('vazio', carro.turbo.carga < 0.02);
    ponto.setAttribute('cx', carro.x.toFixed(1));
    ponto.setAttribute('cy', carro.z.toFixed(1));
  }

  function avisar(evento) {
    if (evento?.evento !== 'fechou') return;
    escrever(pecas.aviso, evento.isRecorde ? `Melhor volta! ${escreverTempo(evento.tempo)}` : `Volta em ${escreverTempo(evento.tempo)}`);
    pecas.aviso.classList.toggle('recorde', evento.isRecorde);
    pecas.aviso.hidden = false;
    clearTimeout(apagarAviso);
    apagarAviso = setTimeout(() => { pecas.aviso.hidden = true; }, SEGUNDOS_DO_AVISO * 1000);
  }

  return { mostrar, avisar };
}

/** O mapa usa os mesmos metros da pista, vista de cima: é só pôr o ponto em (x, z). */
function desenharMapa(mapa, { pontos }) {
  const xs = pontos.map(({ x }) => x);
  const zs = pontos.map(({ z }) => z);
  const [x0, z0] = [Math.min(...xs) - 40, Math.min(...zs) - 40];
  mapa.setAttribute('viewBox', [x0, z0, Math.max(...xs) - x0 + 40, Math.max(...zs) - z0 + 40].map(Math.round).join(' '));
  const caminho = pontos.filter((_, i) => i % 8 === 0).map(({ x, z }, i) => `${i ? 'L' : 'M'}${x.toFixed(0)} ${z.toFixed(0)}`).join('');
  mapa.querySelectorAll('.mapa-pista').forEach((traco) => traco.setAttribute('d', `${caminho}Z`));
  return mapa.querySelector('.mapa-carro');
}

function escrever(peca, texto) {
  if (peca.textContent !== texto) peca.textContent = texto;
}
