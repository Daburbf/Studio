import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { CSS3DRenderer, CSS3DObject } from 'three/examples/jsm/renderers/CSS3DRenderer.js';
import { StudioSpec } from '../data/cinemas';
import { Film } from '../data/films';
import { SeatOptics } from '../utils/optics';

export type LightingMode = 'dark' | 'dim' | 'bright';

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  mute: () => void;
  unMute: () => void;
  setVolume: (vol: number) => void;
  loadVideoById: (videoId: string) => void;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        config: {
          videoId: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (e: { target: YTPlayerInstance }) => void;
            onStateChange?: (e: { data: number; target: YTPlayerInstance }) => void;
          };
        }
      ) => YTPlayerInstance;
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<void> | null = null;
function loadYouTubeIframeAPI(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (prev) prev();
      resolve();
    };
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    tag.async = true;
    document.head.appendChild(tag);
  });

  return ytApiPromise;
}

interface CinemaHall3DProps {
  studio: StudioSpec;
  film: Film;
  optics: SeatOptics;
  lighting: LightingMode;
  soundEnabled: boolean;
  volume: number;
  isPlaying: boolean;
  resetSignal: number;
  onLookAngleChange?: (yawDeg: number, pitchDeg: number) => void;
}

const CSS_PX_PER_METER = 80; // Crisp 1600px+ YouTube resolution for 20m screen

