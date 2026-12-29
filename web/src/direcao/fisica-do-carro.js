import { limitar } from '../pista/relevo.js';
import { CHAOS, CHASSI, FREIO, GRAVIDADE, MOTOR, PNEU, VOLANTE } from './numeros-do-carro.js';
import { ANGULO_DO_PICO, segurarDeLado, sobraNaDerrapada, sobraPraCurva } from './pneu.js';
import { avancarTurbo, criarTurbo } from './turbo.js';

const DEVAGAR = 3; //                      m/s: abaixo disso a conta do pneu usa este mínimo, senão ela treme
const DERRAPAGEM_MAXIMA = 0.85; //         rad: passou disso, uma mão invisível segura o carro de rodar
const TEMPO_DA_SUSPENSAO = 0.2; //         s
const ENTRE_EIXOS = CHASSI.eixoDaFrente + CHASSI.eixoDeTras;

/** Um carro parado em (x, z), apontando pro `rumo`. */
export function criarCarro({ x, z, rumo }, chao) {
  const { altura, tipo, lugar } = chao.sentir(x, z);
  return {
    x, y: altura, z, rumo,
    vx: 0, vy: 0, vz: 0, giro: 0, subida: 0,
    volante: 0, esterco: 0,
    velocidade: 0, deLado: 0, derrapagem: 0,
    aceleracao: { frente: 0, lado: 0, cima: 0 },
    rampa: { frente: 0, lado: 0 },
    escorrega: { frente: 0, tras: 0 },
    isNoAr: false, tempoNoAr: 0, pancada: 0,
    isFreando: false, isDeRe: false, isMaoPuxada: false,
    rodas: 0, chao: tipo, lugar, turbo: criarTurbo(),
  };
}

/** Um passo. `comandos`: { direcao de -1 a 1, acelera, freia e freioDeMao de 0 a 1, turbo }. */
export function avancarCarro(carro, comandos, chao, dt) {
  lerMovimento(carro);
  virarVolante(carro, comandos.direcao, dt);
  const empurrao = avancarTurbo(carro.turbo, Boolean(comandos.turbo), carro.velocidade, dt);
  const naLinha = medirForcaNaLinha(carro, comandos, empurrao);
  const pneus = medirForcaDosPneus(carro, comandos, naLinha);
  mover(carro, naLinha, pneus, dt);
  pisarNoChao(carro, chao, dt);
}

/** Separa a velocidade em pra frente e de lado, do ponto de vista do carro. */
function lerMovimento(carro) {
  const [sen, cos] = [Math.sin(carro.rumo), Math.cos(carro.rumo)];
  carro.velocidade = carro.vx * sen - carro.vz * cos;
  carro.deLado = carro.vx * cos + carro.vz * sen;
  carro.derrapagem = Math.abs(carro.velocidade) > DEVAGAR ? Math.atan2(carro.deLado, Math.abs(carro.velocidade)) : 0;
}

/**
 * O volante anda até onde o dedo pede. A roda nunca vira além do ponto em que o pneu mais segura:
 * é o que deixa virar tudo no teclado sem o carro passar reto.
 */
function virarVolante(carro, direcao, dt) {
  const isVoltando = Math.abs(direcao) < Math.abs(carro.volante) || direcao * carro.volante < 0;
  const rapidez = (isVoltando ? VOLANTE.voltaPorSegundo : VOLANTE.sobePorSegundo) * dt;
  carro.volante += limitar(direcao - carro.volante, -rapidez, rapidez);
  const pressa = limitar(Math.abs(carro.velocidade) / VOLANTE.rapidoEm, 0, 1);
  const curso = VOLANTE.maximo + (VOLANTE.noRapido - VOLANTE.maximo) * Math.sqrt(pressa);
  if (carro.velocidade < DEVAGAR) {
    carro.esterco = carro.volante * curso;
    return;
  }
  const paraOndeVai = Math.atan2(carro.deLado + carro.giro * CHASSI.eixoDaFrente, carro.velocidade);
  const ajuda = VOLANTE.contraEsterco * limitar((Math.abs(carro.derrapagem) - 0.1) / 0.15, 0, 1) * carro.derrapagem;
  const { praEsquerda, praDireita } = medirFolgaDaRoda(carro.derrapagem);
  carro.esterco = limitar(carro.volante * curso + ajuda, paraOndeVai - praEsquerda, paraOndeVai + praDireita);
}

/** Quanto mais de lado o carro está, menos a roda vira pra dentro: a derrapada para num ângulo em vez de rodar. */
function medirFolgaDaRoda(derrapagem) {
  const pouca = ANGULO_DO_PICO * (1 - 0.9 * limitar((Math.abs(derrapagem) - 0.3) / 0.4, 0, 1));
  return { praEsquerda: derrapagem > 0 ? pouca : ANGULO_DO_PICO, praDireita: derrapagem < 0 ? pouca : ANGULO_DO_PICO };
}

