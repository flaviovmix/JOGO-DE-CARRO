import { Vector2, Vector4 } from 'three';

/** Os 12 efeitos realistas, na ordem de ligar. O id é o nome que cada peça procura no `aplicar(ligados)` dela. */
export const EFEITOS = [
  { id: 'malha', nome: 'Malha detalhada', muda: 'as caixas viram carro' },
  { id: 'materiais', nome: 'Materiais físicos', muda: 'a tinta brilha, a borracha não' },
  { id: 'normais', nome: 'Mapa de normais', muda: 'gota na lataria, grão no chão' },
  { id: 'multidao', nome: 'Multidão', muda: 'gente, árvore e grama de monte' },
  { id: 'sombras', nome: 'Sombras', muda: 'as coisas pisam no chão' },
  { id: 'nuvens', nome: 'Nuvens com volume', muda: 'o céu ganha profundidade' },
  { id: 'reflexo', nome: 'Reflexo no molhado', muda: 'a rua molhada vira espelho' },
  { id: 'particulas', nome: 'Partículas', muda: 'chuva, água do pneu e fumaça' },
  { id: 'luz', nome: 'Luz no ar', muda: 'o raio de sol e o facho do poste' },
  { id: 'brilho', nome: 'Brilho', muda: 'a luz forte vaza em volta' },
  { id: 'desfoque', nome: 'Desfoque de movimento', muda: 'dá pra sentir a velocidade' },
  { id: 'lente', nome: 'Gota na lente', muda: 'a água escorre na câmera' },
];

export function ligarTodos() {
  return Object.fromEntries(EFEITOS.map(({ id }) => [id, true]));
}

/** Os números que todo material do jogo lê: ligar e desligar mexe só neles, nunca monta programa novo. */
export function criarNumerosComuns(clima) {
  const numeros = {
    uFisicos: { value: 1 }, uNormais: { value: 1 }, uTempo: { value: 0 },
    uMolhado: { value: 0 }, uChuva: { value: 0 }, uLampadas: { value: 0 }, uNoite: { value: 0 },
    uFacho: { value: new Vector4() }, uFachoRumo: { value: new Vector2(0, -1) },
  };
  clima.seguir(({ molhado, chuva, lampadas, janelas, farol }) => {
    numeros.uMolhado.value = molhado;
    numeros.uChuva.value = chuva;
    numeros.uLampadas.value = lampadas;
    numeros.uNoite.value = janelas;
    numeros.uFacho.value.w = farol;
  });
  return numeros;
}
