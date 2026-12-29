import { BoxGeometry, CanvasTexture, CylinderGeometry, DoubleSide, Group, InstancedMesh, Mesh, MeshLambertMaterial, Object3D, PlaneGeometry, SRGBColorSpace } from 'three';
import { mergeGeometries } from '../../vendor/BufferGeometryUtils.js';
import { acharCurvasFechadas } from '../pista/fita.js';

const AFASTAMENTO = 5.2; //   m além da borda do asfalto
const RETA_QUE_PEDE_AVISO = 90;

/** O que fica na beira: pórtico da largada, placas de freada, setas nas curvas fechadas e postes de bandeira. */
export function criarBeiraDaPista({ tracado, relevo, pista }) {
  const grupo = new Group();
  const preto = new MeshLambertMaterial({ color: 0x24262b });
  const curvas = acharCurvasFechadas(tracado, pista.zebraAteORaio);
  const portico = criarPortico(tracado, pista, preto);
  const placas = [...escolherAvisosDeFreada(curvas, tracado, pista), ...escolherSetas(curvas, pista)].map((aviso) => fincarPlaca(aviso, tracado, relevo));
  const pes = criarPes(placas, preto);
  grupo.add(portico, pes, ...placas.map(({ placa }) => placa));
  return { grupo, sombras: [...portico.children, pes, ...placas.map(({ placa }) => placa)] };
}

function criarPortico(tracado, { meiaLargura, largadaEm }, metal) {
  const { x, y, z, rumo } = tracado.posicionar(largadaEm + 4, 0);
  const portico = new Group();
  portico.position.set(x, y, z);
  portico.rotation.y = -rumo;
  const largo = meiaLargura + 3;
  const colunas = [-1, 1].flatMap((lado) => [0, 0.9].map((recuo) => new BoxGeometry(0.28, 7.4, 0.28).translate(lado * largo, 3.7, recuo)));
  const travessas = [6.1, 7.7].flatMap((altura) => [0, 0.9].map((recuo) => new BoxGeometry(largo * 2, 0.16, 0.16).translate(0, altura, recuo)));
  const estrutura = new Mesh(mergeGeometries([...colunas, ...travessas]), metal);
  const faixa = new Mesh(new BoxGeometry(largo * 2 - 0.4, 1.36, 0.12), new MeshLambertMaterial({ map: desenharLargada(), emissive: 0xffffff, emissiveMap: desenharLargada(), emissiveIntensity: 0.18 }));
  faixa.position.set(0, 6.9, 0.98);
  portico.add(estrutura, faixa);
  portico.updateMatrixWorld(true);
  return portico;
}

/** 150, 100 e 50 metros antes de cada curva que vem depois de uma reta de verdade. */
function escolherAvisosDeFreada(curvas, tracado, { meiaLargura }) {
  return curvas.flatMap(({ de, lado }, i) => {
    const anterior = curvas[(i - 1 + curvas.length) % curvas.length];
    const reta = tracado.normalizar(de - anterior.ate);
    if (reta < RETA_QUE_PEDE_AVISO) return [];
    return [150, 100, 50].filter((metros) => metros < reta - 30).map((metros) => ({
      s: de - metros, d: -lado * (meiaLargura + AFASTAMENTO - 1.6), desenho: `freada-${metros}`, tamanho: [0.9, 1.25], altura: 1.5,
    }));
  });
}

/** Setas amarelas do lado de fora das curvas mais fechadas. */
function escolherSetas(curvas, { meiaLargura }) {
  return curvas.filter(({ raio }) => raio <= 50).flatMap(({ de, ate, lado, raio }) => {
    const quantas = Math.max(3, Math.min(7, Math.round((ate - de) / 9)));
    return Array.from({ length: quantas }, (_, i) => ({
      s: de + ((ate - de) * (i + 0.5)) / quantas, d: -lado * (meiaLargura + AFASTAMENTO + (raio < 30 ? 2 : 0)), desenho: lado > 0 ? 'seta-direita' : 'seta-esquerda', tamanho: [1.5, 0.9], altura: 1.05, vira: lado * 0.35,
    }));
  });
}

const desenhosProntos = new Map();