/** Motor, freio, turbo e vento: tudo o que empurra ou segura pra frente. */
function medirForcaNaLinha(carro, { acelera, freia, freioDeMao }, empurrao) {
  const v = carro.velocidade;
  const chao = CHAOS[carro.chao];
  const isParado = Math.abs(v) < 0.6;
  carro.isDeRe = freia > 0.1 && !acelera && (v < -0.2 || isParado);
  carro.isFreando = !carro.isDeRe && freia > 0.05 && v > 0.3;
  carro.isMaoPuxada = freioDeMao > 0.1;
  const motor = v >= -0.5 ? acelera * Math.min(MOTOR.tracao * Math.sqrt(chao.aderencia), MOTOR.potencia / Math.max(v, 1) ** MOTOR.queda) : acelera * FREIO.forca * 0.6;
  const re = carro.isDeRe ? -freia * MOTOR.re.aceleracao * limitar(1 + v / MOTOR.re.maxima, 0, 1) : 0;
  const freio = carro.isFreando ? freia * FREIO.forca * chao.aderencia : 0;
  const mao = carro.isMaoPuxada ? Math.min(FREIO.deMao * chao.aderencia, Math.abs(v) * 8) * Math.sign(v) : 0;
  const isSolto = acelera < 0.05 && !carro.isDeRe;
  const resto = MOTOR.arrasto * v * Math.abs(v) + chao.segura * v + (MOTOR.rolagem + (isSolto ? MOTOR.freioMotor : 0)) * limitar(v * 2, -1, 1);
  return { motor, freio, mao, total: motor + re + empurrao - freio - mao - resto };
}

/** O quanto cada eixo segura de lado, e o giro que isso dá no carro. */
function medirForcaDosPneus(carro, { freioDeMao }, { motor, freio, mao }) {
  if (carro.isNoAr) return { lado: 0, arrasta: 0, giro: 0 };
  const v = Math.max(Math.abs(carro.velocidade), DEVAGAR);
  const sentido = carro.velocidade < -0.5 ? -1 : 1;
  const anguloDaFrente = carro.esterco * sentido - Math.atan2(carro.deLado + carro.giro * CHASSI.eixoDaFrente, v);
  const anguloDeTras = -Math.atan2(carro.deLado - carro.giro * CHASSI.eixoDeTras, v);
  const passaPraFrente = limitar(((freio - motor) / GRAVIDADE) * 0.05, -0.1, 0.1);
  const pesoNaFrente = CHASSI.eixoDeTras / ENTRE_EIXOS + passaPraFrente;
  const { aderencia } = CHAOS[carro.chao];
  const limiteDaFrente = PNEU.aderenciaDaFrente * GRAVIDADE * aderencia * pesoNaFrente;
  const limiteDeTras = PNEU.aderenciaDeTras * GRAVIDADE * aderencia * (1 - pesoNaFrente);
  const maoPuxada = 1 - (1 - PNEU.deMaoSobra) * limitar(freioDeMao, 0, 1);
  const frente = limiteDaFrente * segurarDeLado(anguloDaFrente) * sobraPraCurva(freio * FREIO.naFrente, limiteDaFrente);
  const tras = limiteDeTras * maoPuxada * segurarDeLado(anguloDeTras) * sobraNaDerrapada(anguloDeTras) * sobraPraCurva(motor + mao * 0.4 + freio * (1 - FREIO.naFrente), limiteDeTras);
  carro.escorrega.frente = Math.abs(anguloDaFrente);
  carro.escorrega.tras = Math.abs(anguloDeTras);
  return {
    lado: frente * Math.cos(carro.esterco) + tras,
    arrasta: -frente * Math.sin(carro.esterco) * sentido,
    giro: (CHASSI.eixoDaFrente * frente * Math.cos(carro.esterco) - CHASSI.eixoDeTras * tras) / CHASSI.giro,
  };
}

