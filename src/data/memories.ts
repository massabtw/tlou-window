export interface MemoryPoint {
  id: string;
  label: string;
  /** Normalized 0..1 coordinates from top-left of the 16:9 source video frame */
  mediaX: number;
  mediaY: number;
  /** Layer A whisper (golden memory) */
  calm: string;
  /** Layer B whisper (Seattle / tension) */
  tense: string;
}

/**
 * Coordinates calibrated directly against temp-media/ref-frame.png (1920x1080):
 * - window-light: upper sunlit window panes & golden beam
 * - curtain: sheer white curtain billowing left of the glass
 * - left-shadow: dark peeling plaster wall on the left
 * - windowsill: weathered sill & illuminated green vine leaf
 */
export const MEMORIES: MemoryPoint[] = [
  {
    id: "window-light",
    label: "Feixe de luz da janela",
    mediaX: 0.66,
    mediaY: 0.28,
    calm: "Ela ainda lembra de quando a luz da manhã não trazia medo.",
    tense: "Hoje, até o sol parece memória de outra pessoa.",
  },
  {
    id: "curtain",
    label: "Cortina branca ao vento",
    mediaX: 0.49,
    mediaY: 0.36,
    calm: "Você pode fugir por mil quilômetros. O vento ainda tem o mesmo cheiro.",
    tense: "O silêncio não cura. Ele só deixa a culpa falar mais alto.",
  },
  {
    id: "left-shadow",
    label: "Sombra funda na parede esquerda",
    mediaX: 0.29,
    mediaY: 0.56,
    calm: "Um juramento feito por amor também sabe quebrar o mundo.",
    tense: "Quantas vezes você se mata tentando vingar quem já morreu?",
  },
  {
    id: "windowsill",
    label: "Parapeito e vegetação",
    mediaX: 0.72,
    mediaY: 0.8,
    calm: "Procure pela luz quando estiver perdido na escuridão.",
    tense: "E quando não sobrar luz nenhuma… só continue respirando.",
  },
];

const SHADER_ZOOM = 1.045;

/**
 * Mirrors flashlight.frag.ts object-cover + zoom transform so hit-testing
 * and MemoryWhisper placement stay locked to real visual features at any viewport size.
 * Returns normalized screen coordinates (0..1, top-left origin).
 */
export function mediaToScreenUV(
  mediaX: number,
  mediaY: number,
  viewportWidth: number,
  viewportHeight: number,
  mediaAspect = 16 / 9
): { x: number; y: number } {
  const screenAspect = Math.max(viewportWidth / Math.max(viewportHeight, 1), 0.1);

  // Convert media top-left coords to shader centered bottom-left UV
  let cx = (mediaX - 0.5) * SHADER_ZOOM;
  let cy = (1 - mediaY - 0.5) * SHADER_ZOOM;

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
