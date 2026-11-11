"use client";

import { forwardRef, useState, useEffect, type Ref } from "react";
import { motion, useMotionValue } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ArrowUpRight } from "lucide-react";

export interface PhotoGalleryProps {
  animationDelay?: number;
  kicker?: string;
  title?: string;
  highlightWord?: string;
  description?: string;
  buttonText?: string;
  buttonLink?: string;
}

export const PhotoGallery = ({
  animationDelay = 0.3,
  kicker = "L'ART DE VIVRE SAHÉLIEN • GALERIE VIVANTE",
  title = "L'Expérience",
  highlightWord = "Lwili",
  description = "Une immersion visuelle au cœur de notre oasis ouagalaise. Manipulez et faites glisser librement les clichés pour explorer l'intimité de nos espaces.",
  buttonText = "Réserver votre Séjour",
  buttonLink = "/reservation",
}: PhotoGalleryProps) => {
  const [isVisible, setIsVisible] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const visibilityTimer = setTimeout(() => {
      setIsVisible(true);
    }, animationDelay * 1000);

    const animationTimer = setTimeout(
      () => {
        setIsLoaded(true);
      },
      (animationDelay + 0.4) * 1000
    );

    return () => {
      clearTimeout(visibilityTimer);
      clearTimeout(animationTimer);
    };
  }, [animationDelay]);

  const containerVariants = {
    hidden: { opacity: 1 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.15,
        delayChildren: 0.1,
      },
    },
  };

  const photoVariants = {
    hidden: () => ({
      x: 0,
      y: 0,
      rotate: 0,
      scale: 1,
    }),
    visible: (custom: { x: string; y: string; order: number }) => ({
      x: custom.x,
      y: custom.y,
      rotate: 0,
      scale: 1,
      transition: {
        type: "spring" as const,
        stiffness: 70,
        damping: 12,
        mass: 1,
        delay: custom.order * 0.12,
      },
    }),
  };

  // 5 photos emblématiques de l'Hôtel Lwili
  const photos = [
    {
      id: 1,
      order: 0,
      x: "-320px",
      y: "15px",
      zIndex: 50,
      direction: "left" as Direction,
      src: "/images/gm_09_architecture_traditionnelle.jpg",
      title: "Bungalows Soudano-Sahéliens",
      caption: "Architecture de terre crue et toits de chaume",
    },
    {
      id: 2,
      order: 1,
      x: "-160px",
      y: "32px",
      zIndex: 40,
      direction: "left" as Direction,
      src: "/images/gm_02_jardin_patio_ombre.jpg",
      title: "Jardin Patio & Bougainvilliers",
      caption: "Oasis de fraîcheur sous la canopée",
    },
    {
      id: 3,
      order: 2,
      x: "0px",
      y: "8px",
      zIndex: 30,
      direction: "right" as Direction,
      src: "/images/gm_04_entree_chambre_poterie.jpg",
      title: "Poteries & Chambres de Charme",
      caption: "Artisanat et quiétude feutrée",
    },
    {
      id: 4,
      order: 3,
      x: "160px",
      y: "22px",
      zIndex: 20,
      direction: "right" as Direction,
      src: "/images/gm_01_terrasse_panoramique.jpg",
      title: "Rooftop au Crépuscule",
      caption: "Vue panoramique sur les couchers de soleil dorés",
    },
    {
      id: 5,
      order: 4,
      x: "320px",
      y: "44px",
      zIndex: 10,
      direction: "left" as Direction,
      src: "/images/gm_05_artisanat_meuble_bois.jpg",
      title: "Galerie d'Art & Bronzes",
      caption: "Sculptures à la cire perdue et portes Dogon",
    },
  ];

  return (
    <section className="py-24 sm:py-32 relative bg-[#faf8f5] text-[#181513] border-t border-stone-200 overflow-hidden select-none">
      {/* Grille de fond subtile */}
      <div
        aria-hidden
        className="absolute inset-0 max-md:hidden top-[120px] -z-10 h-[360px] w-full bg-transparent bg-[linear-gradient(to_right,#b45309_1px,transparent_1px),linear-gradient(to_bottom,#b45309_1px,transparent_1px)] bg-[size:3rem_3rem] opacity-10 [mask-image:radial-gradient(ellipse_80%_50%_at_50%_0%,#000_70%,transparent_110%)]"
      />

      <div className="max-w-7xl mx-auto px-6 text-center">
        {/* Kicker */}
        <p className="my-2 text-xs font-mono uppercase tracking-[0.22em] text-[#b45309] font-medium">
          {kicker}
        </p>

        {/* Grand Titre */}
        <h2 className="z-20 mx-auto max-w-3xl font-serif py-3 text-center text-3xl sm:text-5xl md:text-6xl text-[#181513] font-normal tracking-tight">
          {title} <span className="text-[#b45309] italic font-normal">{highlightWord}</span>
        </h2>

        {/* Descriptif */}
        <p className="max-w-xl mx-auto text-stone-600 text-sm sm:text-base font-light mb-10 leading-relaxed">
          {description}
        </p>

        {/* Espace Interactif des Photos Dépliées */}
        <div className="relative mb-12 h-[340px] sm:h-[380px] w-full flex items-center justify-center">
          <motion.div
            className="relative mx-auto flex w-full max-w-7xl justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: isVisible ? 1 : 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
          >
            <motion.div
              className="relative flex w-full justify-center"
              variants={containerVariants}
              initial="hidden"
              animate={isLoaded ? "visible" : "hidden"}
            >
              <div className="relative h-[240px] w-[240px]">
                {/* Rendu des photos en ordre inversé pour la pile z-index */}
                {[...photos].reverse().map((photo) => (
                  <motion.div
                    key={photo.id}
                    className="absolute left-0 top-0"
                    style={{ zIndex: photo.zIndex }}
                    variants={photoVariants}
                    custom={{
                      x: photo.x,
                      y: photo.y,
                      order: photo.order,
                    }}
                  >
                    <Photo
                      width={240}
                      height={240}
                      src={photo.src}
                      alt={photo.title}
                      title={photo.title}
                      caption={photo.caption}
                      direction={photo.direction}
                    />
                  </motion.div>
                ))}
              </div>
            </motion.div>
          </motion.div>
        </div>

        {/* Légende interactive & Bouton d'action */}
        <div className="flex flex-col items-center gap-4">
          <span className="text-xs font-mono text-stone-500 flex items-center gap-2">
            <span className="w-1.5 h-1.5 bg-[#b45309] rounded-none inline-block"></span>
            Attrapez et faites glisser n'importe quelle photo pour la déplacer
          </span>

          <div className="mt-2">
            <Button asChild size="lg">
              <a href={buttonLink} className="inline-flex items-center gap-2">
                <span>{buttonText}</span>
                <ArrowUpRight className="w-4 h-4" />
              </a>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
};

