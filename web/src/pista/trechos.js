/** Os dois tipos de trecho de uma pista. `graus` positivo vira pra direita de quem dirige. */
export function reta(metros, alturaNoFim) {
  return { tipo: 'reta', metros, alturaNoFim };
}

export function curva(raio, graus, alturaNoFim) {
  return { tipo: 'curva', raio, graus, alturaNoFim, metros: raio * Math.abs(graus) * (Math.PI / 180) };
}
