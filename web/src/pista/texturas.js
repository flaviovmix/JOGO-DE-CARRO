import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, SRGBColorSpace } from 'three';

const TAMANHO = 512;

/** Relevo do asfalto: RG = inclinação do grão, B = altura (poça e brilho), A = mancha larga. */
export function criarRelevoDoAsfalto() {
  const pedras = somarRuidos([[128, 0.55], [220, 0.45]]);
  const manchas = somarRuidos([[4, 0.55], [9, 0.3], [21, 0.15]]);
  const pixels = new Uint8Array(TAMANHO * TAMANHO * 4);
  for (let y = 0; y < TAMANHO; y += 1) {
    for (let x = 0; x < TAMANHO; x += 1) {
      const i = y * TAMANHO + x;
      const direita = pedras[y * TAMANHO + ((x + 1) % TAMANHO)];
      const abaixo = pedras[((y + 1) % TAMANHO) * TAMANHO + x];
      pixels[i * 4] = emByte(0.5 + (pedras[i] - direita) * 1.6);
      pixels[i * 4 + 1] = emByte(0.5 + (pedras[i] - abaixo) * 1.6);
      pixels[i * 4 + 2] = emByte(pedras[i]);
      pixels[i * 4 + 3] = emByte(manchas[i]);
    }
  }
  const textura = new DataTexture(pixels, TAMANHO, TAMANHO, RGBAFormat);
  textura.wrapS = RepeatWrapping;
  textura.wrapT = RepeatWrapping;
  textura.minFilter = LinearMipmapLinearFilter;
  textura.magFilter = LinearFilter;
  textura.generateMipmaps = true;
  textura.anisotropy = 8;
  textura.needsUpdate = true;
  return textura;
}

function emByte(valor) {
  return Math.max(0, Math.min(255, Math.round(valor * 255)));
}

/** Soma ruídos que se repetem sem emenda, um por tamanho de grade. */
function somarRuidos(camadas) {
  const soma = new Float32Array(TAMANHO * TAMANHO);
  for (const [grade, peso] of camadas) {
    const sorteados = Float32Array.from({ length: grade * grade }, () => Math.random());
    for (let y = 0; y < TAMANHO; y += 1) {
      for (let x = 0; x < TAMANHO; x += 1) {
        soma[y * TAMANHO + x] += peso * lerRuido(sorteados, grade, (x / TAMANHO) * grade, (y / TAMANHO) * grade);
      }
    }
  }
  return soma;
}

function lerRuido(sorteados, grade, x, y) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = suavizar(x - x0);
  const fy = suavizar(y - y0);
  const valor = (i, j) => sorteados[((y0 + j) % grade) * grade + ((x0 + i) % grade)];
  const cima = valor(0, 0) + (valor(1, 0) - valor(0, 0)) * fx;
  const baixo = valor(0, 1) + (valor(1, 1) - valor(0, 1)) * fx;
  return cima + (baixo - cima) * fy;
}

function suavizar(t) {
  return t * t * (3 - 2 * t);
}

const CORES_DAS_PLACAS = ['#1f4fb8', '#0f8f86', '#f2f2ee', '#5a2ea6', '#e8641b', '#f2f2ee', '#c81f2d', '#101318'];

/** Placas do muro: uma cor por pedaço, com o nome AFX em algumas. */
export function criarPlacasDoMuro() {
  const tela = document.createElement('canvas');
  tela.width = 2048;
  tela.height = 64;
  const pincel = tela.getContext('2d');
  const largura = tela.width / CORES_DAS_PLACAS.length;
  CORES_DAS_PLACAS.forEach((cor, i) => {
    pincel.fillStyle = cor;
    pincel.fillRect(i * largura, 0, largura, tela.height);
    if (i % 2 === 1) return;
    pincel.fillStyle = cor === '#f2f2ee' ? '#101318' : '#ffffff';
    pincel.font = '900 46px Nunito, sans-serif';
    pincel.textAlign = 'center';
    pincel.textBaseline = 'middle';
    pincel.fillText('AFX', (i + 0.5) * largura, tela.height / 2 + 3);
  });
  const textura = new CanvasTexture(tela);
  textura.colorSpace = SRGBColorSpace;
  textura.wrapS = RepeatWrapping;
  textura.anisotropy = 8;
  textura.repeat.set(1 / 64, 1);
  return textura;
}
