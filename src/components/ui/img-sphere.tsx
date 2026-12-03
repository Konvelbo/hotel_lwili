import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import gsap from 'gsap';
import { X, Star, Quote } from 'lucide-react';
import { predecodeImagesIdle } from '@/lib/imagePredecode';
import { cn } from '@/lib/utils';

/**
 * SphereImageGrid - Interactive 3D Image Sphere Component for Client Reviews
 *
 * Animations combinées directement sur la sphère (sans effet d'arrière-plan, 60 FPS GPU pur) :
 * - Spin horizontal automatique continu (axe Y).
 * - Précession orbitale 3D douce sur l'axe X (inclinaison organique).
 * - Respiration 3D radiale ondulant par latitude (effet de sphère vivante).
 * - Lévitation verticale douce (GSAP) sur la sphère.
 * - Mise en lumière synchronisée du voyageur actuellement affiché à gauche.
 * - Arrêt total (rAF + GSAP) hors écran via IntersectionObserver + visibilitychange.
 */

export interface Position3D {
  x: number;
  y: number;
  z: number;
}

export interface SphericalPosition {
  theta: number;
  phi: number;
  radius: number;
  phiRad: number;
  sinPhi: number;
  cosPhi: number;
  sinTheta: number;
  cosTheta: number;
  isPole: boolean;
}

export interface ImageData {
  id: string;
  src: string;
  alt: string;
  title?: string;
  description?: string;
  author?: string;
  role?: string;
  rating?: number;
  date?: string;
  room?: string;
  source?: string;
  review?: string;
  details?: string[];
  googleMapsUrl?: string;
}

export interface SphereImageGridProps {
  images?: ImageData[];
  containerSize?: number;
  sphereRadius?: number;
  dragSensitivity?: number;
  momentumDecay?: number;
  maxRotationSpeed?: number;
  baseImageScale?: number;
  hoverScale?: number;
  perspective?: number;
  autoRotate?: boolean;
  autoRotateSpeed?: number;
  activeAuthor?: string;
  activeDate?: string;
  enableModal?: boolean;
  className?: string;
  onSelectReview?: (image: ImageData) => void;
}

const DEG_TO_RAD = Math.PI / 180;

function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > 180) a -= 360;
  while (a < -180) a += 360;
  return a;
}

// Déterministe pour éviter tout décalage d'hydratation et garder une répartition uniforme
function deterministicJitter(index: number, amplitude: number): number {
  const s = Math.sin(index * 12.9898 + 78.233) * 43758.5453;
  return (s - Math.floor(s) - 0.5) * amplitude;
}

