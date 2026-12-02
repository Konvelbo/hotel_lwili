"use client";

import { useEffect, useLayoutEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import gsap from "gsap";
import { predecodeImagesIdle } from "@/lib/imagePredecode";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { VitrineCtaLink } from "@/components/common/VitrineCtaLink";
import { usePublicVitrineConfig } from "@/lib/use-public-vitrine-config";
import { ArrowUpRight } from "lucide-react";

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

  // Dépliage soyeux GSAP synchronisé sur le ticker unique (60–120 FPS GPU pur)
  useIsoLayoutEffect(() => {
    predecodeImagesIdle(
      PHOTOS.map((p) => p.src),
      1300,
    );
    const el = sectionRef.current;
    if (!el) return;

    const slots = slotRefs.current.filter(Boolean) as HTMLDivElement[];
    gsap.set(slots, { x: 0, y: 0, force3D: true });

    let fanTl: gsap.core.Timeline | null = null;
    const playFanOut = () => {
      if (fanTl) return;
      fanTl = gsap.timeline({ delay: Math.min(animationDelay, 0.08) });
      REVERSED_PHOTOS.forEach((photo, idx) => {
        const slot = slotRefs.current[idx];
        if (!slot) return;
        fanTl!.to(
          slot,
          {
            x: photo.x,
            y: photo.y,
            duration: 0.72,
            ease: "expo.out",
            force3D: true,
          },
          0.03 + photo.order * 0.055,
        );
      });
    };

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
      observer.disconnect();
      fanTl?.kill();
    };
  }, [animationDelay]);

  return (
    <section
      id={id}
      ref={sectionRef}
      className="py-24 sm:py-32 relative bg-[#faf8f5] text-[#181513] border-t border-stone-200 overflow-hidden select-none scroll-mt-20 [contain:layout_style]"
    >
      {/* Grille de fond subtile */}
      <div
        aria-hidden
        className="absolute inset-0 max-md:hidden top-[120px] -z-10 h-[360px] w-full bg-transparent bg-[linear-gradient(to_right,#b45309_1px,transparent_1px),linear-gradient(to_bottom,#b45309_1px,transparent_1px)] bg-[size:3rem_3rem] opacity-10 [mask-image:radial-gradient(ellipse_80%_50%_at_50%_0%,#000_70%,transparent_110%)]"
      />

      <div className="max-w-7xl mx-auto px-6 text-center">
        {/* Grand Titre */}
        <h2 className="z-20 mx-auto max-w-3xl font-serif py-3 text-center text-3xl sm:text-5xl md:text-6xl text-[#181513] font-normal tracking-tight">
          {title}{" "}
          <span className="text-[#b45309] font-normal">{highlightWord}</span>
        </h2>

        {/* Descriptif */}
        <p className="max-w-[58ch] mx-auto text-stone-600 text-sm sm:text-base font-normal mb-10 leading-relaxed">
          {description}
        </p>

        {/* Espace Interactif des Photos Dépliées */}
        <div className="relative mb-12 h-[340px] sm:h-[380px] w-full flex items-center justify-center">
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
          <span className="text-xs font-sans text-stone-600 flex items-center gap-2">
            <span className="w-1.5 h-1.5 bg-[#b45309] rounded-none inline-block"></span>
            Attrapez et faites glisser n'importe quelle photo pour la déplacer
          </span>

          {ctaEnabled && (
            <div className="mt-2">
              <Button asChild size="lg" variant="terracotta" className="group">
                <VitrineCtaLink
                  href={buttonLink}
                  whatsappPhone={hotel.whatsappPhone}
                  whatsappMessage={cta.floatingWhatsApp.message}
                  className="inline-flex items-center gap-2"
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
