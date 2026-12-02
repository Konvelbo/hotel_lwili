"use client";

import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { VitrineCtaLink } from "@/components/common/VitrineCtaLink";
import { usePublicVitrineConfig } from "@/lib/use-public-vitrine-config";
import {
  Carousel,
  type CarouselApi,
  CarouselContent,
  CarouselItem,
} from "@/components/ui/carousel";
import {
  defaultRoomHighlights,
  defaultHeritageRooms,
} from "@/components/ui/carousel-cards";
import { RoomCardPhotoSlideshow } from "@/components/ui/room-auto-photo-carousel";
import { usePublicRoomStatus } from "@/lib/booking/use-public-room-status";
import { formatXof } from "@/lib/booking/pricing";
import { predecodeImagesIdle } from "@/lib/imagePredecode";
import { cn } from "@/lib/utils";

export interface Gallery4Item {
  id: string;
  roomId?: string;
  reservationRoomId?: string;
  title: string;
  description: string;
  href?: string;
  image: string;
  photos?: string[];
  badge?: string;
  priceLabel?: string;
  unit?: string;
  availabilityStatus?: "available" | "limited" | "taken";
}

export interface Gallery4Props {
  kicker?: string;
  title?: string;
  description?: string;
  items?: Gallery4Item[];
  autoScrollIntervalMs?: number;
}

const DEFAULT_ROOMS_GALLERY: Gallery4Item[] = [
  ...defaultRoomHighlights,
  defaultHeritageRooms[0], // Chambre Charme Faso Dan Fani
  defaultHeritageRooms[1], // Chambre Double Twin Confort
].map((room) => ({
  id: room.id,
  roomId: room.id,
  reservationRoomId: room.reservationRoomId,
  title: room.title,
  description:
    room.description ||
    `${room.location}${room.date ? ` — ${room.date}` : ""}`,
  image: room.image,
  badge: room.badge,
  priceLabel: room.priceLabel,
  unit: room.unit,
}));