export const CinemaHall3D: React.FC<CinemaHall3DProps> = ({
  studio,
  film,
  optics,
  lighting,
  soundEnabled,
  volume,
  isPlaying,
  resetSignal,
  onLookAngleChange,
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const dragLayerRef = useRef<HTMLDivElement>(null);

  // Persistent mutable state for 60fps animation loop without React re-renders
  const stateRef = useRef({
    targetPos: new THREE.Vector3(optics.lateralOffsetM, optics.eyeHeightM, studio.firstRowDistM + optics.row * studio.rowPitchM),
    currentPos: new THREE.Vector3(optics.lateralOffsetM, optics.eyeHeightM, studio.firstRowDistM + optics.row * studio.rowPitchM),
    baseYaw: 0,
    basePitch: 0,
    targetLookYaw: 0, // user drag offset in radians
    targetLookPitch: 0,
    currentLookYaw: 0,
    currentLookPitch: 0,
    targetFov: 68,
    currentFov: 68,
    lighting: lighting as LightingMode,
    filmAmbientColor: new THREE.Color(`rgb(${film.ambientRgb})`),
    soundEnabled,
    volume,
    isPlaying,
  });

  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const ytReadyRef = useRef(false);
  const currentFilmIdRef = useRef(film.youtubeId);

  // Sync seat target position & natural gaze toward screen center
  useEffect(() => {
    const z = studio.firstRowDistM + optics.row * studio.rowPitchM;
    const x = optics.lateralOffsetM;
    const y = optics.eyeHeightM;
    const screenCenterY = optics.screenCenterY;

    stateRef.current.targetPos.set(x, y, z);
    // Natural straight-ahead gaze toward screen center
    stateRef.current.baseYaw = Math.atan2(-x, z);
    stateRef.current.basePitch = Math.atan2(screenCenterY - y, Math.hypot(x, z));
  }, [studio, optics]);

  // Sync lighting & film color
  useEffect(() => {
    stateRef.current.lighting = lighting;
  }, [lighting]);

  useEffect(() => {
    stateRef.current.filmAmbientColor.set(`rgb(${film.ambientRgb})`);
  }, [film.ambientRgb]);

  // Reset user look offset when reset button pressed or studio changes
  useEffect(() => {
    stateRef.current.targetLookYaw = 0;
    stateRef.current.targetLookPitch = 0;
    stateRef.current.targetFov = 68;
  }, [resetSignal, studio.id]);

  // Sync YouTube Player film switching
  useEffect(() => {
    currentFilmIdRef.current = film.youtubeId;
    const player = ytPlayerRef.current;
    if (player && ytReadyRef.current) {
      player.loadVideoById(film.youtubeId);
      if (stateRef.current.soundEnabled) {
        player.unMute();
        player.setVolume(stateRef.current.volume);
      } else {
        player.mute();
      }
    }
  }, [film.youtubeId]);

  // Sync YouTube audio & play/pause state reliably
  useEffect(() => {
    stateRef.current.soundEnabled = soundEnabled;
    stateRef.current.volume = volume;
    stateRef.current.isPlaying = isPlaying;

    const player = ytPlayerRef.current;
    if (!player || !ytReadyRef.current) return;

    if (soundEnabled) {
      player.unMute();
      player.setVolume(volume);
      if (isPlaying) player.playVideo();
    } else {
      player.mute();
    }
  }, [soundEnabled, volume, isPlaying]);

  useEffect(() => {
    const player = ytPlayerRef.current;
    if (!player || !ytReadyRef.current) return;
    if (isPlaying) {
      player.playVideo();
    } else {
      player.pauseVideo();
    }
  }, [isPlaying]);

  // Build & run the synchronized WebGL + CSS3D cinema auditorium whenever studio changes
  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // 1. Camera (shared by WebGL and CSS3D for 1:1 perspective lock)
    const camera = new THREE.PerspectiveCamera(68, width / height, 0.2, 120);
    // Snap immediately on studio switch
    const initZ = studio.firstRowDistM + optics.row * studio.rowPitchM;
    stateRef.current.currentPos.set(optics.lateralOffsetM, optics.eyeHeightM, initZ);
    stateRef.current.targetPos.copy(stateRef.current.currentPos);
    camera.position.copy(stateRef.current.currentPos);

    // 2. CSS3D Renderer (underneath WebGL, renders the real YouTube screen)
    const cssScene = new THREE.Scene();
    const cssRenderer = new CSS3DRenderer();
    cssRenderer.setSize(width, height);
    cssRenderer.domElement.style.position = 'absolute';
    cssRenderer.domElement.style.inset = '0';
    cssRenderer.domElement.style.zIndex = '1';
    cssRenderer.domElement.style.pointerEvents = 'none';
    cssRenderer.domElement.style.overflow = 'hidden';

    // Screen DOM wrapper for YouTube IFrame API
    const screenDiv = document.createElement('div');
    const pxW = Math.round(studio.screenWidthM * CSS_PX_PER_METER);
    const pxH = Math.round(studio.screenHeightM * CSS_PX_PER_METER);
    screenDiv.style.width = `${pxW}px`;
    screenDiv.style.height = `${pxH}px`;
    screenDiv.style.backgroundColor = '#000';
    screenDiv.style.overflow = 'hidden';
    screenDiv.style.position = 'relative';

    // Instant high-res fallback poster behind YouTube player
    const posterImg = document.createElement('img');
    posterImg.src = `https://i.ytimg.com/vi/${currentFilmIdRef.current}/maxresdefault.jpg`;
    posterImg.style.position = 'absolute';
    posterImg.style.inset = '0';
    posterImg.style.width = '100%';
    posterImg.style.height = '100%';
    posterImg.style.objectFit = 'cover';
    screenDiv.appendChild(posterImg);

    const ytMount = document.createElement('div');
    ytMount.style.position = 'absolute';
    ytMount.style.inset = '0';
    ytMount.style.width = '100%';
    ytMount.style.height = '100%';
    screenDiv.appendChild(ytMount);

    const cssScreenObj = new CSS3DObject(screenDiv);
    const screenCenterY = studio.screenBottomElevationM + studio.screenHeightM / 2;
    cssScreenObj.position.set(0, screenCenterY, -0.02);
    cssScreenObj.scale.set(1 / CSS_PX_PER_METER, 1 / CSS_PX_PER_METER, 1 / CSS_PX_PER_METER);
    cssScene.add(cssScreenObj);

    // 3. WebGL Renderer (transparent alpha on top of CSS3D so 3D seats occlude screen naturally!)
    const glScene = new THREE.Scene();
    const glRenderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    glRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    glRenderer.setSize(width, height);
    glRenderer.setClearColor(0x000000, 0);
    glRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    glRenderer.toneMappingExposure = 1.05;
    glRenderer.domElement.style.position = 'absolute';
    glRenderer.domElement.style.inset = '0';
    glRenderer.domElement.style.zIndex = '2';
    glRenderer.domElement.style.pointerEvents = 'none';

    container.innerHTML = '';
    container.appendChild(cssRenderer.domElement);
    container.appendChild(glRenderer.domElement);

    // Initialize YouTube Player API inside ytMount
    let disposed = false;
    ytReadyRef.current = false;
    loadYouTubeIframeAPI().then(() => {
      if (disposed || !window.YT?.Player) return;
      const player = new window.YT.Player(ytMount, {
        videoId: currentFilmIdRef.current,
        playerVars: {
          autoplay: 1,
          mute: stateRef.current.soundEnabled ? 0 : 1,
          controls: 0,
          modestbranding: 1,
          rel: 0,
          playsinline: 1,
          loop: 1,
          playlist: currentFilmIdRef.current,
          iv_load_policy: 3,
          disablekb: 1,
          fs: 0,
        },
        events: {
          onReady: (ev) => {
            if (disposed) return;
            ytReadyRef.current = true;
            const iframe = ytMount.querySelector('iframe');
            if (iframe) {
              iframe.style.width = '100%';
              iframe.style.height = '100%';
              iframe.style.border = '0';
              iframe.style.pointerEvents = 'none';
            }
            if (stateRef.current.soundEnabled) {
              ev.target.unMute();
              ev.target.setVolume(stateRef.current.volume);
            } else {
              ev.target.mute();
            }
            if (stateRef.current.isPlaying) {
              ev.target.playVideo();
            }
          },
          onStateChange: (ev) => {
            // 0 === ENDED -> loop seamlessly
            if (ev.data === 0) {
              ev.target.playVideo();
            }
          },
        },
      });
      ytPlayerRef.current = player;
    });

    // ================= BUILD REAL 3D AUDITORIUM GEOMETRY =================
    const aisleWidthM = 0.9;
    const totalSeatsWidthM =
      (studio.cols - 1) * studio.seatWidthM + studio.aislesAfterCols.length * aisleWidthM;
    const hallWidth = Math.max(studio.screenWidthM + 3.6, totalSeatsWidthM + 4.4);
    const lastRowZ = studio.firstRowDistM + (studio.rows.length - 1) * studio.rowPitchM;
    const hallDepth = lastRowZ + 4.8;
    const hallHeight = Math.max(
      studio.screenBottomElevationM + studio.screenHeightM + 2.4,
      studio.rows.length * studio.rowRiseM + 4.2
    );

    // Alpha cutout plane for the movie screen (writes alpha=0 & depth so YouTube shines through behind foreground seats!)
    const screenCutoutMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      opacity: 0,
      blending: THREE.NoBlending,
      side: THREE.DoubleSide,
    });
    const screenCutout = new THREE.Mesh(
      new THREE.PlaneGeometry(studio.screenWidthM, studio.screenHeightM),
      screenCutoutMat
    );
    screenCutout.position.set(0, screenCenterY, 0);
    glScene.add(screenCutout);

    // Deep matte-black velvet masking surround around the screen
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x10131a,
      roughness: 0.92,
      metalness: 0.05,
    });
    const frontWallMat = new THREE.MeshStandardMaterial({
      color: 0x06070a,
      roughness: 0.96,
      metalness: 0.02,
    });

    // Front wall around the screen (4 border slabs so center stays open for YouTube!)
    const topMaskH = Math.max(0.5, hallHeight - (studio.screenBottomElevationM + studio.screenHeightM));
    const topMask = new THREE.Mesh(new THREE.BoxGeometry(hallWidth, topMaskH, 0.3), frontWallMat);
    topMask.position.set(0, studio.screenBottomElevationM + studio.screenHeightM + topMaskH / 2, -0.15);
    glScene.add(topMask);

    const botMask = new THREE.Mesh(
      new THREE.BoxGeometry(hallWidth, studio.screenBottomElevationM, 0.3),
      frontWallMat
    );
    botMask.position.set(0, studio.screenBottomElevationM / 2, -0.15);
    glScene.add(botMask);

    const sideMaskW = Math.max(0.6, (hallWidth - studio.screenWidthM) / 2);
    const leftMask = new THREE.Mesh(new THREE.BoxGeometry(sideMaskW, studio.screenHeightM, 0.3), frontWallMat);
    leftMask.position.set(-studio.screenWidthM / 2 - sideMaskW / 2, screenCenterY, -0.15);
    glScene.add(leftMask);

    const rightMask = new THREE.Mesh(new THREE.BoxGeometry(sideMaskW, studio.screenHeightM, 0.3), frontWallMat);
    rightMask.position.set(studio.screenWidthM / 2 + sideMaskW / 2, screenCenterY, -0.15);
    glScene.add(rightMask);

    // Raised stage deck below screen
    const stageDeck = new THREE.Mesh(
      new THREE.BoxGeometry(hallWidth, 0.38, 1.6),
      new THREE.MeshStandardMaterial({ color: 0x0d0f15, roughness: 0.88 })
    );
    stageDeck.position.set(0, 0.19, 0.8);
    glScene.add(stageDeck);

    // Side walls, back wall, ceiling, and front floor
    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(hallDepth, hallHeight), wallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-hallWidth / 2, hallHeight / 2, hallDepth / 2);
    glScene.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(hallDepth, hallHeight), wallMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(hallWidth / 2, hallHeight / 2, hallDepth / 2);
    glScene.add(rightWall);

    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(hallWidth, hallHeight), wallMat);
    backWall.rotation.y = Math.PI;
    backWall.position.set(0, hallHeight / 2, hallDepth);
    glScene.add(backWall);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(hallWidth, hallDepth),
      new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 0.95 })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, hallHeight, hallDepth / 2);
    glScene.add(ceiling);

    const frontFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(hallWidth, hallDepth),
      new THREE.MeshStandardMaterial({ color: 0x0d1016, roughness: 0.95 })
    );
    frontFloor.rotation.x = -Math.PI / 2;
    frontFloor.position.set(0, 0, hallDepth / 2);
    glScene.add(frontFloor);

    // Acoustic wall vertical ribs & warm sconce fixtures on left & right walls
    const ribGeo = new THREE.BoxGeometry(0.16, hallHeight * 0.85, 0.35);
    const ribMat = new THREE.MeshStandardMaterial({ color: 0x171b24, roughness: 0.85 });
    const sconceMat = new THREE.MeshBasicMaterial({ color: 0xf5b84b });
    const sconceGeo = new THREE.BoxGeometry(0.08, 0.95, 0.12);
    const ribCount = 6;
    for (let i = 1; i <= ribCount; i++) {
      const zPos = (hallDepth / (ribCount + 1)) * i;
      const sconceY = Math.min(hallHeight - 1.5, 2.8 + (i / ribCount) * (studio.rows.length * studio.rowRiseM * 0.75));
      for (const side of [-1, 1]) {
        const rib = new THREE.Mesh(ribGeo, ribMat);
        rib.position.set(side * (hallWidth / 2 - 0.08), hallHeight / 2, zPos);
        glScene.add(rib);

        const sconce = new THREE.Mesh(sconceGeo, sconceMat);
        sconce.position.set(side * (hallWidth / 2 - 0.18), sconceY, zPos);
        glScene.add(sconce);
      }
    }

    // Green glowing EXIT sign near front-right
    const exitSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.24, 0.08),
      new THREE.MeshBasicMaterial({ color: 0x22c55e })
    );
    exitSign.position.set(hallWidth / 2 - 0.35, 2.35, 1.5);
    exitSign.rotation.y = -Math.PI / 2;
    glScene.add(exitSign);

    // Subtle volumetric projector beam from back booth window
    const beamGeo = new THREE.ConeGeometry(studio.screenWidthM * 0.28, hallDepth * 0.88, 24, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.025,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(0, hallHeight - 1.2, hallDepth * 0.52);
    beam.rotation.x = Math.PI / 2 + 0.12;
    glScene.add(beam);

    // ================= STADIUM RISERS + AISLE STEP-LIGHTS + 3D SEATS =================
    const riserMat = new THREE.MeshStandardMaterial({ color: 0x141720, roughness: 0.92 });
    const stepLightMat = new THREE.MeshBasicMaterial({ color: 0xe5a93c });

    // Chain-authentic seat velvet color
    const seatFabricHex =
      studio.chainId === 'xxi'
        ? studio.seatStyle === 'recliner'
          ? 0x4b2e24 // Premiere warm leather
          : 0x5c1824 // Classic XXI deep burgundy velvet
        : studio.chainId === 'cgv'
          ? 0x6b1c22 // CGV crimson red
          : studio.chainId === 'cinepolis'
            ? 0x1b2d4f // Cinépolis deep royal blue
            : 0x2c243d; // FLIX boutique plum-charcoal

    const seatMat = new THREE.MeshStandardMaterial({
      color: seatFabricHex,
      roughness: 0.82,
      metalness: 0.06,
    });
    const armMat = new THREE.MeshStandardMaterial({
      color: 0x181b22,
      roughness: 0.65,
      metalness: 0.15,
    });

    const totalSeats = studio.rows.length * studio.cols;
    const seatW = studio.seatWidthM * 0.84;
    const backGeo = new THREE.BoxGeometry(seatW, 0.72, 0.16);
    const cushionGeo = new THREE.BoxGeometry(seatW, 0.18, 0.48);
    const armGeo = new THREE.BoxGeometry(0.08, 0.34, 0.44);

    const backInst = new THREE.InstancedMesh(backGeo, seatMat, totalSeats);
    const cushionInst = new THREE.InstancedMesh(cushionGeo, seatMat, totalSeats);
    const armInst = new THREE.InstancedMesh(armGeo, armMat, totalSeats * 2);

    const dummy = new THREE.Object3D();
    let seatIdx = 0;
    let armIdx = 0;

    // Calculate aisle X positions for glowing amber step-lights
    const aisleXs: number[] = [];
    for (const aisleCol of studio.aislesAfterCols) {
      const idxBefore = studio.aislesAfterCols.filter((a) => a < aisleCol).length;
      const ax =
        aisleCol * studio.seatWidthM + idxBefore * aisleWidthM + aisleWidthM * 0.25 - totalSeatsWidthM / 2;
      aisleXs.push(ax);
    }

    for (let r = 0; r < studio.rows.length; r++) {
      const rowZ = studio.firstRowDistM + r * studio.rowPitchM;
      const floorY = r * studio.rowRiseM;

      // Stepped stadium riser slab
      if (floorY > 0.01) {
        const riser = new THREE.Mesh(
          new THREE.BoxGeometry(hallWidth - 0.2, floorY, studio.rowPitchM + 0.06),
          riserMat
        );
        riser.position.set(0, floorY / 2, rowZ);
        glScene.add(riser);
      }

      // Warm amber LED step-light strip at each aisle stair edge
      for (const ax of aisleXs) {
        const led = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.025, 0.03), stepLightMat);
        led.position.set(ax, floorY + 0.02, rowZ - studio.rowPitchM * 0.48);
        glScene.add(led);
      }

      // Seats in row
      for (let c = 0; c < studio.cols; c++) {
        let sx = c * studio.seatWidthM;
        for (const aisleCol of studio.aislesAfterCols) {
          if (c >= aisleCol) sx += aisleWidthM;
        }
        sx -= totalSeatsWidthM / 2;

        // Backrest slightly reclined
        dummy.position.set(sx, floorY + 0.68, rowZ + 0.16);
        dummy.rotation.set(0.14, 0, 0);
        dummy.updateMatrix();
        backInst.setMatrixAt(seatIdx, dummy.matrix);

        // Seat cushion
        dummy.position.set(sx, floorY + 0.34, rowZ - 0.04);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        cushionInst.setMatrixAt(seatIdx, dummy.matrix);
        seatIdx++;

        // Left & right armrests
        for (const side of [-1, 1]) {
          dummy.position.set(sx + side * (seatW * 0.52), floorY + 0.5, rowZ - 0.02);
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          armInst.setMatrixAt(armIdx++, dummy.matrix);
        }
      }
    }

    backInst.instanceMatrix.needsUpdate = true;
    cushionInst.instanceMatrix.needsUpdate = true;
    armInst.instanceMatrix.needsUpdate = true;
    glScene.add(backInst, cushionInst, armInst);

    // ================= CINEMA LIGHTING =================
    const ambientLight = new THREE.AmbientLight(0x283044, 0.55);
    glScene.add(ambientLight);

    // Dynamic screen bounce light illuminating seats & walls with film colors
    const screenBounceLight = new THREE.PointLight(
      stateRef.current.filmAmbientColor.getHex(),
      32,
      hallDepth * 1.4,
      1.35
    );
    screenBounceLight.position.set(0, screenCenterY, 2.2);
    glScene.add(screenBounceLight);

    // Warm tungsten house lights (dimmed during movie, bright when toggled)
    const houseLightLeft = new THREE.PointLight(0xffb85c, 4, hallDepth, 1.5);
    houseLightLeft.position.set(-hallWidth * 0.42, hallHeight * 0.72, hallDepth * 0.5);
    const houseLightRight = new THREE.PointLight(0xffb85c, 4, hallDepth, 1.5);
    houseLightRight.position.set(hallWidth * 0.42, hallHeight * 0.72, hallDepth * 0.5);
    glScene.add(houseLightLeft, houseLightRight);

    // ================= RESIZE HANDLER =================
    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      glRenderer.setSize(w, h);
      cssRenderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // ================= 60FPS ANIMATION LOOP =================
    let animId = 0;
    const clock = new THREE.Clock();
    const euler = new THREE.Euler(0, 0, 0, 'YXZ');

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;
      const s = stateRef.current;

      // Smoothly glide camera to selected seat
      const posLerp = 1 - Math.exp(-7.5 * dt);
      s.currentPos.lerp(s.targetPos, posLerp);
      camera.position.copy(s.currentPos);

      // Smoothly damp look-around rotation & FOV
      const rotLerp = 1 - Math.exp(-12 * dt);
      s.currentLookYaw += (s.targetLookYaw - s.currentLookYaw) * rotLerp;
      s.currentLookPitch += (s.targetLookPitch - s.currentLookPitch) * rotLerp;

      if (Math.abs(s.targetFov - s.currentFov) > 0.05) {
        s.currentFov += (s.targetFov - s.currentFov) * rotLerp;
        camera.fov = s.currentFov;
        camera.updateProjectionMatrix();
      }

      euler.y = s.baseYaw + s.currentLookYaw;
      euler.x = Math.max(-0.75, Math.min(0.85, s.basePitch + s.currentLookPitch));
      euler.z = 0;
      camera.quaternion.setFromEuler(euler);

      // Lighting mood transitions
      const targetAmbient = s.lighting === 'dark' ? 0.32 : s.lighting === 'dim' ? 0.95 : 2.1;
      const targetHouse = s.lighting === 'dark' ? 3.5 : s.lighting === 'dim' ? 16 : 42;
      ambientLight.intensity += (targetAmbient - ambientLight.intensity) * 0.08;
      houseLightLeft.intensity += (targetHouse - houseLightLeft.intensity) * 0.08;
      houseLightRight.intensity += (targetHouse - houseLightRight.intensity) * 0.08;

      // Subtle cinematic screen-light flicker
      const flicker = 0.92 + Math.sin(elapsed * 3.1) * 0.05 + Math.sin(elapsed * 7.3) * 0.03;
      screenBounceLight.color.lerp(s.filmAmbientColor, 0.06);
      screenBounceLight.intensity = (s.lighting === 'dark' ? 38 : 26) * flicker;

      cssRenderer.render(cssScene, camera);
      glRenderer.render(glScene, camera);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      try {
        ytPlayerRef.current?.destroy();
      } catch {
        // ignore
      }
      ytPlayerRef.current = null;
      ytReadyRef.current = false;
      glRenderer.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studio.id]);

  // ================= SMOOTH DRAG-TO-LOOK + WHEEL ZOOM =================
  useEffect(() => {
    const el = dragLayerRef.current;
    if (!el) return;

    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      el.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;

      // Natural head-turn feel: drag right -> look left (like panning a 360 scene) or swipe naturally
      const sensitivity = 0.0042;
      const maxYaw = THREE.MathUtils.degToRad(85);
      const maxPitchUp = THREE.MathUtils.degToRad(45);
      const maxPitchDown = THREE.MathUtils.degToRad(-32);

      stateRef.current.targetLookYaw = Math.max(
        -maxYaw,
        Math.min(maxYaw, stateRef.current.targetLookYaw + dx * sensitivity)
      );
      stateRef.current.targetLookPitch = Math.max(
        maxPitchDown,
        Math.min(maxPitchUp, stateRef.current.targetLookPitch + dy * sensitivity)
      );

      if (onLookAngleChange) {
        onLookAngleChange(
          THREE.MathUtils.radToDeg(stateRef.current.targetLookYaw),
          THREE.MathUtils.radToDeg(stateRef.current.targetLookPitch)
        );
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      try {
        el.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      stateRef.current.targetFov = Math.max(
        48,
        Math.min(84, stateRef.current.targetFov + e.deltaY * 0.025)
      );
    };

    const onDoubleClick = () => {
      stateRef.current.targetLookYaw = 0;
      stateRef.current.targetLookPitch = 0;
      stateRef.current.targetFov = 68;
      if (onLookAngleChange) onLookAngleChange(0, 0);
    };

    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerup', onPointerUp);
    el.addEventListener('pointercancel', onPointerUp);
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('dblclick', onDoubleClick);

    return () => {
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerup', onPointerUp);
      el.removeEventListener('pointercancel', onPointerUp);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('dblclick', onDoubleClick);
    };
  }, [onLookAngleChange]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#050608]">
      {/* Synchronized CSS3D (z-1) + WebGL 3D Auditorium (z-2) */}
      <div ref={hostRef} className="absolute inset-0 w-full h-full" />

      {/* Dedicated full-viewport drag-to-look layer (z-5), below floating UI (z-20) */}
      <div
        ref={dragLayerRef}
        className="absolute inset-0 z-[5] cursor-grab active:cursor-grabbing touch-none"
        aria-label="Geser untuk menengok kanan, kiri, atas, bawah di dalam studio bioskop"
      />
    </div>
  );
};
