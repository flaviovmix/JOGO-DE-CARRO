import { DataTexture, DataUtils, HalfFloatType, LinearFilter, RGFormat, Vector4 } from 'three';
import { medirDistanciaAteAArea } from '../pista/relevo.js';

/** O chão da pista inteira numa imagem, pros fios de grama: no vermelho a altura, no verde a distância até o asfalto. */
export function fotografarChaoDaPista(grade, pista) {
  const dados = new Uint16Array(grade.colunas * grade.linhas * 2);
  for (let coluna = 0; coluna < grade.colunas; coluna += 1) {
    for (let linha = 0; linha < grade.linhas; linha += 1) {
      const daPista = grade.distancias[coluna * grade.linhas + linha] - pista.meiaLargura - pista.larguraDaZebra;
      const daArea = medirDistanciaAteAArea(pista.area, grade.x0 + coluna * grade.passo, grade.z0 + linha * grade.passo);
      const i = (linha * grade.colunas + coluna) * 2;
      dados[i] = DataUtils.toHalfFloat(grade.alturas[coluna * grade.linhas + linha]);
      dados[i + 1] = DataUtils.toHalfFloat(Math.max(-9, Math.min(60, daPista, daArea - 0.6)));
    }
  }
  const imagem = new DataTexture(dados, grade.colunas, grade.linhas, RGFormat, HalfFloatType);
  Object.assign(imagem, { minFilter: LinearFilter, magFilter: LinearFilter, needsUpdate: true });
  const meia = grade.passo / 2;
  return {
    uChao: { value: imagem }, uBaseDoChao: { value: 0 },
    uCaixaDoChao: { value: new Vector4(grade.x0 - meia, grade.z0 - meia, 1 / (grade.colunas * grade.passo), 1 / (grade.linhas * grade.passo)) },
  };
}
