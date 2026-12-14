export type CinemaChainId = 'xxi' | 'cgv' | 'cinepolis' | 'flix';

export interface CinemaChain {
  id: CinemaChainId;
  name: string;
  shortName: string;
  brandColor: string;
}

export interface StudioSpec {
  id: string;
  chainId: CinemaChainId;
  name: string;
  shortName: string;
  locationExample: string;
  badge: string;
  description: string;
  audio: string;
  projection: string;
  // Physical screen dimensions in meters
  screenWidthM: number;
  screenHeightM: number;
  screenBottomElevationM: number; // height of bottom of screen from front floor
  screenCurved: boolean;
  isSidePanoramic?: boolean; // e.g., ScreenX
  // Auditorium seating geometry in meters
  rows: string[]; // Front (A) to Back
  cols: number;
  aislesAfterCols: number[]; // e.g. [4, 16] puts vertical aisle gaps after col 4 and col 16
  firstRowDistM: number; // distance from screen to row 0 (Row A)
  rowPitchM: number; // front-to-back spacing per row
  rowRiseM: number; // stadium elevation rise per row
  seatWidthM: number; // left-to-right pitch per seat
  seatStyle: 'standard' | 'recliner' | 'sofa';
  idealHfovMin: number;
  idealHfovMax: number;
  defaultSeat: { row: number; col: number };
}

export const CINEMA_CHAINS: CinemaChain[] = [
  { id: 'xxi', name: 'Cinema XXI', shortName: 'XXI', brandColor: '#d4a64a' },
  { id: 'cgv', name: 'CGV Cinemas', shortName: 'CGV', brandColor: '#e04f47' },
  { id: 'cinepolis', name: 'Cinépolis', shortName: 'Cinépolis', brandColor: '#3b82f6' },
  { id: 'flix', name: 'FLIX Cinema', shortName: 'FLIX', brandColor: '#a855f7' },
];

