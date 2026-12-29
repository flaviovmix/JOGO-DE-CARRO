import { CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { escreverBonito } from './nomes.js';

const AVISO_ANTES_DO_MARCO = 380; //    m: a placa verde vem antes do lugar
/** Placas de rumo da avenida, do jeito das que existem lá: [metro do percurso, linhas]. */
const RUMOS = [
  [1900, ['Recreio', 'Barra da Tijuca']], [6100, ['Barra da Tijuca', 'Zona Sul']], [10700, ['Barra da Tijuca', 'Linha Amarela']], [13600, ['Linha Amarela', 'Zona Sul']],
  [15900, ['Linha Amarela', 'Cidade das Artes']], [18450, ['Jd. Oceânico', 'Zona Sul']], [20600, ['Jd. Oceânico', 'São Conrado']], [23150, ['São Conrado', 'Zona Sul']],
];

/** Placa verde de rumo em poste curvo, placa azul do BRT na estação e o limite de velocidade. */
export function criarPlacas(avenida, corte, metal, clima) {
  const acesa = new Color(); // uma cor só pra todas as chapas
  clima.seguir(({ letreiros }) => acesa.setScalar(letreiros * 0.22));
  const hasteAlta = new CylinderGeometry(0.09, 0.13, 6.2, 10).translate(0, 3.1, 0);
  const braco = new CylinderGeometry(0.07, 0.09, 3.1, 8).rotateZ(1.25).translate(-1.45, 6.6, 0);
  const hasteBaixa = new CylinderGeometry(0.035, 0.035, 2.6, 8).translate(0, 1.3, 0);
  const lista = [...listarRumos(), ...listarEstacoes(), ...listarLimites()];

  function listarRumos() {
    const dosMarcos = avenida.marcos.map(({ texto, km }) => [km * 1000 - AVISO_ANTES_DO_MARCO, [escreverBonito(texto)], 'marrom']);
    return [...RUMOS, ...dosMarcos].map(([s, linhas, cor = 'verde']) => ({ s, tipo: 'alta', desenho: () => desenharRumo(linhas, cor), tamanho: [3.4, linhas.length > 1 ? 1.7 : 1.15] }));
  }

  function listarEstacoes() {
    return avenida.estacoes.map(({ nome, de }) => ({ s: de * avenida.passo - 14, tipo: 'canteiro', desenho: () => desenharEstacao(nome), tamanho: [1.9, 0.95] }));
  }

  function listarLimites() {
    const quantos = Math.floor(avenida.comprimento / 1150);
    return Array.from({ length: quantos }, (_, i) => ({ s: 700 + i * 1150, tipo: 'baixa', desenho: () => desenharLimite(80), tamanho: [0.75, 0.75] }));
  }

  function montar({ de, ate, origem }) {
    return lista.filter(({ s }) => s >= de * avenida.passo && s < ate * avenida.passo).map((placa) => fincar(placa, origem)).filter(Boolean);
  }

  /** De noite a película da placa devolve a luz do farol: ela fica legível sem acender como letreiro. */
  function criarChapa(desenho) {
    const chapa = new MeshStandardMaterial({ map: desenho, roughness: 0.45, side: DoubleSide, emissiveMap: desenho });
    chapa.emissive = acesa;
    return chapa;
  }

  function fincar({ s, tipo, desenho, tamanho }, origem) {
    if (corte.tunel[Math.round(s / avenida.passo)]) return null;
    const tira = corte.tiras.find(({ nome }) => nome === (tipo === 'canteiro' ? 'meio-4' : 'pista-do-jogo'));
    const medidas = corte.medirTira(tira, s);
    const d = tipo === 'canteiro' ? medidas.esquerda - 3 : medidas.direita + 0.9;
    const { x, y, z, rumo } = corte.regua.posicionar(s, d);
    const grupo = new Group();
    grupo.position.set(x - origem.x, y - origem.y, z - origem.z);
    grupo.rotation.y = -rumo;
    const chapa = new Mesh(new PlaneGeometry(...tamanho), criarChapa(desenho()));
    if (tipo === 'alta') {
      chapa.position.set(-2.35, 6.35, 0.12);
      grupo.add(marcarDividida(new Mesh(hasteAlta, metal)), marcarDividida(new Mesh(braco, metal)));
    } else {
      chapa.position.set(0, tipo === 'canteiro' ? 3 : 2.5, 0.05);
      grupo.add(marcarDividida(new Mesh(hasteBaixa, metal)));
    }
    grupo.add(chapa);
    grupo.traverse((peca) => { peca.castShadow = true; });
    return grupo;
  }

  return { montar };
}

function marcarDividida(malha) {
  malha.userData.isGeometriaDividida = true;
  return malha;
}

function desenharRumo(linhas, cor) {
  return pintar(680, linhas.length > 1 ? 340 : 230, (pincel, l, a) => {
    pincel.fillStyle = cor === 'verde' ? '#0b6b3c' : '#5c3a1e';
    pincel.fillRect(0, 0, l, a);
    pincel.strokeStyle = '#f2f2ec';
    pincel.lineWidth = 9;
    pincel.strokeRect(13, 13, l - 26, a - 26);
    pincel.fillStyle = '#f2f2ec';
    linhas.forEach((linha, i) => {
      const y = (a * (i + 0.5)) / linhas.length + (linhas.length > 1 ? (i ? -14 : 14) : 0);
      escreverQueCaiba(pincel, linha, 36, y, l - 150, 84, 'left');
      desenharSeta(pincel, l - 74, y);
    });
  });
}

/** Seta pra cima: segue em frente. */
function desenharSeta(pincel, x, y) {
  pincel.beginPath();
  [[0, -42], [30, -8], [11, -8], [11, 42], [-11, 42], [-11, -8], [-30, -8]].forEach(([dx, dy], i) => (i ? pincel.lineTo(x + dx, y + dy) : pincel.moveTo(x + dx, y + dy)));
  pincel.fill();
}

function desenharEstacao(nome) {
  return pintar(480, 240, (pincel, l, a) => {
    pincel.fillStyle = '#1257b8';
    pincel.fillRect(0, 0, l, a);
    pincel.fillStyle = '#f4f4f0';
    escreverQueCaiba(pincel, 'BRT', 26, 72, 200, 84, 'left');
    escreverQueCaiba(pincel, nome, 26, 172, l - 52, 58, 'left');
  });
}

function desenharLimite(kmh) {
  return pintar(256, 256, (pincel) => {
    pincel.fillStyle = '#c3141f';
    pincel.beginPath();
    pincel.arc(128, 128, 126, 0, Math.PI * 2);
    pincel.fill();
    pincel.fillStyle = '#f6f6f2';
    pincel.beginPath();
    pincel.arc(128, 128, 98, 0, Math.PI * 2);
    pincel.fill();
    pincel.fillStyle = '#121316';
    escreverQueCaiba(pincel, String(kmh), 128, 134, 170, 118, 'center');
  });
}

export function escreverQueCaiba(pincel, texto, x, y, largura, tamanho, lado) {
  let letra = tamanho;
  do {
    pincel.font = `800 ${letra}px Nunito, sans-serif`;
    letra -= 3;
  } while (pincel.measureText(texto).width > largura && letra > 14);
  pincel.textAlign = lado;
  pincel.textBaseline = 'middle';
  pincel.fillText(texto, x, y);
}

export function pintar(largura, altura, desenhar) {
  const tela = document.createElement('canvas');
  tela.width = largura;
  tela.height = altura;
  desenhar(tela.getContext('2d'), largura, altura);
  const textura = new CanvasTexture(tela);
  textura.colorSpace = SRGBColorSpace;
  textura.anisotropy = 8;
  return textura;
}
