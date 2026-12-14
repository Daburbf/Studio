export interface Film {
  id: 'doomsday' | 'dune';
  title: string;
  shortTitle: string;
  subtitle: string;
  youtubeId: string;
  youtubeUrl: string;
  channel: string;
  releaseDate: string;
  durationLabel: string;
  nativeAspect: number;
  imaxExpanded: boolean;
  aspectLabel: string;
  ambientRgb: string;
  accentHex: string;
  posterFallbackGradient: string;
}

export const FILMS: Film[] = [
  {
    id: 'doomsday',
    title: 'Avengers: Doomsday',
    shortTitle: 'Doomsday',
    subtitle: 'Final Trailer · Marvel Studios',
    youtubeId: 'Wb8Tq_HD4E8',
    youtubeUrl: 'https://www.youtube.com/watch?v=Wb8Tq_HD4E8',
    channel: 'Marvel Entertainment',
    releaseDate: '18 Des 2026',
    durationLabel: 'IMAX 1.90:1 / Scope 2.39:1',
    nativeAspect: 1.9,
    imaxExpanded: true,
    aspectLabel: 'Filmed for IMAX 1.90:1',
    ambientRgb: '48, 178, 126',
    accentHex: '#30b27e',
    posterFallbackGradient: 'radial-gradient(ellipse at 50% 40%, #163a2f 0%, #0a1414 55%, #050709 100%)',
  },
  {
    id: 'dune',
    title: 'Dune: Part Three',
    shortTitle: 'Dune',
    subtitle: 'Official Trailer 2 · Warner Bros.',
    youtubeId: 'awXcyt1G3fU',
    youtubeUrl: 'https://www.youtube.com/watch?v=awXcyt1G3fU',
    channel: 'Warner Bros. Pictures',
    releaseDate: '18 Des 2026',
    durationLabel: 'IMAX 1.90:1 / Scope 2.39:1',
    nativeAspect: 1.9,
    imaxExpanded: true,
    aspectLabel: 'Shot with IMAX Cameras',
    ambientRgb: '224, 152, 62',
    accentHex: '#e0983e',
    posterFallbackGradient: 'radial-gradient(ellipse at 50% 40%, #4d2c12 0%, #1c1008 55%, #080605 100%)',
  },
];

export function getFilmById(id: string | null | undefined): Film {
  return FILMS.find((f) => f.id === id) ?? FILMS[0];
}
