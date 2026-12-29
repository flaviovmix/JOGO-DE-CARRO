const NOMES = {
  'RECREIO SHOPPING': 'Recreio Shopping', 'AMÉRICAS SHOPPING': 'Américas Shopping', 'MERCADO MUNDIAL': 'Mercado Mundial', 'RIO DESIGN BARRA': 'Rio Design Barra',
  BARRASHOPPING: 'BarraShopping', 'SUPERMERCADO GUANABARA': 'Guanabara', 'METRÔ JARDIM OCEÂNICO': 'Metrô',
};

/** O nome do marco do jeito que se escreve (nos dados ele vem em maiúsculas, que é como vai na fachada). */
export function escreverBonito(texto) {
  return NOMES[texto] ?? texto;
}
