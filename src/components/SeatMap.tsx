import React, { useMemo } from 'react';
import { StudioSpec, getSeatLabel } from '../data/cinemas';
import { computeSeatOptics, SeatOptics } from '../utils/optics';

interface SeatMapProps {
  studio: StudioSpec;
  selectedSeat: { row: number; col: number };
  onSelectSeat: (row: number, col: number) => void;
  showHeatmap: boolean;
  comparedSeats: Array<{ row: number; col: number }>;
}

export const SeatMap: React.FC<SeatMapProps> = ({
  studio,
  selectedSeat,
  onSelectSeat,
  showHeatmap,
  comparedSeats,
}) => {
  const seatMatrix = useMemo<SeatOptics[][]>(() => {
    return studio.rows.map((_, r) =>
      Array.from({ length: studio.cols }, (__, c) => computeSeatOptics(studio, r, c))
    );
  }, [studio]);

  const comparedSet = useMemo(() => {
    return new Set(comparedSeats.map((s) => `${s.row}-${s.col}`));
  }, [comparedSeats]);

  const isWideSeat = studio.seatStyle === 'recliner' || studio.seatStyle === 'sofa';

  return (
    <div className="flex flex-col">
      {/* Screen arc */}
      <div className="flex flex-col items-center mb-4">
        <div
          className={`w-[78%] h-1.5 border-t-2 border-[#e5a93c]/80 ${
            studio.screenCurved ? 'rounded-t-[100%]' : ''
          }`}
          style={{ boxShadow: '0 -4px 18px rgba(229, 169, 60, 0.3)' }}
        />
        <span className="mt-1 text-[10px] font-mono-num tracking-[0.2em] text-white/45">
          LAYAR {studio.screenWidthM.toFixed(1)}M × {studio.screenHeightM.toFixed(1)}M
        </span>
      </div>

      {/* Scrollable seat grid with generous tap targets */}
      <div className="overflow-x-auto pb-2">
        <div className="inline-flex flex-col gap-1.5 min-w-full items-center">
          {studio.rows.map((rowLetter, rIdx) => (
            <div key={rowLetter} className="flex items-center gap-1.5">
              <span className="w-5 text-[11px] font-mono-num text-white/40 text-right pr-1 select-none">
                {rowLetter}
              </span>

              <div className="flex items-center gap-1">
                {Array.from({ length: studio.cols }).map((_, cIdx) => {
                  const isSelected = selectedSeat.row === rIdx && selectedSeat.col === cIdx;
                  const isCompared = comparedSet.has(`${rIdx}-${cIdx}`);
                  const opt = seatMatrix[rIdx][cIdx];
                  const hasAisleAfter = studio.aislesAfterCols.includes(cIdx + 1);

                  let seatStyle = 'bg-white/[0.08] hover:bg-white/[0.2] border-white/[0.08]';
                  if (showHeatmap) {
                    if (opt.tier === 'sweet') {
                      seatStyle = 'bg-[#2ed590]/35 hover:bg-[#2ed590]/60 border-[#2ed590]/50';
                    } else if (opt.tier === 'great') {
                      seatStyle = 'bg-[#e5a93c]/28 hover:bg-[#e5a93c]/50 border-[#e5a93c]/40';
                    } else if (opt.tier === 'good') {
                      seatStyle = 'bg-white/[0.11] hover:bg-white/[0.22] border-white/[0.12]';
                    } else {
                      seatStyle = 'bg-[#ef4444]/18 hover:bg-[#ef4444]/35 border-[#ef4444]/25';
                    }
                  }

                  if (isSelected) {
                    seatStyle =
                      'bg-[#e5a93c] text-[#08090c] border-[#ffd88a] shadow-[0_0_14px_rgba(229,169,60,0.75)] scale-110 z-10';
                  } else if (isCompared) {
                    seatStyle = `${seatStyle} ring-1 ring-[#2ed590] ring-offset-1 ring-offset-[#0b0d12]`;
                  }

                  const sizeClass =
                    studio.seatStyle === 'sofa'
                      ? 'w-11 h-7 rounded-md'
                      : studio.seatStyle === 'recliner'
                        ? 'w-7 h-6 rounded-[5px]'
                        : studio.cols >= 22
                          ? 'w-5 h-5 sm:w-5 sm:h-5 rounded-[4px]'
                          : 'w-6 h-5 sm:w-6 sm:h-6 rounded-[4px]';

                  return (
                    <React.Fragment key={`${rowLetter}-${cIdx}`}>
                      <button
                        type="button"
                        onClick={() => onSelectSeat(rIdx, cIdx)}
                        title={`Kursi ${getSeatLabel(studio, rIdx, cIdx)} · Skor ${opt.score}/100 (${opt.verdict})`}
                        aria-label={`Pilih kursi ${getSeatLabel(studio, rIdx, cIdx)}`}
                        aria-pressed={isSelected}
                        className={`relative border transition-transform duration-100 cursor-pointer flex items-center justify-center ${sizeClass} ${seatStyle}`}
                      >
                        <span
                          className={`font-mono-num leading-none ${
                            isWideSeat ? 'text-[10px] font-semibold' : 'text-[8px]'
                          } ${isSelected ? 'text-[#08090c] font-bold' : 'text-white/55'}`}
                        >
                          {cIdx + 1}
                        </span>
                      </button>
                      {hasAisleAfter && <div className="w-3 shrink-0" aria-hidden="true" />}
                    </React.Fragment>
                  );
                })}
              </div>

              <span className="w-5 text-[11px] font-mono-num text-white/40 text-left pl-1 select-none">
                {rowLetter}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
