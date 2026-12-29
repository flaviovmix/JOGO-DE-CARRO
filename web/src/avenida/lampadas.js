import { criarLampadasApagadas, LAMPADAS_NO_AR, LONGE_DE_TUDO } from '../imagem/luz-no-ar.js';

const ALTO_DO_POSTE = 13;
const ALTO_NO_TUNEL = 7.6;
const NO_TUNEL_A_CADA = 24;
const MEIO_DO_ACESO = 16; //    m: no compasso de 24 m do túnel, o meio do trecho aceso
const PROCURA_A_CADA = 5; //    m que o carro anda até a lista ser refeita
const ATRAS = 40;
const NA_FRENTE = 420;

/**
 * As lâmpadas que iluminam o ar: guarda as mais perto da câmera na lista `noAr`, que a chuva e a luz volumétrica leem.
 * Na rua são os postes; dentro do túnel, a fileira do teto.
 */
export function criarLampadas(listarPostes, corte) {
  const noAr = criarLampadasApagadas();
  let procurouEm = null;

  function acompanhar(s, camera, escuro) {
    if (procurouEm !== null && Math.abs(s - procurouEm) < PROCURA_A_CADA) return;
    procurouEm = s;
    const candidatas = escuro > 0.45 ? listarNoTunel(s) : listarPostes(s - ATRAS, s + NA_FRENTE).map(({ x, y, z }) => ({ x, y: y + ALTO_DO_POSTE, z }));
    const { x, z } = camera.position;
    candidatas.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
    noAr.forEach((lampada, i) => {
      const perto = candidatas[i];
      if (perto) lampada.set(perto.x, perto.y, perto.z);
      else lampada.set(LONGE_DE_TUDO, 0, 0);
    });
  }

  function listarNoTunel(s) {
    const lista = [];
    const primeira = Math.floor((s - ATRAS) / NO_TUNEL_A_CADA) * NO_TUNEL_A_CADA + MEIO_DO_ACESO;
    for (let onde = primeira; onde < s + NO_TUNEL_A_CADA * LAMPADAS_NO_AR; onde += NO_TUNEL_A_CADA) {
      if (onde < 0 || onde > corte.regua.comprimento || !corte.tunel[Math.round(onde / corte.regua.passo)]) continue;
      const { x, y, z } = corte.regua.amostrar(onde);
      lista.push({ x, y: y + ALTO_NO_TUNEL, z });
    }
    return lista;
  }

  return { noAr, acompanhar };
}
