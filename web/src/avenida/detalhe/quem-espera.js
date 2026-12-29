const DO_CARRO_DA_FRENTE = 7.5; // m entre o meio de um carro e o do outro, parados
const OLHA_ATE = 30; //            m à frente até onde o cruzamento já importa
const JA_ENTROU = 6; //            m: mais perto que isso não para mais, senão trava no meio
const PARA_ANTES = 9; //           m do meio do cruzamento
const TOMADO = 8; //               m: carro da outra rua mais perto que isso está dentro dele
const CHEGANDO = 22; //            m: e mais perto que isso está quase
const PACIENCIA = 6; //            s parado até ir assim mesmo: sem ela, quatro ruas que se esperam nunca mais andam
const [FREIA, ACELERA] = [7, 2.6]; // m/s²

/**
 * Quem espera quem nas ruas de dentro: cada carro segue o da frente e, no cruzamento, dá a vez pra quem já está nele ou vem
 * pela rua que tem a preferência (a de número menor). `cruzamentos` vem do cruzamentos_das_rotas.py.
 */
export function criarQuemEspera(rotas, cruzamentos, carros) {
  const porRota = rotas.map(() => []);
  cruzamentos.forEach(([a, emA, b, emB]) => {
    porRota[a].push({ onde: emA / 10, outra: rotas[b], naOutra: emB / 10 });
    porRota[b].push({ onde: emB / 10, outra: rotas[a], naOutra: emA / 10 });
  });

  function escolherVelocidade(carro, dt) {
    const seguindo = Math.min(carro.rapidez, Math.max(0, (medirLivre(carro) - DO_CARRO_DA_FRENTE) * 0.9));
    const ateParar = carro.parado < PACIENCIA ? medirAteParar(carro) : Infinity;
    const quer = Math.min(seguindo, Math.max(0, ateParar * 0.8));
    const velocidade = carro.velocidade + Math.max(-FREIA * dt, Math.min(ACELERA * dt, quer - carro.velocidade));
    if (velocidade > 3) carro.parado = 0;
    else if (Number.isFinite(ateParar)) carro.parado += dt;
    return Math.max(0, velocidade);
  }

  function medirLivre({ rota, lado, andado }) {
    let livre = Infinity;
    carros.forEach((outro) => { if (outro.rota === rota && outro.lado === lado && outro.andado > andado) livre = Math.min(livre, outro.andado - andado); });
    return livre;
  }

  /** Metros até a linha em que ele tem que parar; Infinity quando o caminho está livre. */
  function medirAteParar({ rota, andado }) {
    let ate = Infinity;
    porRota[rota.numero].forEach(({ onde, outra, naOutra }) => {
      const falta = onde - andado;
      if (falta > JA_ENTROU && falta < OLHA_ATE && isTomado(rota, outra, naOutra)) ate = Math.min(ate, falta - PARA_ANTES);
    });
    return ate;
  }

  function isTomado(rota, outra, naOutra) {
    const temPreferencia = outra.numero < rota.numero;
    return carros.some((carro) => {
      if (carro.rota !== outra) return false;
      const falta = naOutra - carro.andado;
      return Math.abs(falta) < TOMADO || (temPreferencia && falta > 0 && falta < CHEGANDO && carro.velocidade > 1.5);
    });
  }

  return { escolherVelocidade };
}