function getRandomNumberInRange(min: number, max: number): number {
  if (min >= max) {
    throw new Error("Min value should be less than max value");
  }
  return Math.random() * (max - min) + min;
}

interface PhotoImgProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  fill?: boolean;
}

const MotionImage = motion(
  forwardRef<HTMLImageElement, PhotoImgProps>(function MotionImage(
    { fill, className, alt = "", ...props },
    ref: Ref<HTMLImageElement>
  ) {
    return (
      <img
        ref={ref}
        alt={alt}
        className={cn(fill && "absolute inset-0 h-full w-full object-cover", className)}
        {...props}
      />
    );
  })
);

type Direction = "left" | "right";

export const Photo = ({
  src,
  alt,
  className,
  direction,
  width,
  height,
  title,
  caption,
  ...props
}: {
  src: string;
  alt: string;
  className?: string;
  direction?: Direction;
  width: number;
  height: number;
  title?: string;
  caption?: string;
}) => {
  const [rotation, setRotation] = useState<number>(0);
  const x = useMotionValue(200);
  const y = useMotionValue(200);

  useEffect(() => {
    const randomRotation =
      getRandomNumberInRange(1, 4) * (direction === "left" ? -1 : 1);
    setRotation(randomRotation);
  }, [direction]);

  function handleMouse(event: {
    currentTarget: { getBoundingClientRect: () => DOMRect };
    clientX: number;
    clientY: number;
  }) {
    const rect = event.currentTarget.getBoundingClientRect();
    x.set(event.clientX - rect.left);
    y.set(event.clientY - rect.top);
  }

  const resetMouse = () => {
    x.set(200);
    y.set(200);
  };

  return (
    <motion.div
      drag
      dragConstraints={{ left: -100, right: 100, top: -60, bottom: 60 }}
      whileTap={{ scale: 1.15, zIndex: 9999 }}
      whileHover={{
        scale: 1.08,
        rotateZ: 2 * (direction === "left" ? -1 : 1),
        zIndex: 9999,
      }}
      whileDrag={{
        scale: 1.12,
        zIndex: 9999,
      }}
      initial={{ rotate: 0 }}
      animate={{ rotate: rotation }}
      style={{
        width,
        height,
        perspective: 400,
        transform: `rotate(0deg) rotateX(0deg) rotateY(0deg)`,
        zIndex: 1,
        WebkitTouchCallout: "none",
        WebkitUserSelect: "none",
        userSelect: "none",
        touchAction: "none",
      }}
      className={cn(
        className,
        "relative mx-auto shrink-0 cursor-grab active:cursor-grabbing group select-none"
      )}
      onMouseMove={handleMouse}
      onMouseLeave={resetMouse}
      draggable={false}
      tabIndex={0}
    >
      <div className="relative h-full w-full overflow-hidden rounded-none shadow-[0_15px_40px_rgba(0,0,0,0.2)] border-4 border-white bg-stone-900 transition-all duration-300 group-hover:shadow-[0_20px_50px_rgba(0,0,0,0.3)]">
        <MotionImage
          className="object-cover rounded-none w-full h-full"
          fill
          src={src}
          alt={alt}
          {...props}
          draggable={false}
        />

        {/* Voile et légende au bas de la photo */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent pointer-events-none opacity-90 group-hover:opacity-100 transition-opacity" />
        <div className="absolute bottom-2.5 left-2.5 right-2.5 pointer-events-none text-left">
          {title && (
            <span className="text-[11px] font-serif text-white font-medium block leading-tight line-clamp-1">
              {title}
            </span>
          )}
          {caption && (
            <span className="text-[9px] font-mono text-stone-300 block line-clamp-1 mt-0.5 opacity-80">
              {caption}
            </span>
          )}
        </div>
      </div>
    </motion.div>
  );
};

export default PhotoGallery;