function fincarPlaca({ s, d, desenho, tamanho, altura, vira = 0 }, tracado, relevo) {
  const { x, z, rumo } = tracado.posicionar(s, d);
  if (!desenhosProntos.has(desenho)) {
    desenhosProntos.set(desenho, new MeshLambertMaterial({ map: desenharPlaca(desenho, tamanho), side: DoubleSide }));
  }
  const placa = new Mesh(new PlaneGeometry(...tamanho), desenhosProntos.get(desenho));
  const chao = relevo.lerGrade(x, z);
  placa.position.set(x, chao + altura, z);
  // De frente pra quem vem: o plano nasce olhando pra +z, que é pra trás de quem anda no rumo zero.
  placa.rotation.y = -rumo + vira;
  placa.updateMatrixWorld(true);
  return { placa, x, z, chao, altura };
}

function criarPes(placas, metal) {
  const pes = new InstancedMesh(new CylinderGeometry(0.035, 0.035, 1, 8).translate(0, 0.5, 0), metal, placas.length);
  const pe = new Object3D();
  placas.forEach(({ x, z, chao, altura }, i) => {
    pe.position.set(x, chao - 0.1, z);
    pe.scale.set(1, altura + 0.1, 1);
    pe.updateMatrix();
    pes.setMatrixAt(i, pe.matrix);
  });
  pes.computeBoundingSphere();
  return pes;
}

function desenharPlaca(desenho, [largura, altura]) {
  return pintarTela(Math.round(largura * 220), Math.round(altura * 220), (pincel, l, a) => {
    if (desenho.startsWith('freada')) pintarFreada(pincel, l, a, desenho.split('-')[1]);
    else pintarSeta(pincel, l, a, desenho === 'seta-direita' ? 1 : -1);
  });
}

function pintarFreada(pincel, l, a, metros) {
  pincel.fillStyle = '#f3f3ee';
  pincel.fillRect(0, 0, l, a);
  pincel.fillStyle = '#c01420';
  const listras = Number(metros) / 50;
  for (let i = 0; i < listras; i += 1) pincel.fillRect(0, a * (0.62 + i * 0.13), l, a * 0.07);
  pincel.fillStyle = '#14161a';
  pincel.font = `900 ${Math.round(l * 0.48)}px Nunito, sans-serif`;
  pincel.textAlign = 'center';
  pincel.textBaseline = 'middle';
  pincel.fillText(metros, l / 2, a * 0.33);
}

function pintarSeta(pincel, l, a, lado) {
  pincel.fillStyle = '#14161a';
  pincel.fillRect(0, 0, l, a);
  pincel.strokeStyle = '#ffc400';
  pincel.lineWidth = a * 0.2;
  pincel.translate(l / 2, a / 2);
  pincel.scale(lado, 1);
  [-0.18, 0.14].forEach((onde) => {
    pincel.beginPath();
    pincel.moveTo(l * (onde - 0.08), -a * 0.36);
    pincel.lineTo(l * (onde + 0.1), 0);
    pincel.lineTo(l * (onde - 0.08), a * 0.36);
    pincel.stroke();
  });
}

function desenharLargada() {
  return pintarTela(1024, 70, (pincel, l, a) => {
    pincel.fillStyle = '#0a3d22';
    pincel.fillRect(0, 0, l, a);
    const quadrado = a / 4;
    for (let coluna = 0; coluna * quadrado < l; coluna += 1) {
      const isNoNome = coluna * quadrado > l * 0.33 && coluna * quadrado < l * 0.66;
      for (let linha = 0; linha < 4 && !isNoNome; linha += 1) {
        pincel.fillStyle = (coluna + linha) % 2 ? '#f5f5f0' : '#0b0d10';
        pincel.fillRect(coluna * quadrado, linha * quadrado, quadrado, quadrado);
      }
    }
    pincel.fillStyle = '#ffc400';
    pincel.font = '900 56px Nunito, sans-serif';
    pincel.textAlign = 'center';
    pincel.textBaseline = 'middle';
    pincel.fillText('AFX', l / 2, a / 2 + 4);
  });
}

function pintarTela(largura, altura, pintar) {
  const tela = document.createElement('canvas');
  tela.width = largura;
  tela.height = altura;
  pintar(tela.getContext('2d'), largura, altura);
  const textura = new CanvasTexture(tela);
  textura.colorSpace = SRGBColorSpace;
  textura.anisotropy = 8;
  return textura;
}
