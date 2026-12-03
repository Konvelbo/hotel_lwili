"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import gsap from "gsap";
import { predecodeImagesIdle } from "@/lib/imagePredecode";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { VitrineCtaLink } from "@/components/common/VitrineCtaLink";
import { usePublicVitrineConfig } from "@/lib/use-public-vitrine-config";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";

const useIsoLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export interface PhotoGalleryProps {
  id?: string
  animationDelay?: number;
  kicker?: string;
  title?: string;
  highlightWord?: string;
  description?: string;
  ctaEnabled?: boolean;
  buttonText?: string;
  buttonLink?: string;
}

type Direction = "left" | "right";

interface GalleryPhotoDef {
  id: number;
  order: number;
  x: number;
  y: number;
  zIndex: number;
  baseRotate: number;
  direction: Direction;
  src: string;
  title: string;
  caption: string;
}

// 5 photos emblématiques de l'Hôtel Lwili (optimisées WebP 560px Retina)
const PHOTOS: GalleryPhotoDef[] = [
  {
    id: 1,
    order: 0,
    x: -320,
    y: 15,
    zIndex: 50,
    baseRotate: -2.8,
    direction: "left",
    src: "/images/optimized/gallery-01.webp",
    title: "Bungalows Soudano-Sahéliens",
    caption: "Architecture de terre crue et toits de chaume",
  },
  {
    id: 2,
    order: 1,
    x: -160,
    y: 32,
    zIndex: 40,
    baseRotate: -1.7,
    direction: "left",
    src: "/images/optimized/gallery-02.webp",
    title: "Jardin Patio & Bougainvilliers",
    caption: "Oasis de fraîcheur sous la canopée",
  },
  {
    id: 3,
    order: 2,
    x: 0,
    y: 8,
    zIndex: 30,
    baseRotate: 2.1,
    direction: "right",
    src: "/images/optimized/gallery-03.webp",
    title: "Poteries & Chambres de Charme",
    caption: "Artisanat et quiétude feutrée",
  },
  {
    id: 4,
    order: 3,
    x: 160,
    y: 22,
    zIndex: 20,
    baseRotate: 3.2,
    direction: "right",
    src: "/images/optimized/gallery-04.webp",
    title: "Rooftop au Crépuscule",
    caption: "Vue panoramique sur les couchers de soleil dorés",
  },
  {
    id: 5,
    order: 4,
    x: 320,
    y: 44,
    zIndex: 10,
    baseRotate: -2.3,
    direction: "left",
    src: "/images/optimized/gallery-05.webp",
    title: "Galerie d'Art & Bronzes",
    caption: "Sculptures à la cire perdue et portes Dogon",
  },
];

const REVERSED_PHOTOS = [...PHOTOS].reverse();

const DRAG_BOUNDS = {
  minX: -100,
  maxX: 100,
  minY: -60,
  maxY: 60,
};

function rubberBand(value: number, min: number, max: number): number {
  if (value < min) return min - (min - value) * 0.28;
  if (value > max) return max + (value - max) * 0.28;
  return value;
}

function getMobileDeckSlotStyle(relOffset: number, total: number) {
  if (relOffset === 0) {
    return { x: 0, y: 0, scale: 1, rotate: 0, opacity: 1, zIndex: 50 };
  }
  if (relOffset === 1) {
    return { x: 16, y: 10, scale: 0.94, rotate: 3.2, opacity: 0.95, zIndex: 40 };
  }
  if (relOffset === total - 1) {
    return { x: -16, y: 12, scale: 0.92, rotate: -3.2, opacity: 0.92, zIndex: 30 };
  }
  if (relOffset === 2) {
    return { x: 24, y: 18, scale: 0.87, rotate: 4.8, opacity: 0.72, zIndex: 20 };
  }
  return { x: -22, y: 20, scale: 0.85, rotate: -4.4, opacity: 0.58, zIndex: 10 };
}