const Gallery4 = ({
  title = "Nos Chambres, Suites & Bungalows",
  description = "Découvrez nos pavillons circulaires en terre cuite, toitures en chaume et chambres parées de Faso Dan Fani. Faites glisser avec votre curseur ou cliquez sur une chambre pour ouvrir sa fiche complète et réserver.",
  items = DEFAULT_ROOMS_GALLERY,
  autoScrollIntervalMs = 3400,
}: Gallery4Props) => {
  const navigate = useNavigate();
  const { hotel, cta } = usePublicVitrineConfig();
  const { publishedStatuses } = usePublicRoomStatus();

  const liveItems = useMemo(() => {
    if (publishedStatuses.length === 0) return items;

    return publishedStatuses.map((live): Gallery4Item => {
      const photos =
        live.photoUrls && live.photoUrls.length > 0
          ? live.photoUrls
          : live.coverImageUrl
            ? [live.coverImageUrl]
            : ["/images/hero_slide_01.webp"];
      return {
        id: live.slug,
        roomId: live.slug,
        reservationRoomId: live.slug,
        title: live.nameFr,
        description:
          live.descriptionFr ||
          live.rulesFr ||
          "Résidence Hôtel Lwili · Ouagadougou",
        image: live.coverImageUrl || photos[0] || "/images/hero_slide_01.webp",
        photos,
        priceLabel: formatXof(live.basePriceXof),
        unit: "/ nuit",
        availabilityStatus:
          live.availabilityStatus === "hidden"
            ? undefined
            : live.availabilityStatus,
        badge:
          live.availabilityStatus === "taken"
            ? "Déjà prise"
            : live.availabilityStatus === "limited"
              ? "Dernière libre"
              : live.floor || "Disponible",
      };
    });
  }, [items, publishedStatuses]);
  const sectionRef = useRef<HTMLElement>(null);
  const [carouselApi, setCarouselApi] = useState<CarouselApi>();
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [hasRevealed, setHasRevealed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const isHoveredRef = useRef(false);
  const isPointerDownRef = useRef(false);
  const isInViewRef = useRef(false);
  const dragStartRef = useRef<{ x: number; y: number; moved: boolean }>({
    x: 0,
    y: 0,
    moved: false,
  });

  // Pré-décode les visuels du carrousel à temps mort pour éviter tout gel au scroll
  useEffect(() => {
    predecodeImagesIdle(
      liveItems.map((it) => it.image),
      900,
    );
  }, [liveItems]);

  // 1. Suivi visibilité + apparition au scroll (100% IntersectionObserver, zéro getBoundingClientRect au scroll)
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const isVisible = entries.some((entry) => entry.isIntersecting);
        isInViewRef.current = isVisible;
        if (isVisible) {
          setHasRevealed(true);
        }
      },
      { threshold: 0.05, rootMargin: "80px 0px 80px 0px" },
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
    };
  }, []);

  // 2. Synchronisation Embla Carousel (sélection + état pointer grab)
  useEffect(() => {
    if (!carouselApi) {
      return;
    }
    const updateSelection = () => {
      setCanScrollPrev(carouselApi.canScrollPrev());
      setCanScrollNext(carouselApi.canScrollNext());
      setCurrentSlide(carouselApi.selectedScrollSnap());
    };
    const onPointerDown = () => {
      isPointerDownRef.current = true;
      setIsDragging(true);
    };
    const onPointerUp = () => {
      isPointerDownRef.current = false;
      setIsDragging(false);
    };

    updateSelection();
    carouselApi.on("select", updateSelection);
    carouselApi.on("reInit", updateSelection);
    carouselApi.on("pointerDown", onPointerDown);
    carouselApi.on("pointerUp", onPointerUp);

    return () => {
      carouselApi.off("select", updateSelection);
      carouselApi.off("reInit", updateSelection);
      carouselApi.off("pointerDown", onPointerDown);
      carouselApi.off("pointerUp", onPointerUp);
    };
  }, [carouselApi]);

  // 3. Défilement automatique fluide (mis en pause hors-écran, onglet caché, survol ou glissement souris)
  useEffect(() => {
    if (!carouselApi || !hasRevealed || autoScrollIntervalMs <= 0) {
      return;
    }

    const intervalId = window.setInterval(() => {
      if (
        !isInViewRef.current ||
        document.hidden ||
        isHoveredRef.current ||
        isPointerDownRef.current
      ) {
        return;
      }
      carouselApi.scrollNext();
    }, autoScrollIntervalMs);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [carouselApi, hasRevealed, autoScrollIntervalMs]);

  const handleCardPointerDown = (e: React.PointerEvent) => {
    dragStartRef.current = { x: e.clientX, y: e.clientY, moved: false };
    const handleMove = (ev: PointerEvent) => {
      const dx = Math.abs(ev.clientX - dragStartRef.current.x);
      const dy = Math.abs(ev.clientY - dragStartRef.current.y);
      if (dx > 6 || dy > 6) {
        dragStartRef.current.moved = true;
      }
    };
    const handleUp = () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
    };
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
  };

  const handleCardClick = (e: React.MouseEvent, item: Gallery4Item) => {
    e.preventDefault();
    if (dragStartRef.current.moved) {
      return;
    }
    const targetRoomId = item.roomId || item.id;
    navigate({
      to: "/chambres",
      search: { chambre: targetRoomId },
    });
  };

  return (
    <section
      ref={sectionRef}
      data-gallery4-section="true"
      className="relative z-20 w-full overflow-hidden border-t border-stone-200 bg-white py-24 sm:py-28 text-[#181513] [contain:layout_style]"
    >
      {/* En-tête avec animation d'apparition progressive au scroll */}
      <div className="mx-auto max-w-7xl px-6 sm:px-12">
        <div className="mb-10 flex flex-col gap-6 md:mb-14 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-3">
            <h2 className="font-serif text-3xl font-normal tracking-[-0.015em] text-[#181513] text-balance sm:text-4xl lg:text-5xl">
              {title}
            </h2>
            <p className="max-w-[60ch] font-sans text-sm font-normal leading-relaxed text-[#57534e] sm:text-base">
              {description}
            </p>
          </div>

          <div className="flex flex-wrap shrink-0 items-center gap-2.5">
            {cta.homeGalleryRooms.enabled && (
              <Button asChild variant="outline" className="group h-11 rounded-none">
                <VitrineCtaLink
                  href={cta.homeGalleryRooms.href}
                  whatsappPhone={hotel.whatsappPhone}
                  whatsappMessage={cta.floatingWhatsApp.message}
                  className="inline-flex items-center gap-2"
                >
                  <span>{cta.homeGalleryRooms.label}</span>
                  <ArrowUpRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </VitrineCtaLink>
              </Button>
            )}
            <Button
              size="icon"
              variant="outline"
              type="button"
              onClick={() => carouselApi?.scrollPrev()}
              disabled={!canScrollPrev}
              aria-label="Chambre précédente"
              className="h-11 w-11 rounded-none border-stone-300 bg-white text-[#181513] hover:border-[#181513] hover:bg-[#181513] hover:text-white disabled:pointer-events-auto"
            >
              <ArrowLeft className="size-4" />
            </Button>
            <Button
              size="icon"
              variant="outline"
              type="button"
              onClick={() => carouselApi?.scrollNext()}
              disabled={!canScrollNext}
              aria-label="Chambre suivante"
              className="h-11 w-11 rounded-none border-stone-300 bg-white text-[#181513] hover:border-[#181513] hover:bg-[#181513] hover:text-white disabled:pointer-events-auto"
            >
              <ArrowRight className="size-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Carrousel aligné à gauche avec le titre et plein cadre à droite — pause auto-scroll uniquement au survol des cartes */}
      <div
        className={cn(
          "w-full select-none pl-6 sm:pl-12 lg:pl-[max(3rem,calc(50vw-37rem))]",
          isDragging ? "cursor-grabbing" : "cursor-grab",
        )}
        onMouseEnter={() => {
          isHoveredRef.current = true;
        }}
        onMouseLeave={() => {
          isHoveredRef.current = false;
        }}
      >
        <Carousel
          setApi={setCarouselApi}
          opts={{
            loop: true,
            align: "start",
            dragFree: true,
            duration: 36,
          }}
        >
          <CarouselContent className="-ml-4">
            {liveItems.map((item, index) => {
              const isTaken = item.availabilityStatus === "taken";
              return (
              <CarouselItem
                key={item.id}
                className="basis-[82%] pl-4 sm:basis-[56%] md:basis-[44%] lg:basis-[34%] xl:basis-[29%] max-w-[400px]"
              >
                <div
                  className={cn(
                    "transition-transform duration-400 ease-out",
                    hasRevealed ? "translate-y-0" : "translate-y-4",
                  )}
                  style={{
                    transitionDelay: hasRevealed
                      ? `${Math.min(index, 4) * 45}ms`
                      : "0ms",
                  }}
                >
                  <a
                    href={`/chambres?chambre=${encodeURIComponent(item.roomId || item.id)}`}
                    onPointerDown={handleCardPointerDown}
                    onClick={(e) => handleCardClick(e, item)}
                    draggable={false}
                    className="group block rounded-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#b45309] focus-visible:ring-offset-2"
                  >
                    <div
                      className={cn(
                        "relative h-[440px] sm:h-[470px] w-full overflow-hidden rounded-none border bg-stone-900 shadow-md transition-colors duration-300 group-hover:border-[#b45309]/50 [contain:layout_style]",
                        isTaken ? "border-rose-800/50" : "border-stone-200",
                      )}
                    >
                      <div className="absolute inset-0">
                        <RoomCardPhotoSlideshow
                          alt={item.title}
                          imageClassName={cn(
                            "object-center group-hover:scale-105",
                            isTaken && "grayscale-[35%] brightness-[0.85]",
                          )}
                          intervalMs={5200}
                          paused={isDragging}
                          photos={
                            item.photos && item.photos.length > 0
                              ? item.photos
                              : [item.image]
                          }
                          showIndicators={false}
                          staggerDelayMs={(index % 4) * 650}
                          transitionMs={1100}
                        />
                      </div>

                      {/* Dégradé sombre chaud garantissant une lisibilité optimale du texte */}
                      <div className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-t from-[#12100e]/95 via-[#12100e]/45 to-black/20" />

                      {/* Badges haut de carte (0px border-radius) */}
                      <div className="absolute inset-x-0 top-0 z-[3] flex items-start justify-between p-4 sm:p-5">
                        {item.badge ? (
                          <span
                            className={cn(
                              "inline-block rounded-none border px-3 py-1 font-sans text-xs font-semibold uppercase tracking-[0.1em]",
                              isTaken
                                ? "border-rose-950 bg-rose-900 text-white"
                                : "border-white/25 bg-[#141210]/90 text-amber-300",
                            )}
                          >
                            {item.badge}
                          </span>
                        ) : (
                          <span />
                        )}

                        {item.priceLabel && (
                          <span className="inline-block rounded-none border border-white/20 bg-white/95 px-3 py-1 font-sans text-xs font-semibold tabular-nums text-[#181513]">
                            {item.priceLabel}
                            {item.unit && (
                              <span className="font-normal text-stone-600">
                                {" "}
                                {item.unit}
                              </span>
                            )}
                          </span>
                        )}
                      </div>

                      {/* Texte & action en bas de carte */}
                      <div className="absolute inset-x-0 bottom-0 z-[3] flex flex-col items-start p-6 text-white sm:p-7">
                        <h3 className="mb-2 font-serif text-xl font-normal leading-snug tracking-[-0.01em] text-white sm:text-2xl">
                          {item.title}
                        </h3>
                        <p className="mb-6 line-clamp-2 font-sans text-xs font-light leading-relaxed text-stone-200/90 sm:text-sm">
                          {item.description}
                        </p>
                        <div
                          className={cn(
                            "inline-flex items-center font-sans text-xs font-medium uppercase tracking-[0.12em] transition-colors group-hover:text-white",
                            isTaken ? "text-rose-300" : "text-amber-300",
                          )}
                        >
                          <span>
                            {isTaken
                              ? "Déjà prise · Voir d’autres dates"
                              : "Découvrir & réserver"}
                          </span>
                          <ArrowRight className="ml-2 size-4 transition-transform duration-200 group-hover:translate-x-1.5" />
                        </div>
                      </div>
                    </div>
                  </a>
                </div>
              </CarouselItem>
              );
            })}
          </CarouselContent>
        </Carousel>
      </div>

      {/* Indicateurs de navigation rectangulaires (0px) + indication curseur */}
      <div className="mx-auto mt-8 flex max-w-7xl flex-col items-center justify-between gap-4 px-6 sm:flex-row sm:px-12">
        <div className="flex items-center gap-2">
          {liveItems.map((item, index) => (
            <button
              key={item.id}
              type="button"
              className={cn(
                "h-1.5 cursor-pointer rounded-none transition-[width,background-color] duration-300",
                currentSlide === index
                  ? "w-8 bg-[#b45309]"
                  : "w-3 bg-stone-300 hover:bg-stone-500",
              )}
              onClick={() => carouselApi?.scrollTo(index)}
              aria-label={`Aller à la chambre ${index + 1} : ${item.title}`}
            />
          ))}
        </div>
        <span className="font-sans text-xs text-stone-600">
          Glissez avec votre curseur ou cliquez sur une chambre pour réserver
        </span>
      </div>
    </section>
  );
};

export { Gallery4 };
export default Gallery4;