export const STUDIOS: StudioSpec[] = [
  // ================= CINEMA XXI =================
  {
    id: 'xxi-imax',
    chainId: 'xxi',
    name: 'IMAX Laser XXI',
    shortName: 'IMAX Laser',
    locationExample: 'Gandaria City · Kelapa Gading · Summarecon · TSM',
    badge: 'IMAX 1.90:1',
    description: 'Layar cekung floor-to-ceiling dengan proyektor Dual 4K Laser dan kemiringan stadium curam untuk imersi penuh.',
    audio: 'IMAX 12-Channel Precision Sound',
    projection: 'Dual 4K Laser · 1.90:1 Expanded',
    screenWidthM: 22.0,
    screenHeightM: 12.2,
    screenBottomElevationM: 1.5,
    screenCurved: true,
    rows: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'M'],
    cols: 22,
    aislesAfterCols: [4, 18],
    firstRowDistM: 6.4,
    rowPitchM: 1.12,
    rowRiseM: 0.48,
    seatWidthM: 0.62,
    seatStyle: 'standard',
    idealHfovMin: 46,
    idealHfovMax: 62,
    defaultSeat: { row: 6, col: 11 }, // G11
  },
  {
    id: 'xxi-infinity',
    chainId: 'xxi',
    name: 'XXI Infinity Vision',
    shortName: 'Infinity Vision',
    locationExample: 'Studio 1 PLF · Agora · Pondok Indah · Kota Kasablanka',
    badge: 'PLF Atmos',
    description: 'Layar Premium Large Format bersertifikat Infinity Vision dengan tata suara Dolby Atmos dan proyeksi 4K Laser.',
    audio: 'Dolby Atmos',
    projection: '4K Laser · 1.90:1',
    screenWidthM: 17.6,
    screenHeightM: 9.2,
    screenBottomElevationM: 1.9,
    screenCurved: false,
    rows: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L'],
    cols: 20,
    aislesAfterCols: [4, 16],
    firstRowDistM: 5.8,
    rowPitchM: 1.08,
    rowRiseM: 0.36,
    seatWidthM: 0.6,
    seatStyle: 'standard',
    idealHfovMin: 38,
    idealHfovMax: 52,
    defaultSeat: { row: 5, col: 10 }, // F10
  },
  {
    id: 'xxi-deluxe',
    chainId: 'xxi',
    name: 'Cinema XXI Deluxe / Reguler',
    shortName: 'Deluxe / Reguler',
    locationExample: 'Seluruh cabang Cinema XXI Indonesia',
    badge: 'Standard 2.39:1',
    description: 'Format studio reguler paling luas di Indonesia dengan tata kursi ergonomis dan layar rasio sinematik.',
    audio: 'Dolby Digital 7.1',
    projection: '2K / 4K Digital Laser',
    screenWidthM: 12.6,
    screenHeightM: 5.4,
    screenBottomElevationM: 2.1,
    screenCurved: false,
    rows: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K'],
    cols: 16,
    aislesAfterCols: [3, 13],
    firstRowDistM: 5.0,
    rowPitchM: 1.04,
    rowRiseM: 0.3,
    seatWidthM: 0.58,
    seatStyle: 'standard',
    idealHfovMin: 34,
    idealHfovMax: 46,
    defaultSeat: { row: 5, col: 8 }, // F8
  },
  {
    id: 'xxi-premiere',
    chainId: 'xxi',
    name: 'The Premiere XXI',
    shortName: 'The Premiere',
    locationExample: 'Plaza Senayan · Senayan City · PIM 2 · Tunjungan Plaza',
    badge: 'Recliner VIP',
    description: 'Studio eksklusif berkapasitas terbatas dengan kursi kulit recliner elektrik lebar dan jarak kaki super lega.',
    audio: 'Dolby Atmos / 7.1',
    projection: '4K Laser Projection',
    screenWidthM: 10.8,
    screenHeightM: 4.8,
    screenBottomElevationM: 1.8,
    screenCurved: false,
    rows: ['A', 'B', 'C', 'D', 'E'],
    cols: 8,
    aislesAfterCols: [2, 6],
    firstRowDistM: 5.4,
    rowPitchM: 1.85,
    rowRiseM: 0.38,
    seatWidthM: 0.95,
    seatStyle: 'recliner',
    idealHfovMin: 34,
    idealHfovMax: 46,
    defaultSeat: { row: 2, col: 4 }, // C4
  },

  // ================= CGV CINEMAS =================
  {
    id: 'cgv-starium',
    chainId: 'cgv',
    name: 'CGV Starium',
    shortName: 'Starium',
    locationExample: 'CGV Grand Indonesia, Jakarta',
    badge: 'Curved Giant',
    description: 'Layar cekung raksasa 22,3 m × 12,8 m dengan 16-Channel Surround dan kapasitas besar khas flagship CGV.',
    audio: '16-Channel Surround Sound',
    projection: 'Dual 4K Laser · Curved 1.85:1',
    screenWidthM: 22.3,
    screenHeightM: 12.8,
    screenBottomElevationM: 1.7,
    screenCurved: true,
    rows: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'M', 'N'],
    cols: 24,
    aislesAfterCols: [5, 19],
    firstRowDistM: 6.6,
    rowPitchM: 1.12,
    rowRiseM: 0.42,
    seatWidthM: 0.6,
    seatStyle: 'standard',
    idealHfovMin: 42,
    idealHfovMax: 56,
    defaultSeat: { row: 7, col: 12 }, // H12
  },
  {
    id: 'cgv-screenx',
    chainId: 'cgv',
    name: 'CGV ScreenX / 4DX',
    shortName: 'ScreenX / 4DX',
    locationExample: 'Grand Indonesia · Central Park · Paris Van Java',
    badge: '270° Panoramic',
    description: 'Proyeksi panoramik 270° hingga dinding kiri-kanan untuk pengalaman menonton Doomsday & Dune yang mengelilingi pandangan.',
    audio: 'Dolby Atmos / 7.1',
    projection: '270° Multi-Projection ScreenX',
    screenWidthM: 14.5,
    screenHeightM: 6.4,
    screenBottomElevationM: 1.9,
    screenCurved: false,
    isSidePanoramic: true,
    rows: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J'],
    cols: 16,
    aislesAfterCols: [4, 12],
    firstRowDistM: 5.5,
    rowPitchM: 1.12,
    rowRiseM: 0.34,
    seatWidthM: 0.62,
    seatStyle: 'standard',
    idealHfovMin: 36,
    idealHfovMax: 48,
    defaultSeat: { row: 5, col: 8 }, // F8
  },
  {
    id: 'cgv-reguler',
    chainId: 'cgv',
    name: 'CGV Reguler / Satin',
    shortName: 'Reguler / Satin',
    locationExample: 'Seluruh cabang CGV Indonesia',
    badge: 'Standard / Satin',
    description: 'Studio reguler CGV dengan kemiringan stadium nyaman dan opsi baris Satin berbahan kulit lembut.',
    audio: 'Dolby Digital 7.1',
    projection: '4K Digital Projection',
    screenWidthM: 13.2,
    screenHeightM: 5.6,
    screenBottomElevationM: 2.0,
    screenCurved: false,
    rows: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K'],
    cols: 18,
    aislesAfterCols: [4, 14],
    firstRowDistM: 5.2,
    rowPitchM: 1.05,
    rowRiseM: 0.31,
    seatWidthM: 0.58,
    seatStyle: 'standard',
    idealHfovMin: 34,
    idealHfovMax: 46,
    defaultSeat: { row: 5, col: 9 }, // F9
  },
  {
    id: 'cgv-velvet',
    chainId: 'cgv',
    name: 'CGV Velvet Class',
    shortName: 'Velvet Class',
    locationExample: 'Grand Indonesia · Pacific Place · Central Park',
    badge: 'Sofa Bed',
    description: 'Studio sofa bed premium untuk berdua dengan bantal & selimut, sudut pandang santai tanpa pegal.',
    audio: 'Dolby 7.1',
    projection: '4K Laser Projection',
    screenWidthM: 11.5,
    screenHeightM: 5.0,
    screenBottomElevationM: 1.8,
    screenCurved: false,
    rows: ['A', 'B', 'C', 'D', 'E'],
    cols: 6,
    aislesAfterCols: [2, 4],
    firstRowDistM: 5.6,
    rowPitchM: 2.1,
    rowRiseM: 0.4,
    seatWidthM: 1.45,
    seatStyle: 'sofa',
    idealHfovMin: 34,
    idealHfovMax: 46,
    defaultSeat: { row: 2, col: 3 }, // C3
  },

  // ================= CINÉPOLIS =================
  {
    id: 'cinepolis-ultraxd',
    chainId: 'cinepolis',
    name: 'Cinépolis ULTRA XD',
    shortName: 'ULTRA XD',
    locationExample: 'Maxxbox Lippo Village, Karawaci',
    badge: '370× LCD 55"',
    description: 'Salah satu layar bioskop terbesar di Indonesia (24,4 m × 12,65 m melengkung), Dual 4K Laser & Dolby Atmos.',
    audio: 'Dolby Atmos',
    projection: 'Dual 4K Laser · Curved 1.93:1',
    screenWidthM: 24.4,
    screenHeightM: 12.65,
    screenBottomElevationM: 1.6,
    screenCurved: true,
    rows: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'M'],
    cols: 24,
    aislesAfterCols: [5, 19],
    firstRowDistM: 6.8,
    rowPitchM: 1.15,
    rowRiseM: 0.45,
    seatWidthM: 0.62,
    seatStyle: 'standard',
    idealHfovMin: 44,
    idealHfovMax: 58,
    defaultSeat: { row: 6, col: 12 }, // G12
  },
  {
    id: 'cinepolis-macroxe',
    chainId: 'cinepolis',
    name: 'Cinépolis Macro XE',
    shortName: 'Macro XE',
    locationExample: 'Senayan Park · Pejaten · Medan · Bali',
    badge: 'Large Atmos',
    description: 'Layar jumbo Macro XE dengan kejernihan tinggi dan dentuman Dolby Atmos yang presisi di kursi tengah.',
    audio: 'Dolby Atmos',
    projection: '4K Laser · 1.89:1',
    screenWidthM: 18.5,
    screenHeightM: 9.8,
    screenBottomElevationM: 1.8,
    screenCurved: false,
    rows: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L'],
    cols: 20,
    aislesAfterCols: [4, 16],
    firstRowDistM: 5.9,
    rowPitchM: 1.08,
    rowRiseM: 0.38,
    seatWidthM: 0.6,
    seatStyle: 'standard',
    idealHfovMin: 38,
    idealHfovMax: 52,
    defaultSeat: { row: 5, col: 10 }, // F10
  },
  {
    id: 'cinepolis-reguler',
    chainId: 'cinepolis',
    name: 'Cinépolis Reguler / VIP',
    shortName: 'Reguler / VIP',
    locationExample: 'Senayan Park · Lippo Mall Kemang · Seluruh Indonesia',
    badge: 'Standard / VIP',
    description: 'Studio Cinépolis modern dengan kursi empuk berjarak lega dan visibilitas layar yang bersih.',
    audio: 'Dolby Digital 7.1',
    projection: '4K Digital Projection',
    screenWidthM: 12.8,
    screenHeightM: 5.5,
    screenBottomElevationM: 2.0,
    screenCurved: false,
    rows: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J'],
    cols: 16,
    aislesAfterCols: [3, 13],
    firstRowDistM: 5.1,
    rowPitchM: 1.06,
    rowRiseM: 0.32,
    seatWidthM: 0.6,
    seatStyle: 'standard',
    idealHfovMin: 34,
    idealHfovMax: 46,
    defaultSeat: { row: 4, col: 8 }, // E8
  },

  // ================= FLIX CINEMA =================
  {
    id: 'flix-luxe',
    chainId: 'flix',
    name: 'FLIX Hall / Luxe',
    shortName: 'Hall / Luxe',
    locationExample: 'ASHTA District 8 · PIK Avenue · Grand Galaxy Park',
    badge: 'Dolby Atmos',
    description: 'Bioskop butik modern dengan kursi ergonomis ber-legroom luas, tata akustik jernih, dan layar kontras tinggi.',
    audio: 'Dolby Atmos',
    projection: '4K Laser Projection',
    screenWidthM: 14.0,
    screenHeightM: 6.2,
    screenBottomElevationM: 1.85,
    screenCurved: false,
    rows: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J'],
    cols: 16,
    aislesAfterCols: [4, 12],
    firstRowDistM: 5.4,
    rowPitchM: 1.15,
    rowRiseM: 0.36,
    seatWidthM: 0.64,
    seatStyle: 'recliner',
    idealHfovMin: 36,
    idealHfovMax: 48,
    defaultSeat: { row: 4, col: 8 }, // E8
  },
];

export function getStudioById(id: string | null | undefined): StudioSpec {
  return STUDIOS.find((s) => s.id === id) ?? STUDIOS[0];
}

export function getSeatLabel(studio: StudioSpec, row: number, col: number): string {
  const rowLetter = studio.rows[row] ?? 'A';
  return `${rowLetter}${col + 1}`;
}

export function parseSeatLabel(studio: StudioSpec, label: string | null | undefined): { row: number; col: number } | null {
  if (!label) return null;
  const match = /^([A-Za-z]+)(\d+)$/.exec(label.trim());
  if (!match) return null;
  const rowIdx = studio.rows.indexOf(match[1].toUpperCase());
  const colIdx = parseInt(match[2], 10) - 1;
  if (rowIdx < 0 || colIdx < 0 || colIdx >= studio.cols) return null;
  return { row: rowIdx, col: colIdx };
}