function MobilePhotoDeck() {
  const [activeIndex, setActiveIndex] = useState(0);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dragRef = useRef({
    active: false,
    lockedHorizontal: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    dx: 0,
  });

  const stepPhoto = useCallback((delta: number) => {
    setActiveIndex((prev) => (prev + delta + PHOTOS.length) % PHOTOS.length);
  }, []);

  useIsoLayoutEffect(() => {
    PHOTOS.forEach((_, idx) => {
      const card = cardRefs.current[idx];
      if (!card) return;
      const relOffset = (idx - activeIndex + PHOTOS.length) % PHOTOS.length;
      const slot = getMobileDeckSlotStyle(relOffset, PHOTOS.length);
      card.style.zIndex = String(slot.zIndex);
      gsap.to(card, {
        x: slot.x,
        y: slot.y,
        scale: slot.scale,
        rotate: slot.rotate,
        opacity: slot.opacity,
        duration: 0.44,
        ease: "expo.out",
        overwrite: "auto",
        force3D: true,
      });
    });
  }, [activeIndex]);

  const handlePointerDown = (
    idx: number,
    e: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (idx !== activeIndex) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const card = cardRefs.current[idx];
    if (!card) return;

    const ds = dragRef.current;
    ds.active = true;
    ds.lockedHorizontal = false;
    ds.pointerId = e.pointerId;
    ds.startX = e.clientX;
    ds.startY = e.clientY;
    ds.dx = 0;
    card.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (
    idx: number,
    e: ReactPointerEvent<HTMLDivElement>,
  ) => {
    const ds = dragRef.current;
    const card = cardRefs.current[idx];
    if (!ds.active || idx !== activeIndex || !card || ds.pointerId !== e.pointerId) {
      return;
    }

    const dx = e.clientX - ds.startX;
    const dy = e.clientY - ds.startY;

    if (!ds.lockedHorizontal) {
      if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
        ds.active = false;
        if (card.hasPointerCapture(e.pointerId)) {
          card.releasePointerCapture(e.pointerId);
        }
        return;
      }
      if (Math.abs(dx) > 8 && Math.abs(dx) >= Math.abs(dy)) {
        ds.lockedHorizontal = true;
      } else {
        return;
      }
    }

    ds.dx = dx;
    gsap.set(card, {
      x: dx,
      y: -Math.min(10, Math.abs(dx) * 0.08),
      rotate: dx * 0.045,
      scale: 1.02,
      force3D: true,
    });
  };

  const handlePointerEnd = (
    idx: number,
    e: ReactPointerEvent<HTMLDivElement>,
  ) => {
    const ds = dragRef.current;
    const card = cardRefs.current[idx];
    if (!ds.active || idx !== activeIndex || !card || ds.pointerId !== e.pointerId) {
      return;
    }

    ds.active = false;
    ds.pointerId = -1;
    if (card.hasPointerCapture(e.pointerId)) {
      card.releasePointerCapture(e.pointerId);
    }

    if (ds.lockedHorizontal && ds.dx <= -52) {
      stepPhoto(1);
      return;
    }
    if (ds.lockedHorizontal && ds.dx >= 52) {
      stepPhoto(-1);
      return;
    }

    gsap.to(card, {
      x: 0,
      y: 0,
      rotate: 0,
      scale: 1,
      duration: 0.42,
      ease: "back.out(1.6)",
      overwrite: "auto",
      force3D: true,
    });
  };

  return (
    <div className="md:hidden mb-8" data-mobile-photo-deck="true">
      {/* Pile polaroid centrée, 100 % contenue dans le viewport mobile (0px débordement) */}
      <div className="relative mx-auto h-[340px] w-[min(78vw,292px)]">
        {PHOTOS.map((photo, idx) => {
          const isFront = idx === activeIndex;
          return (
            <div
              key={photo.id}
              ref={(node) => {
                cardRefs.current[idx] = node;
              }}
              data-mobile-deck-card={photo.id}
              data-active={isFront ? "true" : "false"}
              onPointerDown={(e) => handlePointerDown(idx, e)}
              onPointerMove={(e) => handlePointerMove(idx, e)}
              onPointerUp={(e) => handlePointerEnd(idx, e)}
              onPointerCancel={(e) => handlePointerEnd(idx, e)}
              onClick={() => {
                if (!isFront) setActiveIndex(idx);
              }}
              style={{
                touchAction: "pan-y",
                WebkitTouchCallout: "none",
                WebkitUserSelect: "none",
                userSelect: "none",
              }}
              className={cn(
                "absolute inset-0 h-[312px] w-full will-change-transform select-none",
                isFront
                  ? "cursor-grab active:cursor-grabbing"
                  : "cursor-pointer",
              )}
            >
              <div className="relative h-full w-full overflow-hidden rounded-none border-4 border-white bg-stone-900 shadow-[0_18px_42px_rgba(24,21,19,0.22)]">
                <img
                  src={photo.src}
                  alt={photo.title}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className="absolute inset-0 h-full w-full object-cover rounded-none"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                <div className="pointer-events-none absolute bottom-3 left-3 right-3 text-left">
                  <span className="block font-serif text-base font-medium leading-snug text-white">
                    {photo.title}
                  </span>
                  <span className="mt-0.5 block font-sans text-xs leading-snug text-stone-200">
                    {photo.caption}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Contrôles tactiles nets (flèches 44px + indicateurs + compteur) */}
      <div className="mx-auto mt-4 flex w-[min(78vw,292px)] items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => stepPhoto(-1)}
          aria-label="Photo précédente"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-none border border-stone-300 bg-[#fffdf9] text-[#181513] transition-colors hover:border-[#b45309] hover:text-[#b45309] active:bg-stone-100"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-1.5">
            {PHOTOS.map((photo, idx) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`Afficher ${photo.title}`}
                aria-pressed={idx === activeIndex}
                className={cn(
                  "h-1.5 rounded-none transition-all duration-300",
                  idx === activeIndex
                    ? "w-6 bg-[#b45309]"
                    : "w-2 bg-stone-300 hover:bg-stone-400",
                )}
              />
            ))}
          </div>
          <span
            data-mobile-deck-counter="true"
            className="text-xs font-sans font-semibold tabular-nums tracking-[0.12em] text-[#44403c]"
          >
            {activeIndex + 1} / {PHOTOS.length}
          </span>
        </div>

        <button
          type="button"
          onClick={() => stepPhoto(1)}
          aria-label="Photo suivante"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-none border border-stone-300 bg-[#fffdf9] text-[#181513] transition-colors hover:border-[#b45309] hover:text-[#b45309] active:bg-stone-100"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export const PhotoGallery = ({
  id,
  animationDelay = 0.15,
  title = "L'Expérience",
  highlightWord = "Lwili",
  description = "Une immersion visuelle au cœur de notre oasis ouagalaise. Manipulez et faites glisser librement les clichés pour explorer l'intimité de nos espaces.",
  ctaEnabled = true,
  buttonText = "Réserver votre séjour",
  buttonLink = "/reservation",
}: PhotoGalleryProps) => {
  const { hotel, cta } = usePublicVitrineConfig();
  const sectionRef = useRef<HTMLElement>(null);
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Dépliage soyeux GSAP sur tablette & desktop (adapté à la largeur pour éviter tout rognage)
  useIsoLayoutEffect(() => {
    predecodeImagesIdle(
      PHOTOS.map((p) => p.src),
      1300,
    );
    const el = sectionRef.current;
    if (!el) return;

    const slots = slotRefs.current.filter(Boolean) as HTMLDivElement[];
    if (slots.length === 0) return;
    gsap.set(slots, { x: 0, y: 0, force3D: true });

    let fanTl: gsap.core.Timeline | null = null;
    const getSpreadFactor = () =>
      typeof window !== "undefined" && window.innerWidth < 1024 ? 0.68 : 1;

    const playFanOut = () => {
      if (fanTl) return;
      const spread = getSpreadFactor();
      fanTl = gsap.timeline({ delay: Math.min(animationDelay, 0.08) });
      REVERSED_PHOTOS.forEach((photo, idx) => {
        const slot = slotRefs.current[idx];
        if (!slot) return;
        fanTl!.to(
          slot,
          {
            x: Math.round(photo.x * spread),
            y: photo.y,
            duration: 0.72,
            ease: "expo.out",
            force3D: true,
          },
          0.03 + photo.order * 0.055,
        );
      });
    };

    const handleResize = () => {
      if (!fanTl) return;
      const spread = getSpreadFactor();
      REVERSED_PHOTOS.forEach((photo, idx) => {
        const slot = slotRefs.current[idx];
        if (!slot) return;
        gsap.set(slot, { x: Math.round(photo.x * spread), y: photo.y, force3D: true });
      });
    };
    window.addEventListener("resize", handleResize, { passive: true });

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          playFanOut();
          observer.disconnect();
        }
      },
      { rootMargin: "220px 0px", threshold: 0.05 },
    );

    observer.observe(el);

    return () => {
      window.removeEventListener("resize", handleResize);
      observer.disconnect();
      fanTl?.kill();
    };
  }, [animationDelay]);

  return (
    <section
      id={id}
      ref={sectionRef}
      className="py-20 sm:py-28 lg:py-32 relative bg-[#f6f2eb] text-[#181513] border-t border-stone-300/80 overflow-hidden select-none scroll-mt-20 [contain:layout_style]"
    >
      {/* Grille de fond subtile */}
      <div
        aria-hidden
        className="absolute inset-0 max-md:hidden top-[120px] -z-10 h-[360px] w-full bg-transparent bg-[linear-gradient(to_right,#b45309_1px,transparent_1px),linear-gradient(to_bottom,#b45309_1px,transparent_1px)] bg-[size:3rem_3rem] opacity-10 [mask-image:radial-gradient(ellipse_80%_50%_at_50%_0%,#000_70%,transparent_110%)]"
      />

      <div className="max-w-7xl mx-auto px-5 sm:px-6 text-center">
        {/* Grand Titre */}
        <h2 className="z-20 mx-auto max-w-3xl font-serif py-2 sm:py-3 text-center text-3xl sm:text-5xl md:text-6xl text-[#181513] font-normal tracking-tight">
          {title}{" "}
          <span className="text-[#b45309] font-normal">{highlightWord}</span>
        </h2>

        {/* Descriptif */}
        <p className="max-w-[58ch] mx-auto text-[#292524] text-sm sm:text-base font-normal mb-8 sm:mb-10 leading-relaxed">
          {description}
        </p>

        {/* Version Mobile (< md) : Pile interactive tactile centrée, zéro rognage */}
        <MobilePhotoDeck />

        {/* Version Tablette & Desktop (>= md) : Éventail interactif de 5 clichés */}
        <div className="hidden md:flex relative mb-12 h-[360px] lg:h-[380px] w-full items-center justify-center">
          <div className="relative mx-auto flex w-full max-w-7xl justify-center">
            <div className="relative h-[240px] w-[240px]">
              {/* Rendu des photos en ordre inversé pour la pile z-index */}
              {REVERSED_PHOTOS.map((photo, idx) => (
                <div
                  key={photo.id}
                  ref={(node) => {
                    slotRefs.current[idx] = node;
                  }}
                  data-gallery-slot={photo.id}
                  className="absolute left-0 top-0 will-change-transform"
                  style={{ zIndex: photo.zIndex }}
                >
                  <Photo
                    width={240}
                    height={240}
                    src={photo.src}
                    alt={photo.title}
                    title={photo.title}
                    caption={photo.caption}
                    direction={photo.direction}
                    baseRotate={photo.baseRotate}
                    baseZIndex={photo.zIndex}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Légende interactive & Bouton d'action */}
        <div className="flex flex-col items-center gap-4">
          <p className="md:hidden max-w-xs mx-auto text-xs font-sans text-[#44403c] leading-relaxed text-center">
            <span
              aria-hidden="true"
              className="inline-block w-1.5 h-1.5 bg-[#b45309] rounded-none align-middle mr-2"
            />
            Glissez une photo vers la gauche ou la droite pour explorer les 5
            clichés
          </p>
          <p className="hidden md:block text-xs font-sans text-[#44403c] text-center">
            <span
              aria-hidden="true"
              className="inline-block w-1.5 h-1.5 bg-[#b45309] rounded-none align-middle mr-2"
            />
            Attrapez et faites glisser n&apos;importe quelle photo pour la
            déplacer
          </p>

          {ctaEnabled && (
            <div className="mt-1 sm:mt-2 w-full sm:w-auto flex justify-center">
              <Button
                asChild
                size="lg"
                variant="terracotta"
                className="group w-full max-w-[292px] sm:w-auto sm:max-w-none"
              >
                <VitrineCtaLink
                  href={buttonLink}
                  whatsappPhone={hotel.whatsappPhone}
                  whatsappMessage={cta.floatingWhatsApp.message}
                  className="inline-flex items-center justify-center gap-2"
                >
                  <span>{buttonText}</span>
                  <ArrowUpRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </VitrineCtaLink>
              </Button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export const Photo = ({
  src,
  alt,
  className,
  direction = "left",
  baseRotate = 0,
  baseZIndex = 1,
  width,
  height,
  title,
  caption,
}: {
  src: string;
  alt: string;
  className?: string;
  direction?: Direction;
  baseRotate?: number;
  baseZIndex?: number;
  width: number;
  height: number;
  title?: string;
  caption?: string;
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const quickXRef = useRef<gsap.QuickToFunc | null>(null);
  const quickYRef = useRef<gsap.QuickToFunc | null>(null);
  const dragStateRef = useRef({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    originX: 0,
    originY: 0,
    currX: 0,
    currY: 0,
  });

  useIsoLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    gsap.set(el, {
      rotate: baseRotate,
      scale: 1,
      x: 0,
      y: 0,
      force3D: true,
    });
    quickXRef.current = gsap.quickTo(el, "x", {
      duration: 0.14,
      ease: "power3.out",
    });
    quickYRef.current = gsap.quickTo(el, "y", {
      duration: 0.14,
      ease: "power3.out",
    });
  }, [baseRotate]);

  const setSlotZ = (elevated: boolean) => {
    const slot = cardRef.current?.parentElement;
    if (slot) {
      slot.style.zIndex = elevated ? "9999" : String(baseZIndex);
    }
  };

  const handleMouseEnter = () => {
    const el = cardRef.current;
    if (!el || dragStateRef.current.active) return;
    setSlotZ(true);
    gsap.to(el, {
      scale: 1.08,
      rotate: 2 * (direction === "left" ? -1 : 1),
      duration: 0.35,
      ease: "power2.out",
      overwrite: "auto",
      force3D: true,
    });
  };

  const handleMouseLeave = () => {
    const el = cardRef.current;
    if (!el || dragStateRef.current.active) return;
    setSlotZ(false);
    gsap.to(el, {
      scale: 1,
      rotate: baseRotate,
      duration: 0.4,
      ease: "power2.out",
      overwrite: "auto",
      force3D: true,
    });
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const el = cardRef.current;
    if (!el) return;

    e.preventDefault();
    el.setPointerCapture(e.pointerId);

    const ds = dragStateRef.current;
    ds.active = true;
    ds.pointerId = e.pointerId;
    ds.startX = e.clientX;
    ds.startY = e.clientY;
    ds.originX = ds.currX;
    ds.originY = ds.currY;

    setSlotZ(true);
    gsap.to(el, {
      scale: 1.13,
      duration: 0.2,
      ease: "power2.out",
      overwrite: "auto",
      force3D: true,
    });
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const ds = dragStateRef.current;
    const el = cardRef.current;
    if (!ds.active || !el || ds.pointerId !== e.pointerId) return;

    const rawX = ds.originX + (e.clientX - ds.startX);
    const rawY = ds.originY + (e.clientY - ds.startY);
    const nextX = rubberBand(rawX, DRAG_BOUNDS.minX, DRAG_BOUNDS.maxX);
    const nextY = rubberBand(rawY, DRAG_BOUNDS.minY, DRAG_BOUNDS.maxY);

    ds.currX = nextX;
    ds.currY = nextY;
    if (quickXRef.current && quickYRef.current) {
      quickXRef.current(nextX);
      quickYRef.current(nextY);
    } else {
      gsap.set(el, { x: nextX, y: nextY, force3D: true });
    }
  };

  const handlePointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    const ds = dragStateRef.current;
    const el = cardRef.current;
    if (!ds.active || !el || ds.pointerId !== e.pointerId) return;

    ds.active = false;
    ds.pointerId = -1;
    if (el.hasPointerCapture(e.pointerId)) {
      el.releasePointerCapture(e.pointerId);
    }

    const clampedX = Math.max(
      DRAG_BOUNDS.minX,
      Math.min(DRAG_BOUNDS.maxX, ds.currX),
    );
    const clampedY = Math.max(
      DRAG_BOUNDS.minY,
      Math.min(DRAG_BOUNDS.maxY, ds.currY),
    );
    ds.currX = clampedX;
    ds.currY = clampedY;

    const stillHovered = el.matches(":hover");
    setSlotZ(stillHovered);
    gsap.to(el, {
      x: clampedX,
      y: clampedY,
      scale: stillHovered ? 1.08 : 1,
      rotate: stillHovered ? 2 * (direction === "left" ? -1 : 1) : baseRotate,
      duration: 0.45,
      ease: "back.out(1.6)",
      overwrite: "auto",
      force3D: true,
    });
  };

  return (
    <div
      ref={cardRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      style={{
        width,
        height,
        perspective: 400,
        WebkitTouchCallout: "none",
        WebkitUserSelect: "none",
        userSelect: "none",
        touchAction: "none",
      }}
      className={cn(
        className,
        "relative mx-auto shrink-0 cursor-grab active:cursor-grabbing group select-none will-change-transform",
      )}
      draggable={false}
      tabIndex={0}
    >
      <div className="relative h-full w-full overflow-hidden rounded-none shadow-[0_15px_40px_rgba(0,0,0,0.22)] border-4 border-white bg-stone-900 [contain:layout_style]">
        <img
          className="absolute inset-0 h-full w-full object-cover rounded-none"
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          draggable={false}
        />

        {/* Voile et légende au bas de la photo */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent pointer-events-none opacity-90 group-hover:opacity-100 transition-opacity duration-300" />
        <div className="absolute bottom-2.5 left-2.5 right-2.5 pointer-events-none text-left">
          {title && (
            <span className="text-xs font-serif text-white font-medium block leading-tight line-clamp-1">
              {title}
            </span>
          )}
          {caption && (
            <span className="text-xs font-sans text-stone-200 block line-clamp-1 mt-0.5">
              {caption}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default PhotoGallery;
