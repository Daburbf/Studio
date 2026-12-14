import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Armchair,
  Check,
  ChevronDown,
  ExternalLink,
  Flame,
  GitCompare,
  Lightbulb,
  Move,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CINEMA_CHAINS,
  CinemaChainId,
  STUDIOS,
  getSeatLabel,
  getStudioById,
  parseSeatLabel,
} from './data/cinemas';
import { FILMS, getFilmById } from './data/films';
import { computeSeatOptics, computeStudioPresets } from './utils/optics';
import { cinemaAudio } from './utils/cinemaAudio';
import { CinemaHall3D, LightingMode } from './components/CinemaHall3D';
import { SeatMap } from './components/SeatMap';
import { CompareTray } from './components/CompareTray';

function getInitialState() {
  const params = new URLSearchParams(window.location.search);
  const studio = getStudioById(params.get('studio'));
  const film = getFilmById(params.get('film'));
  const parsedSeat = parseSeatLabel(studio, params.get('seat'));
  return {
    studioId: studio.id,
    filmId: film.id,
    seat: parsedSeat ?? studio.defaultSeat,
  };
}

type ActivePanel = 'none' | 'studios' | 'seats';

export function App() {
  const initial = useMemo(() => getInitialState(), []);

  const [studioId, setStudioId] = useState<string>(initial.studioId);
  const [filmId, setFilmId] = useState<'doomsday' | 'dune'>(initial.filmId);
  const [selectedSeat, setSelectedSeat] = useState<{ row: number; col: number }>(initial.seat);
  const [comparedSeats, setComparedSeats] = useState<Array<{ row: number; col: number }>>([]);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(true);
  const [lighting, setLighting] = useState<LightingMode>('dark');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(85);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [activePanel, setActivePanel] = useState<ActivePanel>('none');
  const [chainFilter, setChainFilter] = useState<CinemaChainId>(() => getStudioById(initial.studioId).chainId);
  const [resetSignal, setResetSignal] = useState<number>(0);
  const [hasDragged, setHasDragged] = useState<boolean>(false);
  const [isLookOffset, setIsLookOffset] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);

  const studio = useMemo(() => getStudioById(studioId), [studioId]);
  const film = useMemo(() => getFilmById(filmId), [filmId]);
  const presets = useMemo(() => computeStudioPresets(studio), [studio]);
  const optics = useMemo(
    () => computeSeatOptics(studio, selectedSeat.row, selectedSeat.col),
    [studio, selectedSeat]
  );

  // Update spatial room panning when seat changes
  useEffect(() => {
    const halfWidth = (studio.cols * studio.seatWidthM) / 2;
    cinemaAudio.setSpatialPan(optics.lateralOffsetM, halfWidth);
  }, [studio, optics.lateralOffsetM]);

  // Sync URL cleanly
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set('studio', studio.id);
    url.searchParams.set('seat', getSeatLabel(studio, selectedSeat.row, selectedSeat.col));
    url.searchParams.set('film', film.id);
    window.history.replaceState({}, '', url.toString());
  }, [studio, selectedSeat, film]);

  // Keyboard arrow seat navigation + Escape closes sheet
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActivePanel('none');
        return;
      }
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedSeat((prev) => ({ row: Math.max(0, prev.row - 1), col: prev.col }));
        cinemaAudio.playSeatSwitchCue();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedSeat((prev) => ({
          row: Math.min(studio.rows.length - 1, prev.row + 1),
          col: prev.col,
        }));
        cinemaAudio.playSeatSwitchCue();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSelectedSeat((prev) => ({ row: prev.row, col: Math.max(0, prev.col - 1) }));
        cinemaAudio.playSeatSwitchCue();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setSelectedSeat((prev) => ({
          row: prev.row,
          col: Math.min(studio.cols - 1, prev.col + 1),
        }));
        cinemaAudio.playSeatSwitchCue();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [studio]);

  const handleLookAngleChange = useCallback((yawDeg: number, pitchDeg: number) => {
    setHasDragged(true);
    setIsLookOffset(Math.abs(yawDeg) > 3 || Math.abs(pitchDeg) > 3);
  }, []);

  const handleToggleSound = () => {
    if (!soundEnabled) {
      setSoundEnabled(true);
      setIsPlaying(true);
      cinemaAudio.startAmbience(volume / 100);
    } else {
      setSoundEnabled(false);
      cinemaAudio.stopAmbience();
    }
  };

  const handleVolumeChange = (nextVol: number) => {
    setVolume(nextVol);
    if (soundEnabled) {
      cinemaAudio.startAmbience(nextVol / 100);
    }
  };

  const handleSelectStudio = (id: string) => {
    const next = getStudioById(id);
    setStudioId(next.id);
    setChainFilter(next.chainId);
    setSelectedSeat(next.defaultSeat);
    setComparedSeats([]);
    setIsLookOffset(false);
    setActivePanel('none');
    cinemaAudio.playSeatSwitchCue();
  };

  const handleSelectSeat = (row: number, col: number) => {
    setSelectedSeat({ row, col });
    cinemaAudio.playSeatSwitchCue();
  };

  const cycleLighting = () => {
    const order: LightingMode[] = ['dark', 'dim', 'bright'];
    setLighting(order[(order.indexOf(lighting) + 1) % order.length]);
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore
    }
  };

  const isCurrentCompared = comparedSeats.some(
    (s) => s.row === selectedSeat.row && s.col === selectedSeat.col
  );

  const handleToggleCompare = () => {
    if (isCurrentCompared) {
      setComparedSeats((prev) =>
        prev.filter((s) => !(s.row === selectedSeat.row && s.col === selectedSeat.col))
      );
    } else {
      setComparedSeats((prev) => {
        const next = [...prev, selectedSeat];
        return next.length > 3 ? next.slice(next.length - 3) : next;
      });
    }
  };

  const studiosInSelectedChain = useMemo(
    () => STUDIOS.filter((s) => s.chainId === chainFilter),
    [chainFilter]
  );

  const lightingText = lighting === 'dark' ? 'Gelap' : lighting === 'dim' ? 'Redup' : 'Terang';
  const scoreAccent =
    optics.tier === 'sweet'
      ? 'text-[#2ed590]'
      : optics.tier === 'great'
        ? 'text-[#e5a93c]'
        : optics.tier === 'good'
          ? 'text-white/80'
          : 'text-[#f87171]';

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#050608] text-[#f2f4f8]">
      {/* 1. FULL-BLEED 100% REAL 3D AUDITORIUM + LIVE YOUTUBE SCREEN */}
      <CinemaHall3D
        studio={studio}
        film={film}
        optics={optics}
        lighting={lighting}
        soundEnabled={soundEnabled}
        volume={volume}
        isPlaying={isPlaying}
        resetSignal={resetSignal}
        onLookAngleChange={handleLookAngleChange}
      />

      {/* 2. TOP MINIMAL CINEMA BAR (z-20, pointer-events-none so dragging works everywhere around it) */}
      <header className="pointer-events-none fixed top-0 inset-x-0 z-20 px-4 sm:px-6 pt-4 flex items-center justify-between gap-3">
        {/* Studio selector trigger */}
        <button
          type="button"
          onClick={() => setActivePanel(activePanel === 'studios' ? 'none' : 'studios')}
          className="pointer-events-auto group flex items-center gap-2.5 pl-3.5 pr-3 py-2 rounded-full bg-black/60 hover:bg-black/80 backdrop-blur-xl border border-white/15 transition-colors cursor-pointer"
        >
          <span className="font-display text-xs sm:text-sm font-semibold text-white tracking-tight">
            {studio.name}
          </span>
          <span className="hidden md:inline text-[11px] font-mono-num text-white/50">
            {studio.screenWidthM.toFixed(1)}×{studio.screenHeightM.toFixed(1)}m
          </span>
          <ChevronDown
            className={`w-4 h-4 text-white/60 transition-transform ${
              activePanel === 'studios' ? 'rotate-180 text-[#e5a93c]' : ''
            }`}
          />
        </button>

        {/* Clean two-film switcher (Doomsday & Dune only) */}
        <nav
          aria-label="Pilih film"
          className="pointer-events-auto flex items-center gap-4 sm:gap-6 px-4 py-2 rounded-full bg-black/55 backdrop-blur-xl border border-white/12"
        >
          {FILMS.map((f) => {
            const active = f.id === film.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilmId(f.id)}
                className={`relative py-0.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                  active ? 'text-white' : 'text-white/45 hover:text-white/80'
                }`}
              >
                <span className="hidden sm:inline">{f.title}</span>
                <span className="sm:hidden">{f.shortTitle}</span>
                {active && (
                  <span
                    className="absolute -bottom-1 left-0 right-0 h-[2px] rounded-full"
                    style={{ backgroundColor: f.accentHex }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Subtle right actions: YouTube link & Share */}
        <div className="pointer-events-auto flex items-center gap-2">
          <a
            href={film.youtubeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-full bg-black/55 hover:bg-black/80 backdrop-blur-xl border border-white/12 text-xs text-white/80 hover:text-white transition-colors"
            title="Tonton trailer resmi di YouTube"
          >
            <span>YouTube</span>
            <ExternalLink className="w-3.5 h-3.5 text-white/55" />
          </a>
          <button
            type="button"
            onClick={handleCopyShareLink}
            className="flex items-center justify-center w-9 h-9 rounded-full bg-black/55 hover:bg-black/80 backdrop-blur-xl border border-white/12 text-white/80 hover:text-white transition-colors cursor-pointer"
            title="Salin link kursi ini"
          >
            {copiedLink ? (
              <Check className="w-4 h-4 text-[#2ed590]" />
            ) : (
              <Share2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      {/* 3. SUBTLE FIRST-TIME INTERACTION HINT (fades out once user drags) */}
      {!hasDragged && activePanel === 'none' && (
        <div className="pointer-events-none fixed top-20 left-1/2 -translate-x-1/2 z-10 px-3.5 py-1.5 rounded-full bg-black/50 backdrop-blur-md border border-white/10 text-[11px] text-white/75 flex items-center gap-2">
          <Move className="w-3.5 h-3.5 text-[#e5a93c]" />
          <span>Geser layar untuk menengok kanan, kiri, atas & bawah</span>
        </div>
      )}

      {/* 4. BOTTOM MINIMAL CINEMA DOCK (z-20) */}
      <footer className="pointer-events-none fixed bottom-0 inset-x-0 z-20 px-4 sm:px-6 pb-5 flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Quiet single-line optical readout (desktop left) */}
        <div className="hidden lg:flex items-center gap-2.5 text-xs font-mono-num text-white/60 bg-black/45 backdrop-blur-md px-3.5 py-2 rounded-full border border-white/10">
          <span>HFOV {optics.hfovDeg.toFixed(0)}°</span>
          <span className="text-white/25">/</span>
          <span>{optics.distanceM.toFixed(1)} m</span>
          <span className="text-white/25">/</span>
          <span>
            Leher {optics.neckTiltDeg > 0 ? '+' : ''}
            {optics.neckTiltDeg.toFixed(0)}°
          </span>
        </div>

        {/* Center primary controls */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 p-1.5 rounded-full bg-black/70 backdrop-blur-xl border border-white/15 shadow-2xl">
          {/* Open Seat Map button */}
          <button
            type="button"
            onClick={() => setActivePanel(activePanel === 'seats' ? 'none' : 'seats')}
            className={`flex items-center gap-2 pl-3.5 pr-4 py-2 rounded-full text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              activePanel === 'seats'
                ? 'bg-[#e5a93c] text-[#08090c]'
                : 'bg-white/10 hover:bg-white/18 text-white'
            }`}
          >
            <Armchair className="w-4 h-4" />
            <span>Kursi {optics.label}</span>
            <span
              className={`font-mono-num text-xs ${
                activePanel === 'seats' ? 'text-[#08090c]/80' : scoreAccent
              }`}
            >
              {optics.score}
            </span>
          </button>

          {/* Cinema Sound Toggle (YouTube unmute + Spatial Hall Ambience) */}
          <button
            type="button"
            onClick={handleToggleSound}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-full text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
              soundEnabled
                ? 'bg-[#2ed590]/20 text-[#2ed590] border border-[#2ed590]/40'
                : 'bg-[#e5a93c]/20 hover:bg-[#e5a93c]/30 text-[#e5a93c] border border-[#e5a93c]/35'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span>{soundEnabled ? 'Suara Bioskop' : 'Aktifkan Suara'}</span>
          </button>

          {/* Volume slider when sound is active */}
          {soundEnabled && (
            <div className="hidden sm:flex items-center gap-2 px-2">
              <input
                type="range"
                min={15}
                max={100}
                value={volume}
                onChange={(e) => handleVolumeChange(Number(e.target.value))}
                aria-label="Volume suara bioskop"
                className="w-16 accent-[#2ed590] cursor-pointer"
              />
            </div>
          )}

          {/* Play / Pause trailer */}
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="flex items-center justify-center w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-white transition-colors cursor-pointer"
            title={isPlaying ? 'Jeda trailer' : 'Putar trailer'}
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
          </button>

          {/* House Lights cycle */}
          <button
            type="button"
            onClick={cycleLighting}
            className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-xs font-medium text-white/90 transition-colors cursor-pointer"
            title="Atur lampu ruangan bioskop"
          >
            <Lightbulb
              className={`w-4 h-4 ${lighting === 'dark' ? 'text-white/55' : 'text-[#e5a93c]'}`}
            />
            <span className="hidden sm:inline">{lightingText}</span>
          </button>

          {/* Reset head gaze when user has looked around */}
          {isLookOffset && (
            <button
              type="button"
              onClick={() => {
                setResetSignal((n) => n + 1);
                setIsLookOffset(false);
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/[0.1] hover:bg-white/[0.2] text-xs font-medium text-white transition-colors cursor-pointer"
              title="Luruskan pandangan ke layar"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#e5a93c]" />
              <span className="hidden sm:inline">Luruskan</span>
            </button>
          )}
        </div>

        {/* Verdict pill (desktop right) */}
        <div className="hidden lg:flex items-center gap-2 text-xs text-white/80 bg-black/45 backdrop-blur-md px-3.5 py-2 rounded-full border border-white/10">
          <span className={`font-semibold ${scoreAccent}`}>{optics.verdict}</span>
        </div>
      </footer>

      {/* 5. STUDIO SELECTOR DRAWER (All 12 Indonesian Studios) */}
      {activePanel === 'studios' && (
        <div className="fixed inset-0 z-30 flex items-start justify-start p-4 sm:p-6 pt-18 bg-black/45 backdrop-blur-sm">
          <div
            className="w-full max-w-md rounded-2xl bg-[#0c0e14]/95 border border-white/12 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
              <div>
                <h2 className="font-display text-base font-semibold text-white">
                  Pilih Bioskop Indonesia
                </h2>
                <p className="text-xs text-white/50 mt-0.5">
                  12 format studio dari XXI, CGV, Cinépolis & FLIX
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivePanel('none')}
                className="p-2 rounded-full hover:bg-white/10 text-white/70 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Chain tabs */}
            <div className="grid grid-cols-4 gap-1 px-4 pt-3 pb-2">
              {CINEMA_CHAINS.map((chain) => {
                const active = chain.id === chainFilter;
                return (
                  <button
                    key={chain.id}
                    type="button"
                    onClick={() => setChainFilter(chain.id)}
                    className={`py-2 px-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-white/14 text-white'
                        : 'text-white/50 hover:text-white hover:bg-white/[0.05]'
                    }`}
                  >
                    {chain.shortName}
                  </button>
                );
              })}
            </div>

            {/* Studios list */}
            <div className="p-4 pt-2 space-y-2 max-h-[62vh] overflow-y-auto">
              {studiosInSelectedChain.map((s) => {
                const active = s.id === studio.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSelectStudio(s.id)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#e5a93c]/12 border-[#e5a93c]/45'
                        : 'bg-white/[0.03] border-white/[0.07] hover:bg-white/[0.07]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-semibold text-white">
                        {s.name}
                      </span>
                      <span className="text-[11px] font-mono-num text-[#e5a93c]">
                        {s.screenWidthM.toFixed(1)}×{s.screenHeightM.toFixed(1)}m
                      </span>
                    </div>
                    <div className="text-xs text-white/55 mt-1">{s.locationExample}</div>
                    <div className="text-[11px] text-white/40 mt-1.5">
                      {s.projection} · {s.audio}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
          {/* Click outside backdrop closes drawer */}
          <div className="flex-1 h-full" onClick={() => setActivePanel('none')} />
        </div>
      )}

      {/* 6. SEAT PICKER & COMPARE SHEET (Spacious, effortless to tap) */}
      {activePanel === 'seats' && (
        <div
          className="fixed inset-0 z-30 flex items-end justify-center p-3 sm:p-6 bg-black/45 backdrop-blur-sm"
          onClick={() => setActivePanel('none')}
        >
          <div
            className="w-full max-w-3xl max-h-[82vh] overflow-y-auto rounded-2xl bg-[#0c0e14]/96 border border-white/12 shadow-2xl p-5"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Sheet Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-white/[0.08]">
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="font-display text-base font-semibold text-white">
                    Kursi {optics.label} · {optics.verdict}
                  </h2>
                  <span className={`font-mono-num text-sm font-semibold ${scoreAccent}`}>
                    {optics.score}/100
                  </span>
                </div>
                <p className="text-xs text-white/55 mt-0.5">{optics.advice}</p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowHeatmap((v) => !v)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                    showHeatmap
                      ? 'bg-[#2ed590]/15 text-[#2ed590] border-[#2ed590]/40'
                      : 'bg-white/[0.06] text-white/75 border-white/10'
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" />
                  <span>Peta Sweet Spot</span>
                </button>
                <button
                  type="button"
                  onClick={handleToggleCompare}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                    isCurrentCompared
                      ? 'bg-[#e5a93c]/20 text-[#e5a93c] border-[#e5a93c]/45'
                      : 'bg-white/[0.06] text-white/80 border-white/10 hover:bg-white/12'
                  }`}
                >
                  <GitCompare className="w-3.5 h-3.5" />
                  <span>{isCurrentCompared ? 'Tersimpan' : 'Bandingkan'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActivePanel('none')}
                  className="p-2 rounded-full hover:bg-white/10 text-white/70 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Interactive Seat Map */}
            <SeatMap
              studio={studio}
              selectedSeat={selectedSeat}
              onSelectSeat={handleSelectSeat}
              showHeatmap={showHeatmap}
              comparedSeats={comparedSeats}
            />

            {/* Quick Presets Row */}
            <div className="mt-4 pt-3.5 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectSeat(presets.sweetSpot.row, presets.sweetSpot.col)}
                  className="px-3 py-1.5 rounded-full bg-[#2ed590]/12 hover:bg-[#2ed590]/22 text-xs text-[#2ed590] font-medium cursor-pointer"
                >
                  Sweet Spot ({presets.sweetSpot.label})
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectSeat(presets.immersive.row, presets.immersive.col)}
                  className="px-3 py-1.5 rounded-full bg-[#e5a93c]/12 hover:bg-[#e5a93c]/22 text-xs text-[#e5a93c] font-medium cursor-pointer"
                >
                  Paling Imersif ({presets.immersive.label})
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectSeat(presets.relaxedBack.row, presets.relaxedBack.col)}
                  className="px-3 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-xs text-white/80 cursor-pointer"
                >
                  Santai Belakang ({presets.relaxedBack.label})
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectSeat(presets.frontTest.row, presets.frontTest.col)}
                  className="px-3 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-xs text-white/65 cursor-pointer"
                >
                  Baris Depan ({presets.frontTest.label})
                </button>
              </div>

              <div className="text-[11px] font-mono-num text-white/50">
                HFOV {optics.hfovDeg.toFixed(1)}° · Jarak {optics.distanceM.toFixed(1)}m · Leher{' '}
                {optics.neckTiltDeg > 0 ? '+' : ''}
                {optics.neckTiltDeg.toFixed(1)}°
              </div>
            </div>

            {/* Compare Tray */}
            <CompareTray
              studio={studio}
              film={film}
              comparedSeats={comparedSeats}
              activeSeat={selectedSeat}
              onSelectSeat={(row, col) => {
                handleSelectSeat(row, col);
                setActivePanel('none');
              }}
              onRemoveSeat={(row, col) =>
                setComparedSeats((prev) =>
                  prev.filter((s) => !(s.row === row && s.col === col))
                )
              }
              onClearAll={() => setComparedSeats([])}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
