export interface MemoryPoint {
  id: string;
  chapterRoman: string;
  date: string;
  location: string;
  title: string;
  label: string;
  /** Normalized 0..1 coordinates from top-left of the 16:9 source video frame */
  mediaX: number;
  mediaY: number;
  /** Layer A (Memória / Jackson) */
  calm: string;
  /** Layer B (O Luto / Seattle) */
  tense: string;
}

/**
 * Shared shader geometry constants so flashlight.frag.ts, sporeVertexShader,
 * diegetic 2D glints, and MemoryWhisper placement stay 100% locked.
 */
export const SHADER_ZOOM = 1.21;
export const SHADER_SHIFT_X = 0.075;
export const SHADER_PARALLAX = 0.01;

/**
 * 4 chronological memories spanning Part I & Part II, calibrated to the shifted frame:
 * - promise: golden sunlight window beam
 * - museum: billowing white curtain
 * - guitar: windowsill & illuminated vine foliage
 * - revenge: textured left shadow wall (now subtly lit)
 */
export const MEMORIES: MemoryPoint[] = [
  {
    id: "promise",
    chapterRoman: "I",
    date: "OUTONO 2033",
    location: "Salt Lake City",
    title: "A Promessa",
    label: "Feixe de luz da janela",
    mediaX: 0.65,
    mediaY: 0.3,
    calm: "No hospital dos Vagalumes, Joel descobriu o preço da cura. Entre salvar o mundo e perder outra filha, ele entrou atirando para salvar uma única menina.",
    tense:
      "Do lado de fora do carro, ele olhou para a Ellie e jurou que tudo o que disse era verdade. Foi a mentira que manteve os dois vivos — e que quebrou os dois por dentro.",
  },
  {
    id: "museum",
    chapterRoman: "II",
    date: "PRIMAVERA 2037",
    location: "Jackson, Wyoming",
    title: "O Museu",
    label: "Cortina branca ao vento",
    mediaX: 0.49,
    mediaY: 0.44,
    calm: "No aniversário de 16 anos, não existiam infectados, nem caçadores, nem medo. Só uma fita cassete de um foguete decolando e o riso de quem finalmente teve uma casa.",
    tense:
      "Quanto mais você ama alguém nesse mundo, mais alto fica o som do silêncio quando essa pessoa vai embora.",
  },
  {
    id: "guitar",
    chapterRoman: "III",
    date: "OUTONO 2038",
    location: "O Porão",
    title: "O Violão",
    label: "Parapeito e vegetação",
    mediaX: 0.72,
    mediaY: 0.77,
    calm: '"Se eu algum dia perdesse você, eu ia perder a mim mesmo." Um pai ensinando uma filha a tocar uma música que nenhum dos dois conseguia terminar sem doer.',
    tense:
      "Quando o rancor finalmente acaba, sobram dois dedos faltando e um violão encostado na janela — uma música que nunca mais volta a soar igual.",
  },
  {
    id: "revenge",
    chapterRoman: "IV",
    date: "INVERNO 2038",
    location: "Seattle, Dia 3",
    title: "A Vingança",
    label: "Parede esquerda na sombra",
    mediaX: 0.31,
    mediaY: 0.58,
    calm: "Ela deixou Jackson convencida de que atravessar o país inteiro com uma faca no bolso ia finalmente calar a dor presa no peito.",
    tense:
      "Sob a chuva fria de Seattle, a vingança não devolve quem você perdeu. Ela só apaga aos poucos o que ainda restava de você.",
  },
];

/**
 * Mirrors flashlight.frag.ts object-cover + zoom + horizontal shift + optional mouse parallax.
 * Returns normalized screen coordinates (0..1, top-left origin).
 */
export function mediaToScreenUV(
  mediaX: number,
  mediaY: number,
  viewportWidth: number,
  viewportHeight: number,
  mediaAspect = 16 / 9,
  mouseBottomX = 0.5,
  mouseBottomY = 0.5
): { x: number; y: number } {
  const screenAspect = Math.max(viewportWidth / Math.max(viewportHeight, 1), 0.1);
  const parallaxX = -(mouseBottomX - 0.5) * SHADER_PARALLAX;
  const parallaxY = -(mouseBottomY - 0.5) * SHADER_PARALLAX;

  // Invert computeMediaUv:
  // mUv = (centered / SHADER_ZOOM) + 0.5 + (SHADER_SHIFT_X, 0) + parallax
  let cx = (mediaX - parallaxX - 0.5 - SHADER_SHIFT_X) * SHADER_ZOOM;
  let cy = (1 - mediaY - parallaxY - 0.5) * SHADER_ZOOM;

  if (screenAspect > mediaAspect) {
    cy /= mediaAspect / screenAspect;
  } else {
    cx /= screenAspect / mediaAspect;
  }

  const screenUvX = cx + 0.5;
  const screenUvY = cy + 0.5;

  return {
    x: screenUvX,
    y: 1 - screenUvY,
  };
}
