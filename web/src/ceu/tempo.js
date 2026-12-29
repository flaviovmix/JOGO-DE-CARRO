/**
 * O tempo que está fazendo agora: um objeto só, vivo, que o jogo inteiro lê. Dia e noite trocam com o carro andando, e a água
 * vem dos efeitos ligados: Partículas faz chover, Reflexo molha a rua. `horas` são as de climas.js; a primeira é a de abrir.
 *
 * Quem lê a cada quadro só usa `clima.farol`. Quem guarda o número num material usa `clima.seguir`, que chama na hora e a cada
 * mudança. Cor e direção mudam por dentro: quem guardou a referência já está em dia.
 */
export function criarTempo(horas) {
  const seguidores = [];
  const clima = { horas, seguir, mudar, listarCeus };
  let hora = escolherHora(horas);
  let ligados = {};
  escrever();

  function seguir(acompanhar) {
    seguidores.push(acompanhar);
    acompanhar(clima);
  }

  /** `mudanca`: { hora: 'noite' }, { ligados } ou os dois. */
  function mudar(mudanca) {
    hora = horas.find(({ id }) => id === mudanca.hora) ?? hora;
    ligados = { ...ligados, ...mudanca.ligados };
    escrever();
    seguidores.forEach((acompanhar) => acompanhar(clima));
  }

  function escrever() {
    Object.entries(misturarAgua(hora, ligados)).forEach(([nome, valor]) => {
      if (clima[nome]?.copy) clima[nome].copy(valor);
      else clima[nome] = valor?.clone?.() ?? valor;
    });
  }

  /** Um céu por hora, e outro quando a chuva muda as nuvens dela. O de agora vem primeiro. */
  function listarCeus() {
    const todos = horas.flatMap((uma) => [uma, { ...uma, ...uma.naChuva }]);
    const porNome = new Map(todos.map((ceu) => [ceu.ceu, ceu]));
    return [...porNome.values()].sort((a, b) => (b.ceu === clima.ceu) - (a.ceu === clima.ceu));
  }

  return clima;
}

/** Só tem água onde a hora diz o que muda com ela: na pista de teste não chove nem molha a lente. */
function misturarAgua({ naChuva, ...seca }, { particulas, reflexo }) {
  const temAgua = Boolean(naChuva && (particulas || reflexo));
  return { ...seca, ...(temAgua && naChuva), molhado: temAgua ? 1 : 0, chuva: naChuva && particulas ? 1 : 0, gotaNaLente: naChuva ? 1 : 0 };
}

/** A hora pedida no endereço (`?clima=noite`), ou a primeira da lista. */
function escolherHora(horas) {
  const pedida = new URLSearchParams(location.search).get('clima');
  return horas.find(({ id }) => id === pedida) ?? horas[0];
}
