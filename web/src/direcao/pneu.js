import { PNEU } from './numeros-do-carro.js';

/** O ângulo em que o pneu mais segura: passou dele, começa a escorregar. */
export const ANGULO_DO_PICO = Math.tan(Math.PI / 2 / PNEU.forma) / PNEU.rigidez;

/** De -1 a 1: quanto da aderência o pneu entrega de lado pra um ângulo de escorregamento. */
export function segurarDeLado(angulo) {
  return Math.sin(PNEU.forma * Math.atan(PNEU.rigidez * angulo));
}

/** Muito de lado, o pneu solta: é o que deixa a derrapada correr em vez de travar o carro. */
export function sobraNaDerrapada(angulo) {
  return 1 - 0.38 * Math.max(0, Math.min(1, (Math.abs(angulo) - 0.3) / 0.35));
}

/** O pneu tem uma aderência só: o que gasta freando ou acelerando falta pra curva. */
export function sobraPraCurva(gastoNaLinha, aderencia) {
  const gasto = gastoNaLinha / (aderencia * 1.35 + 0.001);
  return Math.sqrt(Math.max(0.2, 1 - gasto * gasto));
}
