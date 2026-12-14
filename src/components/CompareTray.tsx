import React from 'react';
import { X, ArrowRight } from 'lucide-react';
import { StudioSpec } from '../data/cinemas';
import { Film } from '../data/films';
import { computeSeatOptics } from '../utils/optics';

interface CompareTrayProps {
  studio: StudioSpec;
  film: Film;
  comparedSeats: Array<{ row: number; col: number }>;
  activeSeat: { row: number; col: number };
  onSelectSeat: (row: number, col: number) => void;
  onRemoveSeat: (row: number, col: number) => void;
  onClearAll: () => void;
}

export const CompareTray: React.FC<CompareTrayProps> = ({
  studio,
  film,
  comparedSeats,
  activeSeat,
  onSelectSeat,
  onRemoveSeat,
  onClearAll,
}) => {
  if (comparedSeats.length === 0) return null;

  const items = comparedSeats.map((s) => computeSeatOptics(studio, s.row, s.col));
  const bestScore = Math.max(...items.map((i) => i.score));
  const screenAspect = studio.screenWidthM / studio.screenHeightM;

  return (
    <div className="mt-4 pt-3.5 border-t border-white/[0.08]">
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-xs font-semibold text-white">
            Perbandingan Kursi ({items.length}/3)
          </h3>
        </div>
        <button
          type="button"
          onClick={onClearAll}
          className="text-[11px] text-[#8e96a8] hover:text-white transition-colors cursor-pointer"
        >
          Hapus semua
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2">
        {items.map((opt) => {
          const isCurrent = activeSeat.row === opt.row && activeSeat.col === opt.col;
          const isWinner = items.length > 1 && opt.score === bestScore;
          const miniWidthPct = Math.min(88, Math.max(30, opt.screenWidthRatio * 82));

          return (
            <div
              key={opt.label}
              className={`group relative rounded-xl p-2.5 border transition-colors ${
                isCurrent
                  ? 'bg-[#191d26] border-[#e5a93c]/50'
                  : 'bg-[#13161e] border-white/[0.07] hover:border-white/15'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {/* Mini 3D Real-View Preview */}
                <button
                  type="button"
                  onClick={() => onSelectSeat(opt.row, opt.col)}
                  className="relative w-24 h-14 shrink-0 rounded-lg bg-[#050608] border border-white/10 overflow-hidden flex items-center justify-center cursor-pointer"
                  style={{ perspective: '220px' }}
                  title={`Lihat real view kursi ${opt.label}`}
                >
                  <div
                    className="rounded-[2px] overflow-hidden border border-white/15 shadow-md"
                    style={{
                      width: `${miniWidthPct}%`,
                      aspectRatio: `${screenAspect}`,
                      transform: `translate3d(${opt.horizontalShiftRatio * 26}%, ${opt.verticalShiftRatio * 26}%, 0) rotateY(${opt.signedYawDeg * 0.65}deg) rotateX(${opt.neckTiltDeg * 0.45}deg)`,
                    }}
                  >
                    <img
                      src={`https://i.ytimg.com/vi/${film.youtubeId}/mqdefault.jpg`}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  </div>
                </button>

                {/* Metrics */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-display font-bold text-sm text-white">{opt.label}</span>
                      <span
                        className={`font-mono-num text-xs font-semibold ${
                          opt.tier === 'sweet'
                            ? 'text-[#2ed590]'
                            : opt.tier === 'great'
                              ? 'text-[#e5a93c]'
                              : 'text-[#8e96a8]'
                        }`}
                      >
                        {opt.score}
                      </span>
                      {isWinner && (
                        <span className="px-1.5 py-0.5 rounded bg-[#2ed590]/15 text-[#2ed590] text-[9px] font-semibold">
                          Terbaik
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveSeat(opt.row, opt.col)}
                      className="p-1 rounded text-[#71798b] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                      aria-label={`Hapus kursi ${opt.label}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="mt-1 flex items-center gap-2 text-[10px] font-mono-num text-[#98a1b3]">
                    <span>HFOV {opt.hfovDeg.toFixed(0)}°</span>
                    <span>•</span>
                    <span>Dongak {opt.neckTiltDeg > 0 ? '+' : ''}{opt.neckTiltDeg.toFixed(0)}°</span>
                    <span>•</span>
                    <span>{opt.distanceM.toFixed(1)}m</span>
                  </div>

                  {!isCurrent && (
                    <button
                      type="button"
                      onClick={() => onSelectSeat(opt.row, opt.col)}
                      className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-[#e5a93c] hover:underline cursor-pointer"
                    >
                      <span>Buka sudut pandang</span>
                      <ArrowRight className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
