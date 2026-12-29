"""O que o mapa não diz e foi olhado no Street View: grades, palmeiras e o que fica de fora, em metros do percurso (m de, m
até) e metros de lado do meio da pista (d, negativo à esquerda de quem vai pra Zona Sul). Uma fatia por trecho da avenida.
"""

# O trecho do BarraShopping foi olhado inteiro: ali as grades são só as daqui, e não os muros do mapa.
BARRASHOPPING = (15080.0, 19420.0)

GRADES = (
    # BarraShopping: Info Barra, Bosque, Hortifruti, Carrefour, Barra Plaza, shopping, 4200, Blocos, banco e Bayside
    (15268, 15492, -62.7, "verde"), (15930, 16168, -62.0, "mata"), (16214, 16392, -62.0, "mata"), (16140, 16190, 31.5, "branca"), (17075, 17268, -91.0, "escura"),
    (17080, 17192, 45.0, "verde"), (17462, 17838, -87.5, "verde"), (18050, 18166, -66.5, "cinza"), (18356, 18446, -66.0, "tapume"),
    (18716, 18990, 33.0, "branca"), (18706, 18900, -64.0, "verde"), (18996, 19090, -66.0, "branca"),
)

# (m de, m até, d, de quantos em quantos m)
PALMEIRAS = (
    (17464, 17838, -90.0, 11.0), (17858, 17905, -74.0, 9.0), (18050, 18166, -69.0, 14.0), (17078, 17192, 47.0, 9.0), (18222, 18262, -72.0, 7.0),
    (18716, 18990, 36.0, 21.0), (18996, 19086, -68.0, 18.0), (16176, 16212, -57.0, 9.0),
)

# O posto do meio da avenida: ali o canteiro inteiro é asfalto. (m de, m até, d do meio, largura)
PATIO_NO_CANTEIRO = ((15716, 15838, 10.0, 15.0),)

# Prédios do mapa que não entram: o terreno vazio do km 18,4 e o Barra Garden, que o mapa tem duas vezes.
FORA_DO_JOGO = ("w430893901", "r1965132-0")
