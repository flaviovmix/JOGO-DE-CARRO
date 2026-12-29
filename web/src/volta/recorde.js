const ENTRE_FOTOS = 0.1; //      segundos
const NUMEROS_POR_FOTO = 4; //   x, y, z e rumo
const VOLTA_MAIS_LONGA = 1800; // segundos

/** Guarda a melhor volta no navegador, com o caminho que o carro fez: é dele que nasce o fantasma. */
export function criarRecorde(idDaPista) {
  const chave = `jogo-de-carro:melhor-volta:${idDaPista}`;
  let melhor = ler(chave);
  let trilha = [];

  function comecar() {
    trilha = [];
  }

  function anotar(carro, tempo) {
    if (tempo > VOLTA_MAIS_LONGA || trilha.length / NUMEROS_POR_FOTO > tempo / ENTRE_FOTOS) return;
    trilha.push(...[carro.x, carro.y, carro.z, carro.rumo].map((valor) => Math.round(valor * 1000) / 1000));
  }

  /** Devolve true se a volta virou a melhor. */
  function fechar(tempo) {
    if (melhor && tempo >= melhor.tempo) return false;
    melhor = { tempo, trilha };
    try {
      localStorage.setItem(chave, JSON.stringify(melhor));
    } catch {
      // Navegador sem lugar pra guardar (janela anônima): o recorde vale só até fechar a página.
    }
    return true;
  }

  /** Onde o carro da melhor volta estava neste tempo, ou null. */
  function lerFantasma(tempo) {
    if (!melhor) return null;
    const foto = Math.floor(tempo / ENTRE_FOTOS);
    const i = foto * NUMEROS_POR_FOTO;
    if (i + NUMEROS_POR_FOTO * 2 > melhor.trilha.length) return null;
    const f = tempo / ENTRE_FOTOS - foto;
    const [x, y, z, rumo] = Array.from({ length: NUMEROS_POR_FOTO }, (_, k) => melhor.trilha[i + k] + (melhor.trilha[i + k + NUMEROS_POR_FOTO] - melhor.trilha[i + k]) * f);
    return { x, y, z, rumo };
  }

  return { comecar, anotar, fechar, lerFantasma, lerMelhor: () => melhor?.tempo ?? null };
}

/** O que está guardado pode ter sido mexido: só entra se tiver a forma certa. */
function ler(chave) {
  try {
    const guardado = JSON.parse(localStorage.getItem(chave));
    const isTempo = Number.isFinite(guardado?.tempo) && guardado.tempo > 5 && guardado.tempo < VOLTA_MAIS_LONGA;
    const isTrilha = Array.isArray(guardado?.trilha) && guardado.trilha.length % NUMEROS_POR_FOTO === 0 && guardado.trilha.every(Number.isFinite);
    return isTempo && isTrilha ? { tempo: guardado.tempo, trilha: guardado.trilha } : null;
  } catch {
    return null;
  }
}
