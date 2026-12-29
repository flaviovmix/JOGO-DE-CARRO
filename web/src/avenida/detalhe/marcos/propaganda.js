/** Propaganda inventada: duas cores, um sol de faixas e duas linhas de letra. */
export function pintarPropaganda([escura, clara], titulo, linha) {
  const pintarEsta = (pincel, largura, altura) => {
    const fundo = pincel.createLinearGradient(0, 0, largura, altura);
    fundo.addColorStop(0, escura);
    fundo.addColorStop(1, clara);
    pincel.fillStyle = fundo;
    pincel.fillRect(0, 0, largura, altura);
    pincel.globalAlpha = 0.22;
    pincel.fillStyle = clara;
    for (let i = 0; i < 9; i += 1) {
      const angulo = (i / 9) * Math.PI * 2;
      pincel.beginPath();
      pincel.moveTo(largura * 0.7, altura * 0.28);
      pincel.arc(largura * 0.7, altura * 0.28, Math.max(largura, altura), angulo, angulo + 0.34);
      pincel.fill();
    }
    pincel.globalAlpha = 1;
    pincel.fillStyle = '#ffffff';
    pincel.textAlign = 'center';
    pincel.textBaseline = 'middle';
    [[titulo, 0.55, 0.2], [linha, 0.76, 0.13]].forEach(([texto, onde, alto]) => {
      pincel.font = `800 ${Math.min(altura * alto * 1.2, (largura * 1.5) / texto.length)}px Nunito, sans-serif`;
      pincel.fillText(texto, largura / 2, altura * onde, largura * 0.9);
    });
  };
  Object.defineProperty(pintarEsta, 'name', { value: titulo });
  return pintarEsta;
}