export const SphereImageGrid: React.FC<SphereImageGridProps> = ({
  images = [],
  containerSize = 540,
  sphereRadius = 220,
  dragSensitivity = 0.6,
  momentumDecay = 0.95,
  maxRotationSpeed = 5,
  baseImageScale = 0.14,
  hoverScale = 1.25,
  perspective = 1000,
  autoRotate = true,
  autoRotateSpeed = 0.32,
  activeAuthor,
  activeDate,
  enableModal = false,
  className = '',
  onSelectReview,
}) => {
  const [isMounted, setIsMounted] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedImage, setSelectedImage] = useState<ImageData | null>(null);
  const [activeSize, setActiveSize] = useState(containerSize);

  const containerRef = useRef<HTMLDivElement>(null);
  const floatStageRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef<(HTMLDivElement | null)[]>([]);
  const rotationRef = useRef({ x: 15, y: 15 });
  const velocityRef = useRef({ x: 0, y: 0 });
  const animPhaseRef = useRef(0);
  const isDraggingRef = useRef(false);
  const dragDistanceRef = useRef(0);
  const suppressClickUntilRef = useRef(0);
  const hoveredIndexRef = useRef<number | null>(null);
  const lastPointerPosRef = useRef({ x: 0, y: 0 });
  const isInViewRef = useRef(true);
  const tickerRunningRef = useRef(false);
  const nodeStyleCacheRef = useRef<
    { visible: boolean; opacity: string; zIndex: string }[]
  >([]);

  useEffect(() => {
    setIsMounted(true);
    const uniqueSrcs = Array.from(new Set(images.map((im) => im.src)));
    predecodeImagesIdle(uniqueSrcs, 1100);
  }, [images]);

  // Dimensionnement responsive (tient ensemble avec le bloc d'avis sur mobile)
  useEffect(() => {
    const handleResize = () => {
      if (typeof window === 'undefined') return;
      const w = window.innerWidth;
      if (w < 480) {
        setActiveSize(Math.min(containerSize, Math.max(268, Math.min(w - 32, 304))));
      } else if (w < 768) {
        setActiveSize(Math.min(containerSize, 380));
      } else {
        setActiveSize(containerSize);
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize, { passive: true });
    return () => window.removeEventListener('resize', handleResize);
  }, [containerSize]);

  const scaleFactor = activeSize / containerSize;
  const actualSphereRadius = (sphereRadius || containerSize * 0.45) * scaleFactor;
  const baseImageSize = activeSize * baseImageScale;

  // Indice du profil correspondant à l'avis actif affiché à gauche
  const highlightedIndex = useMemo(() => {
    if (!activeAuthor) return -1;
    return images.findIndex(
      (img) =>
        img.author === activeAuthor && (!activeDate || img.date === activeDate),
    );
  }, [images, activeAuthor, activeDate]);
  const highlightedIndexRef = useRef(highlightedIndex);
  highlightedIndexRef.current = highlightedIndex;

  // Positions sphériques Fibonacci précalculées (sans recréation par frame)
  const spherePositions = useMemo<SphericalPosition[]>(() => {
    const count = images.length;
    if (count === 0) return [];
    const goldenRatio = (1 + Math.sqrt(5)) / 2;
    const angleIncrement = (2 * Math.PI) / goldenRatio;

    const list: SphericalPosition[] = [];
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const inclination = Math.acos(1 - 2 * t);
      const azimuth = angleIncrement * i;

      let phi = inclination * (180 / Math.PI);
      let theta = (azimuth * (180 / Math.PI)) % 360;

      const poleBonus = Math.pow(Math.abs(phi - 90) / 90, 0.6) * 35;
      phi = phi < 90 ? Math.max(5, phi - poleBonus) : Math.min(175, phi + poleBonus);
      phi = 15 + (phi / 180) * 150;

      theta = (theta + deterministicJitter(i, 12)) % 360;
      phi = Math.max(5, Math.min(175, phi + deterministicJitter(i + 100, 6)));

      const thetaRad = theta * DEG_TO_RAD;
      const phiRad = phi * DEG_TO_RAD;
      list.push({
        theta,
        phi,
        radius: actualSphereRadius,
        phiRad,
        sinPhi: Math.sin(phiRad),
        cosPhi: Math.cos(phiRad),
        sinTheta: Math.sin(thetaRad),
        cosTheta: Math.cos(thetaRad),
        isPole: phi < 30 || phi > 150,
      });
    }
    return list;
  }, [images.length, actualSphereRadius]);

  // Mise à jour GPU directe (transform + opacity + zIndex uniquement — 0 layout reflow, 0 setState)
  const paintNodes = useCallback(() => {
    const count = spherePositions.length;
    if (count === 0) return;

    const phase = animPhaseRef.current;
    // Précession douce sur l'axe X en plus du spin Y automatique
    const tiltOffset = isDraggingRef.current ? 0 : Math.sin(phase * 0.55) * 13;
    const rotXRad = (rotationRef.current.x + tiltOffset) * DEG_TO_RAD;
    const rotYRad = rotationRef.current.y * DEG_TO_RAD;
    const cosY = Math.cos(rotYRad);
    const sinY = Math.sin(rotYRad);
    const cosX = Math.cos(rotXRad);
    const sinX = Math.sin(rotXRad);
    const halfBase = baseImageSize / 2;
    const maxDistance = actualSphereRadius || 1;
    const invMaxDist = 1 / maxDistance;
    const invTwoMaxDist = 0.5 * invMaxDist;
    const fadeZoneStart = -15;
    const fadeZoneEnd = -35;
    const hoveredIdx = hoveredIndexRef.current;
    const activeIdx = highlightedIndexRef.current;
    const cache = nodeStyleCacheRef.current;

    for (let i = 0; i < count; i++) {
      const el = nodeRefs.current[i];
      if (!el) continue;

      let state = cache[i];
      if (!state) {
        state = { visible: false, opacity: '0', zIndex: '' };
        cache[i] = state;
      }

      const pos = spherePositions[i];

      // Onde de respiration 3D radiale par latitude (animation complémentaire au spin)
      const breathFactor = 1 + Math.sin(phase * 1.25 + pos.phiRad * 2.2) * 0.055;
      const r = pos.radius * breathFactor;
      const rSinPhi = r * pos.sinPhi;

      let x = rSinPhi * pos.cosTheta;
      let y = r * pos.cosPhi;
      let z = rSinPhi * pos.sinTheta;

      const x1 = x * cosY + z * sinY;
      const z1 = -x * sinY + z * cosY;
      x = x1;
      z = z1;

      const y2 = y * cosX - z * sinX;
      const z2 = y * sinX + z * cosX;
      y = y2;
      z = z2;

      if (z <= fadeZoneEnd) {
        if (state.visible) {
          el.style.visibility = 'hidden';
          el.style.opacity = '0';
          state.visible = false;
          state.opacity = '0';
        }
        continue;
      }

      const fadeOpacity =
        z <= fadeZoneStart
          ? Math.max(0, (z - fadeZoneEnd) / (fadeZoneStart - fadeZoneEnd))
          : 1;

      const distRatio = Math.min(Math.sqrt(x * x + y * y) * invMaxDist, 1);
      const centerScale = Math.max(0.35, 1 - distRatio * (pos.isPole ? 0.35 : 0.62));
      const depthScale = (z + maxDistance) * invTwoMaxDist;
      let scale = centerScale * Math.max(0.5, 0.78 + depthScale * 0.32);

      if (activeIdx === i && z > 0) {
        scale *= 1.12;
      }
      if (hoveredIdx === i) {
        scale = Math.min(hoverScale, scale * hoverScale);
      }

      const tx = x - halfBase;
      const ty = y - halfBase;

      if (!state.visible) {
        el.style.visibility = 'visible';
        state.visible = true;
      }
      el.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;

      const opacityStr = fadeOpacity === 1 ? '1' : fadeOpacity.toFixed(2);
      if (state.opacity !== opacityStr) {
        el.style.opacity = opacityStr;
        state.opacity = opacityStr;
      }

      const zStr =
        hoveredIdx === i
          ? '2000'
          : activeIdx === i && z > 0
            ? '1850'
            : String(Math.round(1000 + z));
      if (state.zIndex !== zStr) {
        el.style.zIndex = zStr;
        state.zIndex = zStr;
      }
    }
  }, [spherePositions, baseImageSize, actualSphereRadius, hoverScale]);

  // Repeint immédiatement quand l'avis sélectionné à gauche change
  useEffect(() => {
    if (isMounted) paintNodes();
  }, [highlightedIndex, isMounted, paintNodes]);

  const clampSpeed = useCallback(
    (speed: number) => Math.max(-maxRotationSpeed, Math.min(maxRotationSpeed, speed)),
    [maxRotationSpeed],
  );

  // Boucle rAF (spin auto + précession + respiration 3D) + lévitation GSAP sur la sphère
  // Actives UNIQUEMENT lorsque la sphère est visible à l'écran et l'onglet actif
  useEffect(() => {
    if (!isMounted || spherePositions.length === 0) return;

    const container = containerRef.current;
    if (!container) return;

    paintNodes();

    // Lévitation verticale GSAP directement sur la sphère
    const floatTween = floatStageRef.current
      ? gsap.fromTo(
          floatStageRef.current,
          { y: -11 },
          {
            y: 11,
            duration: 3.1,
            ease: 'sine.inOut',
            repeat: -1,
            yoyo: true,
            paused: true,
            force3D: true,
          },
        )
      : null;

    const tick = (_time: number, deltaMs: number) => {
      if (!isInViewRef.current || document.hidden) {
        stopLoop();
        return;
      }

      const dt = Math.min(0.05, Math.max(0.004, deltaMs / 1000));

      if (!isDraggingRef.current) {
        const vx = velocityRef.current.x * momentumDecay;
        const vy = velocityRef.current.y * momentumDecay;
        velocityRef.current.x = Math.abs(vx) < 0.005 ? 0 : vx;
        velocityRef.current.y = Math.abs(vy) < 0.005 ? 0 : vy;

        const spinY = autoRotate ? autoRotateSpeed * (dt * 60) : 0;
        animPhaseRef.current += dt;

        rotationRef.current.x = normalizeAngle(
          rotationRef.current.x + clampSpeed(velocityRef.current.x),
        );
        rotationRef.current.y = normalizeAngle(
          rotationRef.current.y + spinY + clampSpeed(velocityRef.current.y),
        );
        paintNodes();
      }
    };

    const setNodesWillChange = (active: boolean) => {
      const value = active ? 'transform, opacity' : 'auto';
      for (let i = 0; i < nodeRefs.current.length; i++) {
        const el = nodeRefs.current[i];
        if (el) el.style.willChange = value;
      }
    };

    const stopLoop = () => {
      if (tickerRunningRef.current) {
        gsap.ticker.remove(tick);
        tickerRunningRef.current = false;
      }
      setNodesWillChange(false);
      floatTween?.pause();
    };

    const startLoop = () => {
      if (!tickerRunningRef.current && isInViewRef.current && !document.hidden) {
        tickerRunningRef.current = true;
        setNodesWillChange(true);
        floatTween?.play();
        paintNodes();
        gsap.ticker.add(tick);
      }
    };

    // Vérification immédiate si la sphère est déjà dans le viewport au montage
    const rect = container.getBoundingClientRect();
    isInViewRef.current =
      rect.bottom > -160 && rect.top < window.innerHeight + 160;
    if (isInViewRef.current && !document.hidden) {
      startLoop();
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((e) => e.isIntersecting);
        isInViewRef.current = visible;
        if (visible) {
          startLoop();
        } else {
          stopLoop();
        }
      },
      { rootMargin: '160px', threshold: 0 },
    );
    observer.observe(container);

    const handleVisibility = () => {
      if (document.hidden) {
        stopLoop();
      } else if (isInViewRef.current) {
        startLoop();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
      stopLoop();
      floatTween?.kill();
    };
  }, [
    isMounted,
    spherePositions.length,
    autoRotate,
    autoRotateSpeed,
    momentumDecay,
    clampSpeed,
    paintNodes,
  ]);

  // Interactions souris & tactile (verrouillage anti-scroll strict pendant la rotation tactile)
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isDraggingRef.current = true;
    dragDistanceRef.current = 0;
    setIsDragging(true);
    velocityRef.current = { x: 0, y: 0 };
    lastPointerPosRef.current = { x: e.clientX, y: e.clientY };
  }, []);

  useEffect(() => {
    if (!isMounted) return;
    const containerEl = containerRef.current;

    const applyDrag = (clientX: number, clientY: number) => {
      if (!isDraggingRef.current) return;
      const dx = clientX - lastPointerPosRef.current.x;
      const dy = clientY - lastPointerPosRef.current.y;
      dragDistanceRef.current += Math.hypot(dx, dy);

      const rx = clampSpeed(-dy * dragSensitivity);
      const ry = clampSpeed(dx * dragSensitivity);

      rotationRef.current.x = normalizeAngle(rotationRef.current.x + rx);
      rotationRef.current.y = normalizeAngle(rotationRef.current.y + ry);
      velocityRef.current = { x: rx, y: ry };
      lastPointerPosRef.current = { x: clientX, y: clientY };
      paintNodes();
    };

    const onMouseMove = (e: MouseEvent) => applyDrag(e.clientX, e.clientY);

    const onContainerTouchStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      if (!touch) return;
      isDraggingRef.current = true;
      dragDistanceRef.current = 0;
      setIsDragging(true);
      velocityRef.current = { x: 0, y: 0 };
      lastPointerPosRef.current = { x: touch.clientX, y: touch.clientY };
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!isDraggingRef.current) return;
      // Empêche tout scroll de la page (vertical ou horizontal) pendant le spin tactile de la sphère
      if (e.cancelable) {
        e.preventDefault();
      }
      e.stopPropagation();
      const touch = e.touches[0];
      if (touch) applyDrag(touch.clientX, touch.clientY);
    };

    const onEnd = () => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      setIsDragging(false);
      if (dragDistanceRef.current > 8) {
        suppressClickUntilRef.current = performance.now() + 350;
      }
    };

    document.addEventListener('mousemove', onMouseMove, { passive: true });
    document.addEventListener('mouseup', onEnd);
    containerEl?.addEventListener('touchstart', onContainerTouchStart, { passive: true });
    containerEl?.addEventListener('touchmove', onTouchMove, { passive: false });
    document.addEventListener('touchmove', onTouchMove, { passive: false });
    document.addEventListener('touchend', onEnd);
    document.addEventListener('touchcancel', onEnd);

    return () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onEnd);
      containerEl?.removeEventListener('touchstart', onContainerTouchStart);
      containerEl?.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('touchend', onEnd);
      document.removeEventListener('touchcancel', onEnd);
    };
  }, [isMounted, dragSensitivity, clampSpeed, paintNodes]);

  const handleCardClick = (image: ImageData) => {
    if (performance.now() < suppressClickUntilRef.current) return;
    if (enableModal) {
      setSelectedImage(image);
    }
    if (onSelectReview) onSelectReview(image);
  };

  const renderSpotlightModal = () => {
    if (!selectedImage) return null;
    const ratingStars = selectedImage.rating ?? 5;

    return (
      <div
        data-lenis-prevent
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 select-none"
        onClick={() => setSelectedImage(null)}
        style={{ animation: 'lwiliModalFadeIn 0.25s ease-out' }}
      >
        <div
          className="bg-[#181513] text-white border border-stone-800 rounded-none max-w-lg w-full overflow-hidden shadow-[0_30px_90px_rgba(0,0,0,0.8)] relative"
          onClick={(e) => e.stopPropagation()}
          style={{ animation: 'lwiliModalScaleIn 0.25s ease-out' }}
        >
          <div className="relative p-6 sm:p-7 border-b border-stone-800 bg-[#141210]">
            <button
              onClick={() => setSelectedImage(null)}
              className="absolute top-4 right-4 w-9 h-9 bg-black/50 border border-stone-700 text-stone-300 hover:text-white hover:bg-black rounded-none flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Fermer"
              type="button"
            >
              <X size={18} />
            </button>

            <div className="flex items-center gap-4 sm:gap-5">
              <div className="w-20 h-20 sm:w-22 sm:h-22 shrink-0 border-2 border-amber-400/60 rounded-full overflow-hidden bg-stone-900 shadow-lg">
                <img
                  src={selectedImage.src}
                  alt={selectedImage.alt || selectedImage.author || 'Portrait du client'}
                  className="w-full h-full object-cover rounded-full"
                  decoding="async"
                />
              </div>

              <div className="space-y-1.5 pr-8">
                <div className="flex items-center gap-1">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={cn(
                        'w-4 h-4',
                        i < ratingStars
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-stone-700',
                      )}
                    />
                  ))}
                  <span className="text-xs font-sans tabular-nums text-amber-400 font-semibold ml-2 tracking-wider">
                    {ratingStars}.0 / 5.0
                  </span>
                </div>

                <h3 className="text-xl font-serif text-white font-normal tracking-tight">
                  {selectedImage.author || selectedImage.title || 'Voyageur Hôtel Lwili'}
                </h3>

                <p className="text-xs font-sans text-amber-300/90 tracking-wide">
                  {selectedImage.role || selectedImage.room || 'Avis Google Maps'}
                </p>

                {selectedImage.date && (
                  <p className="text-xs font-sans tabular-nums text-stone-400">
                    {selectedImage.date}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="p-6 sm:p-7 space-y-4 bg-[#181513]">
            {selectedImage.review || selectedImage.description ? (
              <div className="flex items-start gap-3">
                <Quote className="w-7 h-7 text-amber-500/40 shrink-0 -mt-1" />
                <p className="text-sm sm:text-base text-stone-200 italic font-light leading-relaxed">
                  « {selectedImage.review || selectedImage.description} »
                </p>
              </div>
            ) : (
              <p className="text-sm text-stone-300 font-normal leading-relaxed">
                Note attribuée directement sur la fiche Google Maps de l’Hôtel Lwili :
              </p>
            )}

            {selectedImage.details && selectedImage.details.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {selectedImage.details.map((detail) => (
                  <span
                    key={detail}
                    className="inline-block border border-stone-700 bg-stone-900 px-2.5 py-1 text-xs font-sans tabular-nums text-stone-300 rounded-none"
                  >
                    {detail}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="px-6 py-3.5 bg-[#110f0e] border-t border-stone-800/80 flex items-center justify-between gap-3 text-xs font-sans text-stone-400">
            <span className="text-amber-400/90 flex items-center gap-2">
              <span className="w-1.5 h-1.5 bg-amber-500 rounded-none inline-block" />
              {selectedImage.source || 'Google Maps'}
            </span>
            {selectedImage.googleMapsUrl ? (
              <a
                href={selectedImage.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-stone-300 hover:text-amber-400 underline underline-offset-4 transition-colors"
              >
                Voir sur Google Maps ↗
              </a>
            ) : (
              <span>Hôtel Lwili • Ouagadougou</span>
            )}
          </div>
        </div>
      </div>
    );
  };

  if (!isMounted) {
    return (
      <div
        className="bg-stone-900 rounded-none flex items-center justify-center border border-stone-800"
        style={{ width: activeSize, height: activeSize }}
      >
        <div className="text-stone-400 font-sans text-xs uppercase tracking-wider">
          Chargement des avis...
        </div>
      </div>
    );
  }

  if (!images.length) {
    return (
      <div
        className="bg-stone-900 rounded-none border border-dashed border-stone-700 flex items-center justify-center"
        style={{ width: activeSize, height: activeSize }}
      >
        <div className="text-stone-400 text-center font-sans text-xs">
          <p>Aucun avis client disponible</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div
        ref={containerRef}
        data-sphere-stage="true"
        className={cn(
          'relative select-none touch-none overscroll-contain mx-auto',
          isDragging ? 'cursor-grabbing' : 'cursor-grab',
          className,
        )}
        style={{
          width: activeSize,
          height: activeSize,
          perspective: `${perspective}px`,
          contain: 'layout style',
          touchAction: 'none',
          overscrollBehavior: 'contain',
          WebkitUserSelect: 'none',
        }}
        onMouseDown={handleMouseDown}
      >
        {/* Scène de la sphère 3D avec lévitation GSAP + spin + précession + respiration radiale */}
        <div
          ref={floatStageRef}
          data-sphere-float-stage
          className="relative w-full h-full will-change-transform"
          style={{ zIndex: 10 }}
        >
          {images.map((image, index) => {
            const isSpotlighted = highlightedIndex === index;
            return (
              <div
                key={image.id}
                ref={(el) => {
                  nodeRefs.current[index] = el;
                }}
                data-sphere-node={index}
                className="absolute top-1/2 left-1/2 cursor-pointer select-none"
                style={{
                  width: `${baseImageSize}px`,
                  height: `${baseImageSize}px`,
                  visibility: 'hidden',
                  opacity: 0,
                }}
                onMouseEnter={() => {
                  hoveredIndexRef.current = index;
                  paintNodes();
                }}
                onMouseLeave={() => {
                  if (hoveredIndexRef.current === index) {
                    hoveredIndexRef.current = null;
                    paintNodes();
                  }
                }}
                onClick={() => handleCardClick(image)}
                title={`${image.author || image.title || 'Voyageur'}${image.review ? ` : "${image.review}"` : ''}`}
              >
                <div
                  className={cn(
                    'relative w-full h-full rounded-full overflow-hidden shadow-lg border-2 bg-stone-900 group',
                    isSpotlighted
                      ? 'border-amber-400 ring-2 ring-amber-400/45 shadow-[0_0_24px_rgba(245,158,11,0.5)]'
                      : 'border-amber-400/60',
                  )}
                >
                  <img
                    src={image.src}
                    alt={image.alt || image.author || 'Avis client'}
                    className="w-full h-full object-cover rounded-full"
                    draggable={false}
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {enableModal && renderSpotlightModal()}
    </>
  );
};

export default SphereImageGrid;
