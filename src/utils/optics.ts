import { StudioSpec } from '../data/cinemas';

export interface SeatOptics {
  row: number;
  col: number;
  label: string;
  // Physical geometry
  distanceM: number;
  lateralOffsetM: number; // negative = left of center, positive = right of center
  eyeHeightM: number;
  screenCenterY: number;
  // Optical angles in degrees
  hfovDeg: number; // Horizontal viewing angle subtended by screen
  vfovDeg: number; // Vertical viewing angle subtended by screen
  neckTiltDeg: number; // Positive = looking up (dongak), Negative = looking down
  skewDeg: number; // Absolute horizontal off-axis angle
  signedYawDeg: number; // Positive = looking left toward center from right seat
  // Ratings
  score: number; // 0..100
  tier: 'sweet' | 'great' | 'good' | 'caution';
  verdict: string;
  advice: string;
  lcd55Count: number;
  // Normalized screen fill for viewport rendering
  screenWidthRatio: number; // Screen apparent angular width relative to human 86° viewport FOV
  verticalShiftRatio: number; // Apparent vertical offset on viewport
  horizontalShiftRatio: number; // Apparent horizontal offset on viewport
}

const RAD_TO_DEG = 180 / Math.PI;
const LCD_55_AREA_M2 = 1.218 * 0.685; // ~0.834 m² per 55-inch 16:9 display
const HUMAN_EYE_SEATED_M = 1.15;

export function computeSeatOptics(studio: StudioSpec, row: number, col: number): SeatOptics {
  const safeRow = Math.max(0, Math.min(studio.rows.length - 1, row));
  const safeCol = Math.max(0, Math.min(studio.cols - 1, col));

  // Distance from screen plane along Z axis
  const z = studio.firstRowDistM + safeRow * studio.rowPitchM;

  // Lateral offset accounting for aisle widths (each aisle adds ~0.9m)
  const aisleWidthM = 0.9;
  const totalWidthM =
    (studio.cols - 1) * studio.seatWidthM + studio.aislesAfterCols.length * aisleWidthM;
  let seatXFromLeft = safeCol * studio.seatWidthM;
  for (const aisleCol of studio.aislesAfterCols) {
    if (safeCol >= aisleCol) {
      seatXFromLeft += aisleWidthM;
    }
  }
  const x = seatXFromLeft - totalWidthM / 2;

  // Eye elevation from auditorium front floor
  const eyeY = safeRow * studio.rowRiseM + HUMAN_EYE_SEATED_M;
  const screenBottomY = studio.screenBottomElevationM;
  const screenTopY = screenBottomY + studio.screenHeightM;
  const screenCenterY = (screenBottomY + screenTopY) / 2;

  // Exact horizontal viewing angle from seat (x, z) to screen left (-W/2, 0) and right (+W/2, 0)
  const halfW = studio.screenWidthM / 2;
  const curveDepth = studio.screenCurved ? studio.screenWidthM * 0.055 : 0;
  const leftVecX = -halfW - x;
  const leftVecZ = z - curveDepth;
  const rightVecX = halfW - x;
  const rightVecZ = z - curveDepth;

  const angleLeft = Math.atan2(leftVecX, Math.max(0.5, leftVecZ));
  const angleRight = Math.atan2(rightVecX, Math.max(0.5, rightVecZ));
  const hfovDeg = Math.abs(angleRight - angleLeft) * RAD_TO_DEG;

  // Center horizontal yaw angle
  const signedYawDeg = Math.atan2(-x, z) * RAD_TO_DEG;
  const skewDeg = Math.abs(signedYawDeg);

  // Exact vertical viewing angle & neck tilt to screen center
  const horizDistToCenter = Math.hypot(x, z);
  const angleTop = Math.atan2(screenTopY - eyeY, horizDistToCenter);
  const angleBottom = Math.atan2(screenBottomY - eyeY, horizDistToCenter);
  const vfovDeg = Math.abs(angleTop - angleBottom) * RAD_TO_DEG;
  const neckTiltDeg = Math.atan2(screenCenterY - eyeY, horizDistToCenter) * RAD_TO_DEG;

  const distanceM = Math.hypot(x, z, screenCenterY - eyeY);

  // Scoring algorithm calibrated to THX / SMPTE / IMAX comfort guidelines
  const idealMid = (studio.idealHfovMin + studio.idealHfovMax) / 2;
  const idealHalfSpan = (studio.idealHfovMax - studio.idealHfovMin) / 2;

  // 1. HFOV score (max 48 pts)
  let hfovPenalty = 0;
  if (hfovDeg < studio.idealHfovMin) {
    hfovPenalty = (studio.idealHfovMin - hfovDeg) * 1.9;
  } else if (hfovDeg > studio.idealHfovMax) {
    hfovPenalty = (hfovDeg - studio.idealHfovMax) * 1.75;
  } else {
    hfovPenalty = (Math.abs(hfovDeg - idealMid) / idealHalfSpan) * 5;
  }

  // 2. Neck tilt score (max 28 pts; slight upward +3°..+10° is comfortable, >18° causes neck strain)
  let tiltPenalty = 0;
  const comfortableTilt = 5;
  if (neckTiltDeg > 14) {
    tiltPenalty = (neckTiltDeg - 14) * 2.5 + 6;
  } else if (neckTiltDeg < -10) {
    tiltPenalty = (-10 - neckTiltDeg) * 1.8 + 4;
  } else {
    tiltPenalty = Math.abs(neckTiltDeg - comfortableTilt) * 0.55;
  }

  // 3. Horizontal off-axis skew penalty (max 24 pts)
  const skewPenalty =
    skewDeg <= 8 ? skewDeg * 0.45 : 3.6 + Math.pow(skewDeg - 8, 1.25) * 1.1;

  const rawScore = 100 - hfovPenalty - tiltPenalty - skewPenalty;
  const score = Math.round(Math.max(18, Math.min(99, rawScore)));

  let tier: SeatOptics['tier'];
  let verdict: string;
  let advice: string;

  if (score >= 88) {
    tier = 'sweet';
    verdict = 'Sweet Spot Terbaik';
    advice = 'Posisi emas! Bidang pandang ideal, leher rileks, dan efek surround paling seimbang.';
  } else if (score >= 75) {
    tier = 'great';
    verdict = hfovDeg > studio.idealHfovMax - 2 ? 'Imersif Maksimal' : 'Sangat Nyaman';
    advice =
      hfovDeg > studio.idealHfovMax - 2
        ? 'Layar terasa sangat besar dan menyelimuti pandangan—cocok buat fans IMAX & aksi.'
        : 'Sudut pandang rapi dan santai untuk durasi film 2,5–3 jam tanpa cepat lelah.';
  } else if (score >= 58) {
    tier = 'good';
    verdict = skewDeg > 18 ? 'Agak Miring' : hfovDeg < studio.idealHfovMin ? 'Agak Jauh' : 'Cukup Nyaman';
    advice =
      skewDeg > 18
        ? 'Posisi cukup di pinggir; perspektif layar sedikit miring namun masih layak ditonton.'
        : hfovDeg < studio.idealHfovMin
          ? 'Posisi cukup belakang; nyaman untuk mata, tapi sensasi layar raksasanya berkurang.'
          : 'Masih oke jika kursi tengah sudah habis, sedikit adaptasi sudut pandang.';
  } else {
    tier = 'caution';
    verdict = neckTiltDeg > 18 ? 'Terlalu Dekat (Dongak)' : 'Sudut Ekstrem';
    advice =
      neckTiltDeg > 18
        ? 'Kepala harus mendongak cukup tinggi; kurang ideal untuk film berdurasi panjang.'
        : 'Sudut terlalu miring atau terlalu dekat—pertimbangkan geser lebih ke tengah/belakang.';
  }

  const lcd55Count = Math.round((studio.screenWidthM * studio.screenHeightM) / LCD_55_AREA_M2);

  // Viewport projection ratios (camera human viewport HFOV ≈ 88°)
  const viewportRefFov = 88;
  const screenWidthRatio = Math.min(1.18, Math.max(0.28, hfovDeg / viewportRefFov));
  const verticalShiftRatio = Math.max(-0.28, Math.min(0.28, -neckTiltDeg / 65));
  const horizontalShiftRatio = Math.max(-0.26, Math.min(0.26, signedYawDeg / 75));

  return {
    row: safeRow,
    col: safeCol,
    label: `${studio.rows[safeRow]}${safeCol + 1}`,
    distanceM,
    lateralOffsetM: x,
    eyeHeightM: eyeY,
    screenCenterY,
    hfovDeg,
    vfovDeg,
    neckTiltDeg,
    skewDeg,
    signedYawDeg,
    score,
    tier,
    verdict,
    advice,
    lcd55Count,
    screenWidthRatio,
    verticalShiftRatio,
    horizontalShiftRatio,
  };
}