function mover(carro, naLinha, pneus, dt) {
  const noChao = carro.isNoAr ? 0 : 1;
  const embalo = guardarEmbalo(carro.derrapagem, pneus.lado);
  let frente = naLinha.total * noChao + pneus.arrasta + embalo.frente - GRAVIDADE * carro.rampa.frente * noChao;
  const lado = pneus.lado + embalo.lado - GRAVIDADE * carro.rampa.lado * noChao;
  if (isParadoDeVerdade(carro, naLinha)) frente = -carro.velocidade / dt;
  const [sen, cos] = [Math.sin(carro.rumo), Math.cos(carro.rumo)];
  carro.vx += (frente * sen + lado * cos) * dt;
  carro.vz += (-frente * cos + lado * sen) * dt;
  carro.giro += (pneus.giro + segurarDeRodar(carro, lado)) * dt;
  carro.rumo += carro.giro * dt;
  carro.x += carro.vx * dt;
  carro.z += carro.vz * dt;
  carro.rodas += (carro.velocidade / 0.32) * dt;
  carro.aceleracao.frente = frente;
  carro.aceleracao.lado = lado;
}

/**
 * De verdade, pneu de lado freia o carro inteiro. Aqui a derrapada devolve boa parte dessa freada:
 * o carro continua fazendo a curva e não morre no meio dela.
 */
function guardarEmbalo(derrapagem, forcaDeLado) {
  const devolve = 0.72 * limitar((Math.abs(derrapagem) - 0.12) / 0.25, 0, 1);
  const contraOMovimento = forcaDeLado * Math.sin(derrapagem);
  if (contraOMovimento >= 0) return { frente: 0, lado: 0 };
  return { frente: -devolve * contraOMovimento * Math.cos(derrapagem), lado: -devolve * contraOMovimento * Math.sin(derrapagem) };
}

/** Sem pedal nenhum e quase parado, o carro fica onde está, até em ladeira. */
function isParadoDeVerdade(carro, { motor, total }) {
  return !carro.isNoAr && !carro.isDeRe && motor === 0 && total <= 0.01 + MOTOR.rolagem && Math.abs(carro.velocidade) < 0.25;
}

/** A mão invisível: de lado, o carro gira junto com a curva em vez de chicotear, e nunca passa do limite. */
function segurarDeRodar(carro, forcaDeLado) {
  if (carro.velocidade < DEVAGAR || carro.isNoAr) return 0;
  const deLado = limitar((Math.abs(carro.derrapagem) - 0.18) / 0.25, 0, 1);
  const isPedindoMais = carro.volante * carro.derrapagem < -0.02;
  const giroDaCurva = (forcaDeLado * Math.cos(carro.derrapagem)) / Math.hypot(carro.velocidade, carro.deLado);
  const amortece = (giroDaCurva - carro.giro) * deLado * (isPedindoMais ? 7 : 2.5);
  const passou = Math.max(0, Math.abs(carro.derrapagem) - DERRAPAGEM_MAXIMA);
  return amortece + Math.sign(carro.derrapagem) * passou * 40;
}

/** Altura e inclinação pelas quatro rodas. Quando o chão cai mais rápido que o carro, ele voa. */
function pisarNoChao(carro, chao, dt) {
  const { altura, tipo, lugar } = chao.sentir(carro.x, carro.z, carro.lugar.indice);
  carro.lugar = lugar;
  carro.chao = tipo;
  medirRampa(carro, chao);
  const subidaDoChao = (altura - carro.y) / dt;
  carro.vy -= GRAVIDADE * dt;
  if (carro.vy > subidaDoChao + 0.05) {
    carro.y += carro.vy * dt;
    carro.tempoNoAr += dt;
    carro.isNoAr = carro.y - altura > 0.04;
    return;
  }
  if (carro.isNoAr) carro.pancada = limitar((subidaDoChao - carro.vy) / 5, 0, 1);
  carro.aceleracao.cima = (subidaDoChao - carro.vy) / dt - GRAVIDADE;
  // Só subida que dura joga o carro pra cima. Meio-fio passa rápido demais: a suspensão engole e ele não decola.
  carro.subida += (subidaDoChao - carro.subida) * Math.min(1, dt / TEMPO_DA_SUSPENSAO);
  if (subidaDoChao > carro.subida + 6) carro.pancada = Math.max(carro.pancada, 0.1);
  Object.assign(carro, { y: altura, vy: carro.isNoAr ? 0 : Math.min(subidaDoChao, carro.subida), isNoAr: false, tempoNoAr: 0 });
}

function medirRampa(carro, chao) {
  const [sen, cos] = [Math.sin(carro.rumo), Math.cos(carro.rumo)];
  const ler = (adiante, praDireita) => chao.sentir(carro.x + sen * adiante + cos * praDireita, carro.z - cos * adiante + sen * praDireita, carro.lugar.indice).altura;
  const meia = CHASSI.bitola / 2;
  carro.rampa.frente = (ler(CHASSI.eixoDaFrente, 0) - ler(-CHASSI.eixoDeTras, 0)) / ENTRE_EIXOS;
  carro.rampa.lado = (ler(0, meia) - ler(0, -meia)) / CHASSI.bitola;
}
