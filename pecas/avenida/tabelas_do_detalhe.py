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
    # Américas Shopping: a frente dos táxis, o gramado da esquina e o lado da Benvindo de Novaes; o canteiro da loja de carros
    (6726, 6768, -69.5, 8.0), (6572, 6606, -64.0, 11.0), (6186, 6212, -66.0, 6.0),
    # Recreio Shopping, Everglades, Barra Tower, Barra Bonita, templo, Ribalta, Meliá, Barra Mall, Rio Design, Millennium, Guanabara e Città
    (3850, 3938, 33.0, 11.0), (2870, 2960, 46.0, 9.0), (4096, 4190, 34.0, 11.0), (12292, 12380, -66.0, 14.0), (13210, 13300, 32.0, 15.0), (13838, 13930, 30.0, 11.0), (14080, 14160, 30.0, 10.0),
    (14300, 14420, -58.0, 20.0), (14690, 14812, 30.0, 14.0), (14848, 14950, 32.0, 9.0), (19574, 19690, 29.5, 24.0), (21236, 21300, -66.0, 14.0), (21346, 21420, -68.0, 14.0), (21180, 21240, 32.0, 9.0),
    # debaixo da ponte do metrô e na beira do canal
    (23020, 23160, -45.0, 11.0), (23420, 23760, 28.0, 34.0),
)

# Plantas olhadas uma a uma: (m, d, qual)
PLANTAS = (
    *((s, d, "palmeira") for s, d in ((6697, -72), (6690, -78), (6686, -88), (6688, -100), (6694, -113), (6702, -124), (6711, -134), (6720, -145), (6729, -155), (6742, -166), (6764, -180), (6769, -185),
                                       (6786, -199), (6800, -212), (6822, -229), (6833, -238), (6862, -258), (6873, -266), (6888, -277), (6904, -289), (6921, -301))),
    *((s, d, "moita") for s, d in ((6699, -82), (6692, -92), (6695, -106), (6703, -117), (6714, -129), (6724, -140), (6734, -150), (6748, -162), (6776, -187), (6808, -213), (6816, -219), (6868, -258), (6880, -267), (6896, -279))),
)

# Prédio que está na rua e não está no mapa: (nome, marcas, cantos em m do percurso e de lado)
PREDIOS_QUE_FALTAM = (
    ("falta-6815", {"building": "retail", "name": "American Pet", "shop": "pet"}, ((6800, -84), (6829, -84), (6829, -104), (6800, -104))),
    ("falta-19627", {"building": "retail", "name": "Guanabara", "shop": "supermarket"},
     ((19697, 34), (19569, 36), (19569, 45), (19565, 54), (19569, 120), (19575, 133), (19603, 132), (19605, 171), (19615, 171), (19615, 165), (19695, 164), (19699, 160))),
    ("falta-23490", {"building": "retail", "name": "AB Gotland", "shop": "car"}, ((23440, 38), (23540, 38), (23540, 74), (23440, 74))),
    ("falta-23665", {"building": "retail", "name": "Barra Grill", "amenity": "restaurant"}, ((23648, 32), (23684, 32), (23684, 58), (23648, 58))),
    ("falta-23960", {"building": "retail", "name": "Motos da Joatinga", "shop": "motorcycle"}, ((23934, 44), (23972, 44), (23972, 72), (23934, 72))),
)

# Ponto de táxi: (m do primeiro, d, quantos, de quantos em quantos m). Os carros ficam em fila, ao longo da avenida.
PONTOS_DE_TAXI = ((6731, -66.5, 4, 6.2),)

# O posto do meio da avenida: ali o canteiro inteiro é asfalto. (m de, m até, d do meio, largura)
PATIO_NO_CANTEIRO = ((15716, 15838, 10.0, 15.0),)

# Prédios do mapa que não entram: o terreno vazio do km 18,4 e o Barra Garden, que o mapa tem duas vezes.
FORA_DO_JOGO = ("w430893901", "r1965132-0")