export interface StudioPresets {
  sweetSpot: { row: number; col: number; label: string; score: number };
  immersive: { row: number; col: number; label: string; score: number };
  relaxedBack: { row: number; col: number; label: string; score: number };
  frontTest: { row: number; col: number; label: string; score: number };
}

export function computeStudioPresets(studio: StudioSpec): StudioPresets {
  const centerCol = Math.floor((studio.cols - 1) / 2);
  let bestSweet = computeSeatOptics(studio, studio.defaultSeat.row, studio.defaultSeat.col);
  let bestImmersive = bestSweet;

  for (let r = 0; r < studio.rows.length; r++) {
    const o = computeSeatOptics(studio, r, centerCol);
    if (o.score > bestSweet.score) {
      bestSweet = o;
    }
    if (o.hfovDeg >= studio.idealHfovMax - 4 && o.hfovDeg <= studio.idealHfovMax + 10 && o.neckTiltDeg < 18) {
      if (o.hfovDeg > bestImmersive.hfovDeg || bestImmersive === bestSweet) {
        bestImmersive = o;
      }
    }
  }

  const backRow = Math.max(0, studio.rows.length - 2);
  const backOptics = computeSeatOptics(studio, backRow, centerCol);
  const frontRow = Math.min(1, studio.rows.length - 1);
  const frontOptics = computeSeatOptics(studio, frontRow, centerCol);

  return {
    sweetSpot: { row: bestSweet.row, col: bestSweet.col, label: bestSweet.label, score: bestSweet.score },
    immersive: {
      row: bestImmersive.row,
      col: bestImmersive.col,
      label: bestImmersive.label,
      score: bestImmersive.score,
    },
    relaxedBack: { row: backOptics.row, col: backOptics.col, label: backOptics.label, score: backOptics.score },
    frontTest: { row: frontOptics.row, col: frontOptics.col, label: frontOptics.label, score: frontOptics.score },
  };
}
