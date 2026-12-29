import { TURBO } from './numeros-do-carro.js';

const RAPIDEZ_DA_FORCA = 6;

/** Barra que recarrega: segurando gasta, soltando enche. Vazia e segura não faz nada: pra encher, soltar. */
export function criarTurbo() {
  return { carga: 1, isAtivo: false, forca: 0 };
}

/** Devolve quanto o turbo empurra agora, em m/s². `forca` vai de 0 a 1 aos poucos: é o que a câmera e o fogo leem. */
export function avancarTurbo(turbo, isSegurando, velocidade, dt) {
  turbo.isAtivo = isSegurando && turbo.carga > 0;
  if (turbo.isAtivo) turbo.carga = Math.max(0, turbo.carga - dt / TURBO.dura);
  else if (!isSegurando) turbo.carga = Math.min(1, turbo.carga + dt / TURBO.enche);
  turbo.forca += ((turbo.isAtivo ? 1 : 0) - turbo.forca) * Math.min(1, dt * RAPIDEZ_DA_FORCA);
  return turbo.isAtivo && velocidade < TURBO.ate ? TURBO.empurrao : 0;
}
