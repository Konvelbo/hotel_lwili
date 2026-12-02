"use client";

/**
 * @author: @dorianbaffier (adapté pour Résidence Hôtel Lwili — 0px border-radius strict)
 * @description: Carousel Cards pour la présentation des chambres, suites et prestations
 * @version: 1.0.0
 * @license: MIT
 */

import { ChevronLeft, ChevronRight, Heart, Star } from "lucide-react";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { RoomCardPhotoSlideshow } from "@/components/ui/room-auto-photo-carousel";
import { cn } from "@/lib/utils";

export interface ExperienceItem {
  id: string;
  title: string;
  image: string;
  photos?: string[];
  location: string;
  price?: number;
  priceLabel?: string;
  originalPrice?: number;
  originalPriceLabel?: string;
  eventBadge?: string;
  priceEur?: string;
  currency?: string;
  unit?: string;
  rating?: number;
  reviewCount?: number;
  badge?: string;
  date?: string;
  description?: string;
  features?: string[];
  capacity?: string;
  reservationRoomId?: string;
  availabilityStatus?: "available" | "limited" | "taken";
  availableCount?: number;
}

export interface ExperienceGridProps {
  title: string;
  subtitle?: string;
  items: ExperienceItem[];
  onSelectItem?: (item: ExperienceItem) => void;
  favorites?: Set<string>;
  onToggleFavorite?: (id: string) => void;
  showAllLabel?: string;
  collapseLabel?: string;
  /** Active le défilement automatique fluide des chambres (glisse ~1,2 s) */
  autoScroll?: boolean;
  /** Met en pause le défilement automatique (ex. modale ouverte) */
  autoScrollPaused?: boolean;
}

export const defaultRoomHighlights: ExperienceItem[] = [
  {
    id: "suite-prestige-1",
    title: "Suite Prestige Traditionnelle",
    image: "/images/optimized/rooms/suite-prestige.webp",
    location: "Bungalow Rond Supérieur • Vue Jardin",
    price: 45000,
    priceLabel: "45 000 FCFA",
    priceEur: "≈ 68 €",
    unit: "/ nuit",
    rating: 4.97,
    reviewCount: 64,
    badge: "Signature",
    date: "Petit-déjeuner inclus • Lit King Size",
    capacity: "2 voyageurs • 42 m² • Terrasse privative",
    description:
      "Grande chambre circulaire aux murs en briques de terre cuite, grand lit double avec voilages, tête de lit sculptée main et salle de bain privative avec douche à l’italienne.",
    features: [
      "Lit King Size",
      "Climatisation silencieuse",
      "Wi-Fi Fibre",
      "Douche à l'italienne",
      "Petit-déjeuner inclus",
      "Terrasse ombragée",
    ],
    reservationRoomId: "suite-prestige",
  },
  {
    id: "bungalow-rond-chaume",
    title: "Bungalow Rond Toit de Chaume",
    image: "/images/optimized/rooms/bungalow-chaume.webp",
    location: "Pavillon Indépendant • Quartier Dapoya",
    price: 48000,
    priceLabel: "48 000 FCFA",
    priceEur: "≈ 73 €",
    unit: "/ nuit",
    rating: 4.98,
    reviewCount: 52,
    badge: "Original Lwili",
    date: "Architecture bioclimatique • Fraîcheur naturelle",
    capacity: "2 voyageurs • 38 m² • Jardin tropical",
    description:
      "Pavillon individuel circulaire coiffé d'un haut toit de chaume conique tressé offrant une ventilation naturelle exceptionnelle et un calme acoustique absolu au milieu des palmiers.",
    features: [
      "Pavillon indépendant",
      "Toit de chaume conique",
      "Briques de terre cuite",
      "Climatisation Split",
      "Wi-Fi Fibre",
      "Petit-déjeuner sous paillote",
    ],
    reservationRoomId: "bungalow-chaume",
  },
  {
    id: "bungalow-briques-rouges",
    title: "Bungalow Confort Briques Rouges",
    image: "/images/optimized/rooms/bungalow-briques.webp",
    location: "Bungalow Briques Apparentes • Patio",
    price: 38000,
    priceLabel: "38 000 FCFA",
    priceEur: "≈ 58 €",
    unit: "/ nuit",
    rating: 4.92,
    reviewCount: 47,
    badge: "Disponible",
    date: "Mobilier en bois de rônier • Bureau",
    capacity: "2 voyageurs • 32 m² • Vue patio",
    description:
      "Chambre spacieuse mariant la fraîcheur naturelle des briques sahéliennes apparentes et un mobilier exclusif en bois de rônier façonné par les artisans ouagalais.",
    features: [
      "Lit Queen Size",
      "Climatisation",
      "Wi-Fi Fibre",
      "Bureau de travail",
      "Mini-bar",
      "Petit-déjeuner inclus",
    ],
    reservationRoomId: "bungalow-chaume",
  },
  {
    id: "suite-moustiquaire-design",
    title: "Suite Voilages & Moustiquaire Design",
    image: "/images/optimized/rooms/suite-voilages.webp",
    location: "Aile Sérénité • Vue Bougainvilliers",
    price: 46000,
    priceLabel: "46 000 FCFA",
    priceEur: "≈ 70 €",
    unit: "/ nuit",
    rating: 4.95,
    reviewCount: 41,
    badge: "Coup de cœur",
    date: "Voilages de lin • Literie grand confort",
    capacity: "2 voyageurs • 36 m² • Salon détente",
    description:
      "Une parenthèse romantique et feutrée dotée de voilages aériens, d'appliques en fer forgé ciselé main et d'un accès direct aux allées fleuries de la résidence.",
    features: [
      "Lit King Size",
      "Voilages & moustiquaire",
      "Climatisation silencieuse",
      "TV chaînes internationales",
      "Salle de bain privative",
      "Petit-déjeuner inclus",
    ],
    reservationRoomId: "suite-prestige",
  },
  {
    id: "pavillon-lumiere-doree",
    title: "Pavillon Terrasse & Lumière Dorée",
    image: "/images/optimized/rooms/pavillon-terrasse.webp",
    location: "Hauteurs du Domaine • Accès Rooftop",
    price: 52000,
    priceLabel: "52 000 FCFA",
    priceEur: "≈ 79 €",
    unit: "/ nuit",
    rating: 4.96,
    reviewCount: 38,
    badge: "Prestige",
    date: "Terrasse panoramique • Salon privatif",
    capacity: "2 à 3 voyageurs • 46 m² • Vue crépuscule",
    description:
      "Notre hébergement d'exception en hauteur permettant de savourer la brise nocturne et les spectaculaires crépuscules dorés du Sahel depuis votre terrasse aménagée.",
    features: [
      "Terrasse panoramique",
      "Coin salon séparé",
      "Lit King Size",
      "Douche à l'italienne",
      "Wi-Fi Fibre",
      "Navette aéroport sur demande",
    ],
    reservationRoomId: "suite-prestige",
  },
  {
    id: "bungalow-porte-sculptee",
    title: "Bungalow Allée & Porte Sculptée",
    image: "/images/optimized/rooms/bungalow-porte.webp",
    location: "Allée des Poteries • Rez-de-jardin",
    price: 42000,
    priceLabel: "42 000 FCFA",
    priceEur: "≈ 64 €",
    unit: "/ nuit",
    rating: 4.91,
    reviewCount: 29,
    badge: "Authentique",
    date: "Porte bois massif • Calme absolu",
    capacity: "2 voyageurs • 34 m² • Rez-de-jardin",
    description:
      "Accessible par une allée bordée de jarres en argile cuite, ce bungalow s'ouvre par une porte en bois sculpté de motifs traditionnels mossi sur un intérieur frais et intimiste.",
    features: [
      "Porte sculptée main",
      "Lit Double Confort",
      "Climatisation",
      "Wi-Fi Fibre",
      "Terrasse jardin",
      "Petit-déjeuner inclus",
    ],
    reservationRoomId: "bungalow-chaume",
  },
];

export const defaultHeritageRooms: ExperienceItem[] = [
  {
    id: "chambre-faso-dan-fani",
    title: "Chambre Charme Faso Dan Fani",
    image: "/images/optimized/rooms/chambre-danfani.webp",
    location: "Chambre Patrimoine Burkinabè • Vue Jardin",
    price: 40000,
    priceLabel: "40 000 FCFA",
    priceEur: "≈ 61 €",
    unit: "/ nuit",
    rating: 4.95,
    reviewCount: 58,
    badge: "Tissé Main",
    date: "Textiles artisanaux • Coton burkinabè",
    capacity: "2 voyageurs • 30 m² • Vue verdure",
    description:
      "Parée de textiles nobles Faso Dan Fani tissés à la main par les maîtres tisserands du Burkina Faso. Une atmosphère feutrée célébrant l'élégance textile locale.",
    features: [
      "Textiles Faso Dan Fani",
      "Lit Double Confort",
      "Climatisation",
      "Wi-Fi Fibre",
      "Vue Jardin",
      "Petit-déjeuner inclus",
    ],
    reservationRoomId: "chambre-danfani",
  },
  {
    id: "chambre-twin-confort",
    title: "Chambre Double Twin Confort",
    image: "/images/optimized/rooms/chambre-twin.webp",
    location: "Deux Lits Simples • Aile Affaires",
    price: 35000,
    priceLabel: "35 000 FCFA",
    priceEur: "≈ 53 €",
    unit: "/ nuit",
    rating: 4.89,
    reviewCount: 43,
    badge: "Dernière chambre",
    date: "2 lits séparés • Espace de travail",
    capacity: "2 voyageurs • 30 m² • 2 lits simples",
    description:
      "Idéale pour collègues ou amis en mission professionnelle ou culturelle à Ouagadougou. Deux lits simples indépendants, bureau ergonomique et connexion fibre stable.",
    features: [
      "2 Lits Simples",
      "Climatisation",
      "Wi-Fi Fibre",
      "Coffre-fort",
      "Espace Bagages",
      "Petit-déjeuner inclus",
    ],
    reservationRoomId: "chambre-twin",
  },
  {
    id: "chambre-brique-damier",
    title: "Chambre Brique Damier & Art Mossi",
    image: "/images/optimized/rooms/chambre-damier.webp",
    location: "Résidence Principale • Côté Cour",
    price: 40000,
    priceLabel: "40 000 FCFA",
    priceEur: "≈ 61 €",
    unit: "/ nuit",
    rating: 4.94,
    reviewCount: 34,
    badge: "Populaire",
    date: "Maçonnerie artisanale • Décoration locale",
    capacity: "2 voyageurs • 31 m² • Vue patio",
    description:
      "Rehaussée d'un appareillage de briques en damier et d'œuvres artisanales sélectionnées, cette chambre offre une signature visuelle unique et une grande quiétude.",
    features: [
      "Lit Queen Size",
      "Murs briques apparentes",
      "Climatisation Split",
      "TV écran plat",
      "Salle de bain privative",
      "Petit-déjeuner inclus",
    ],
    reservationRoomId: "chambre-danfani",
  },
  {
    id: "chambre-porte-bois",
    title: "Chambre Porte Bois Sculptée",
    image: "/images/optimized/rooms/chambre-porte-bois.webp",
    location: "Pavillon Artisanat • Rez-de-chaussée",
    price: 42000,
    priceLabel: "42 000 FCFA",
    priceEur: "≈ 64 €",
    unit: "/ nuit",
    rating: 4.93,
    reviewCount: 27,
    badge: "Artisanat",
    date: "Menuiserie d'art • Fraîcheur naturelle",
    capacity: "2 voyageurs • 33 m² • Accès plain-pied",
    description:
      "Un écrin chaleureux caractérisé par ses boiseries massives sculptées à la main, son éclairage tamisé et son confort hôtelier contemporain.",
    features: [
      "Boiseries sculptées",
      "Lit Double Supérieur",
      "Climatisation",
      "Mini-bar",
      "Wi-Fi Fibre",
      "Petit-déjeuner inclus",
    ],
    reservationRoomId: "chambre-danfani",
  },
  {
    id: "chambre-linge-brode",
    title: "Chambre Charme Linge Brodé",
    image: "/images/optimized/rooms/chambre-linge-brode.webp",
    location: "Côté Jardin Zen • Quartier Dapoya",
    price: 39000,
    priceLabel: "39 000 FCFA",
    priceEur: "≈ 59 €",
    unit: "/ nuit",
    rating: 4.9,
    reviewCount: 31,
    badge: "Calme Jardin",
    date: "Linge brodé main • Douceur nocturne",
    capacity: "2 voyageurs • 29 m² • Vue verdure",
    description:
      "Soignée dans ses moindres finitions avec du linge brodé artisanal, cette chambre intime invite au repos absolu après une journée à Ouagadougou.",
    features: [
      "Linge brodé artisanal",
      "Lit Double Confort",
      "Climatisation silencieuse",
      "Wi-Fi Fibre",
      "Bureau bois massif",
      "Petit-déjeuner inclus",
    ],
    reservationRoomId: "chambre-danfani",
  },
  {
    id: "chambre-confort-patrimoine",
    title: "Chambre Confort Patrimoine",
    image: "/images/optimized/rooms/chambre-patrimoine.webp",
    location: "Pavillon Familial • Modulable",
    price: 44000,
    priceLabel: "44 000 FCFA",
    priceEur: "≈ 67 €",
    unit: "/ nuit",
    rating: 4.96,
    reviewCount: 39,
    badge: "Spacieuse",
    date: "Idéale longs séjours & familles",
    capacity: "2 à 3 voyageurs • 38 m² • Coin lecture",
    description:
      "Pensée pour les séjours prolongés et les familles, cette chambre spacieuse associe volumes généreux, mobilier noble et vue dégagée sur la végétation.",
    features: [
      "Grand espace 38 m²",
      "Lit King Size + lit d'appoint",
      "Climatisation Split",
      "Wi-Fi Fibre",
      "Douche italienne",
      "Petit-déjeuner inclus",
    ],
    reservationRoomId: "suite-prestige",
  },
];

export const defaultIncludedSpaces: ExperienceItem[] = [
  {
    id: "espace-sdb-italienne",
    title: "Salles d'Eau & Douches à l'Italienne",
    image: "/images/optimized/rooms/espace-sdb.webp",
    location: "Dans chaque chambre & bungalow",
    priceLabel: "Inclus",
    rating: 4.94,
    reviewCount: 72,
    badge: "Privative",
    date: "Serviettes moelleuses • Produits d'accueil",
    description:
      "Chaque hébergement dispose de sa salle de bain privative moderne : carrelage soigné, douche à l'italienne spacieuse, eau chaude et produits d'accueil.",
    features: [
      "Douche à l'italienne",
      "Eau chaude permanente",
      "Linge de bain moelleux",
      "Produits d'accueil",
    ],
    reservationRoomId: "suite-prestige",
  },
  {
    id: "espace-petit-dejeuner",
    title: "Petit-Déjeuner Sahélien sous Paillote",
    image: "/images/optimized/rooms/espace-petit-dej.webp",
    location: "Restaurant Paillote • Dès 6h30",
    priceLabel: "Inclus",
    rating: 4.98,
    reviewCount: 95,
    badge: "Offert",
    date: "Jus de bissap, gingembre & fruits frais",
    description:
      "Servi chaque matin sous la grande paillote aérée : fruits tropicaux de saison, pains et viennoiseries, œufs minute, café arabica, kinkeliba et jus pressés maison.",
    features: [
      "Fruits tropicaux frais",
      "Jus bissap & gingembre",
      "Œufs préparés minute",
      "Infusion kinkeliba",
    ],
    reservationRoomId: "suite-prestige",
  },
  {
    id: "espace-patio-bougainvilliers",
    title: "Patio Fleuri & Bougainvilliers",
    image: "/images/optimized/rooms/espace-patio.webp",
    location: "Cœur végétal de la Résidence",
    priceLabel: "Accès libre",
    rating: 4.97,
    reviewCount: 84,
    badge: "Oasis",
    date: "Ombrage naturel • Calme insulaire",
    description:
      "Flânez ou travaillez au frais sous les bougainvilliers éclatants et les arbres tropicaux qui forment un véritable îlot de fraîcheur loin de l'agitation urbaine.",
    features: [
      "Jardins tropicaux",
      "Salons d'extérieur ombragés",
      "Wi-Fi Fibre dans tout le jardin",
      "Calme absolu",
    ],
    reservationRoomId: "bungalow-briques",
  },
  {
    id: "espace-rooftop-sunset",
    title: "Rooftop & Coucher de Soleil sur Ouaga",
    image: "/images/optimized/rooms/espace-rooftop.webp",
    location: "Terrasse Panoramique • Toits Lwili",
    priceLabel: "Accès libre",
    rating: 4.99,
    reviewCount: 61,
    badge: "Panoramique",
    date: "Crépuscules dorés • Vue 360°",
    description:
      "Prenez de la hauteur en fin de journée sur notre terrasse panoramique pour admirer les ciels ambrés du Sahel et la canopée de Dapoya.",
    features: [
      "Vue panoramique",
      "Solarium & détente",
      "Service bar sur demande",
      "Ambiance crépusculaire",
    ],
    reservationRoomId: "suite-prestige",
  },
  {
    id: "espace-galerie-bronzes",
    title: "Galerie d'Art & Bronzes Burkinabè",
    image: "/images/optimized/rooms/espace-galerie.webp",
    location: "Espace Exposition Permanente",
    priceLabel: "Accès libre",
    rating: 4.96,
    reviewCount: 49,
    badge: "Exposition",
    date: "Bronzes cire perdue • Portes Dogon",
    description:
      "Découvrez au sein même de l'hôtel une collection permanente de sculptures en bronze coulé à la cire perdue, peintures contemporaines et pièces d'art ancestral.",
    features: [
      "Bronzes à la cire perdue",
      "Peintures contemporaines",
      "Portes monumentales",
      "Visite libre 24h/24",
    ],
    reservationRoomId: "chambre-danfani",
  },
  {
    id: "espace-bar-lounge",
    title: "Bar Lounge & Soirées Acoustiques",
    image: "/images/optimized/rooms/espace-bar.webp",
    location: "Terrasse & Paillote Lounge",
    priceLabel: "Sur place",
    rating: 4.93,
    reviewCount: 54,
    badge: "Ambiance",
    date: "Cocktails maison & gastronomie du Faso",
    description:
      "Prolongez vos soirées dans une ambiance chaleureuse et conviviale : grillades, spécialités burkinabè (poulet bicyclette, capitaine grillé) et cocktails rafraîchissants.",
    features: [
      "Cuisine burkinabè & internationale",
      "Cocktails & jus naturels",
      "Ambiance lumineuse tamisée",
      "Service attentionné",
    ],
    reservationRoomId: "bungalow-briques",
  },
];

export const ExperienceCard = React.memo(({
  experience,
  isFavorite = false,
  onToggleFavorite,
  onSelect,
  cardIndex = 0,
  pausePhotoAuto = false,
}: {
  experience: ExperienceItem;
  isFavorite?: boolean;
  onToggleFavorite?: (id: string) => void;
  onSelect?: (experience: ExperienceItem) => void;
  cardIndex?: number;
  pausePhotoAuto?: boolean;
}) => {
  const formattedPrice =
    experience.priceLabel ??
    (experience.price !== undefined
      ? `${experience.currency || "€"} ${experience.price}`
      : "");

  const isTaken = experience.availabilityStatus === "taken";
  const isLimited = experience.availabilityStatus === "limited";
  const cardPhotos =
    experience.photos && experience.photos.length > 0
      ? experience.photos
      : [experience.image];

  const shortCapacity = experience.capacity
    ? experience.capacity.split(/[·•]/).slice(0, 2).join(" · ").trim()
    : undefined;

  return (
    <Card
      aria-label={`Voir la fiche de ${experience.title}`}
      onClick={() => onSelect?.(experience)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect?.(experience);
        }
      }}
      role="button"
      tabIndex={0}
      className={cn(
        "group relative flex h-[435px] w-full cursor-pointer select-none flex-col overflow-hidden rounded-none border bg-white text-[#181513] shadow-sm transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b45309] [contain:layout_style] sm:h-[465px]",
        isTaken
          ? "border-rose-300/80 hover:border-rose-700/50"
          : "border-stone-200 hover:border-[#181513]/45",
      )}
    >
      {/* Image généreuse avec strict 0px border-radius, glisse GPU fluide et 3 rectangles animés */}
      <div className="relative h-[260px] w-full shrink-0 overflow-hidden rounded-none bg-stone-900 sm:h-[290px]">
        <RoomCardPhotoSlideshow
          alt={experience.title}
          imageClassName={cn(
            "group-hover:scale-105",
            isTaken && "grayscale-[35%] brightness-[0.88]",
          )}
          intervalMs={5400}
          paused={pausePhotoAuto}
          photos={cardPhotos}
          staggerDelayMs={(cardIndex % 4) * 700}
          transitionMs={1350}
        />

        {/* Bouton Favori (cible tactile 40px, 0px border-radius strict) */}
        <Button
          aria-label={
            isFavorite ? "Retirer des favoris" : "Ajouter aux favoris"
          }
          className={cn(
            "absolute top-3 right-3 z-10 h-10 w-10 rounded-none border border-black/15 bg-white/95 text-[#181513] transition-colors hover:bg-white hover:text-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b45309]",
            isFavorite &&
              "border-[#b45309] bg-[#b45309] text-white hover:bg-[#92400e] hover:text-white",
          )}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onToggleFavorite?.(experience.id);
          }}
          onMouseDown={(e) => e.stopPropagation()}
          size="icon"
          type="button"
          variant="ghost"
        >
          <Heart
            className={cn("h-4 w-4 stroke-[2px]", isFavorite && "fill-current")}
          />
          <span className="sr-only">Ajouter aux favoris</span>
        </Button>

        {/* Badge statut réel / emplacement (12px DESIGN.md) */}
        {(isTaken || experience.badge) && (
          <Badge
            className={cn(
              "absolute top-3 left-3 z-10 rounded-none border px-2.5 py-1 font-sans text-xs font-semibold uppercase tracking-[0.08em]",
              isTaken
                ? "border-rose-950 bg-rose-900 text-white hover:bg-rose-900"
                : isLimited
                  ? "border-amber-800 bg-[#b45309] text-white hover:bg-[#b45309]"
                  : "border-white/25 bg-[#141210]/85 text-white hover:bg-[#141210]/90",
            )}
          >
            {isTaken ? "Déjà prise" : experience.badge}
          </Badge>
        )}
      </div>

      {/* Corps de la carte */}
      <div className="flex flex-1 flex-col justify-between">
        <CardContent className="p-4 pt-4 pb-0 sm:p-5 sm:pt-4 sm:pb-0">
          <h3 className="line-clamp-1 font-serif text-lg font-medium tracking-[-0.01em] text-[#181513] transition-colors group-hover:text-[#b45309]">
            {experience.title}
          </h3>
          <p className="mt-1 line-clamp-1 font-sans text-xs font-normal text-[#57534e]">
            {experience.location}
          </p>
          {isTaken ? (
            <p className="mt-1.5 line-clamp-1 font-sans text-xs font-medium text-rose-800">
              Actuellement prise · Vérifier d’autres dates
            </p>
          ) : (
            experience.date && (
              <p className="mt-1.5 line-clamp-1 font-sans text-xs font-normal text-[#57534e]">
                {experience.date}
              </p>
            )
          )}
        </CardContent>

        {/* Pied de carte équilibré (capacité/avis à gauche, tarif FCFA à droite) */}
        <CardFooter className="mt-auto flex items-center justify-between gap-2 border-t border-stone-200/80 px-4 py-3.5 sm:px-5">
          {experience.rating ? (
            <div className="flex items-center gap-1 font-sans text-xs tabular-nums">
              <span className="flex items-center gap-1 font-semibold text-[#181513]">
                <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                {experience.rating.toFixed(2)}
              </span>
              {experience.reviewCount !== undefined &&
                experience.reviewCount > 0 && (
                  <span className="text-[#57534e]">
                    ({experience.reviewCount})
                  </span>
                )}
            </div>
          ) : (
            <span className="truncate font-sans text-xs tabular-nums text-[#57534e]">
              {shortCapacity || "Voir la fiche"}
            </span>
          )}
          <div className="shrink-0 text-right font-sans tabular-nums">
            {experience.originalPriceLabel && (
              <span className="mr-2 text-xs font-normal text-[#78716c] line-through">
                {experience.originalPriceLabel}
              </span>
            )}
            <span className="text-sm font-semibold text-[#181513]">
              {formattedPrice}
              {experience.unit && (
                <span className="text-xs font-normal text-[#57534e]">
                  {" "}
                  {experience.unit}
                </span>
              )}
            </span>
          </div>
        </CardFooter>
      </div>
    </Card>
  );
});
ExperienceCard.displayName = "ExperienceCard";

export const ExperienceSection = ({
  title,
  subtitle,
  items,
  onSelectItem,
  favorites,
  onToggleFavorite,
  showAllLabel = "Tout voir",
  collapseLabel = "Vue carrousel",
  autoScroll = true,
  autoScrollPaused = false,
}: ExperienceGridProps) => {
  const sectionRef = useRef<HTMLElement>(null);
  const scrollContainer = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isThumbDragging, setIsThumbDragging] = useState(false);
  const isHoveredRef = useRef(false);
  const isTouchedRef = useRef(false);
  const isInViewRef = useRef(true);
  const autoDirectionRef = useRef<1 | -1>(1);
  const autoGlideRafRef = useRef<number | null>(null);
  const [scrollNavState, setScrollNavState] = useState({
    canScroll: true,
    canLeft: false,
    canRight: true,
  });
  const scrollNavRef = useRef(scrollNavState);
  const scrollSyncRafRef = useRef<number | null>(null);

  // État physique du glisser-déposer + inertie fluide (accumulateur flottant sans à-coup)
  const dragRef = useRef({
    isDown: false,
    startX: 0,
    startScrollLeft: 0,
    lastX: 0,
    velocity: 0,
    moved: 0,
  });
  const wasDraggedRef = useRef(false);
  const momentumRef = useRef(0);
  const floatScrollRef = useRef(0);
  const rafIdRef = useRef<number | null>(null);

  // Mise à jour 100 % DOM/GPU de la barre de défilement (0 re-render React pendant le glissement !)
  const syncThumbDom = useCallback(() => {
    scrollSyncRafRef.current = null;
    const el = scrollContainer.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const canScroll = maxScroll > 4;
    const progress = canScroll
      ? Math.min(1, Math.max(0, el.scrollLeft / maxScroll))
      : 0;
    const thumbRatio =
      el.scrollWidth > 0
        ? Math.min(1, Math.max(0.16, el.clientWidth / el.scrollWidth))
        : 1;

    const thumb = thumbRef.current;
    const track = trackRef.current;
    if (thumb && track) {
      const trackWidth = track.clientWidth;
      const thumbWidthPx = Math.max(24, trackWidth * thumbRatio);
      const offsetPx = progress * Math.max(0, trackWidth - thumbWidthPx);
      thumb.style.width = `${thumbWidthPx.toFixed(1)}px`;
      thumb.style.transform = `translate3d(${offsetPx.toFixed(1)}px, 0, 0)`;
      track.setAttribute("aria-valuenow", String(Math.round(progress * 100)));
    }

    const canLeft = el.scrollLeft > 4;
    const canRight = el.scrollLeft < maxScroll - 4;
    const prev = scrollNavRef.current;
    if (
      prev.canScroll !== canScroll ||
      prev.canLeft !== canLeft ||
      prev.canRight !== canRight
    ) {
      const next = { canScroll, canLeft, canRight };
      scrollNavRef.current = next;
      setScrollNavState(next);
    }
  }, []);

  const updateScrollMetrics = useCallback(() => {
    if (scrollSyncRafRef.current !== null) return;
    scrollSyncRafRef.current = requestAnimationFrame(syncThumbDom);
  }, [syncThumbDom]);

  // Boucle 60–144 FPS normalisée en delta-time pour une inertie veloutée identique sur tous les écrans
  const startMomentumLoop = useCallback(() => {
    if (rafIdRef.current !== null) return;
    const el = scrollContainer.current;
    if (!el) return;
    floatScrollRef.current = el.scrollLeft;
    let lastTs = 0;

    const tick = (ts: number) => {
      const currentEl = scrollContainer.current;
      if (!currentEl || dragRef.current.isDown) {
        rafIdRef.current = null;
        return;
      }

      const dtFrames = lastTs ? Math.min(2.5, Math.max(0.25, (ts - lastTs) / 16.667)) : 1;
      lastTs = ts;

      if (Math.abs(momentumRef.current) > 0.15) {
        const maxScroll = Math.max(
          0,
          currentEl.scrollWidth - currentEl.clientWidth,
        );
        floatScrollRef.current = Math.min(
          maxScroll,
          Math.max(0, floatScrollRef.current + momentumRef.current * dtFrames),
        );
        currentEl.scrollLeft = floatScrollRef.current;
        momentumRef.current *= Math.pow(0.92, dtFrames);
        rafIdRef.current = requestAnimationFrame(tick);
      } else {
        momentumRef.current = 0;
        rafIdRef.current = null;
      }
    };

    rafIdRef.current = requestAnimationFrame(tick);
  }, []);

  const stopMotionLoop = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    if (autoGlideRafRef.current !== null) {
      cancelAnimationFrame(autoGlideRafRef.current);
      autoGlideRafRef.current = null;
    }
    momentumRef.current = 0;
  }, []);

  // Suivi de visibilité pour ne pas défiler hors écran
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const el = sectionRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        isInViewRef.current = entries.some((entry) => entry.isIntersecting);
      },
      { threshold: 0.15 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Défilement automatique fluide des chambres (~1,2 s par glisse en aller-retour doux)
  useEffect(() => {
    if (!autoScroll || autoScrollPaused || isExpanded || items.length <= 1) {
      if (autoGlideRafRef.current !== null) {
        cancelAnimationFrame(autoGlideRafRef.current);
        autoGlideRafRef.current = null;
      }
      return;
    }

    const GLIDE_DURATION_MS = 1200; // glisse fluide de 1,2 seconde entre deux chambres
    const INITIAL_DELAY_MS = 1800; // délai initial calme avant le premier glissement
    const DWELL_BETWEEN_GLIDES_MS = 3200; // temps de lecture posé entre deux glissements

    let timeoutId: number | null = null;
    let cancelled = false;

    const scheduleNextGlide = (delayMs: number) => {
      if (cancelled) return;
      timeoutId = window.setTimeout(() => {
        if (cancelled) return;
        const el = scrollContainer.current;
        if (
          !el ||
          document.hidden ||
          !isInViewRef.current ||
          isHoveredRef.current ||
          isTouchedRef.current ||
          dragRef.current.isDown ||
          isThumbDragging ||
          rafIdRef.current !== null
        ) {
          scheduleNextGlide(700);
          return;
        }

        const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
        if (maxScroll <= 8) {
          scheduleNextGlide(1500);
          return;
        }

        const firstCard = el.firstElementChild as HTMLElement | null;
        const stepPx = firstCard ? firstCard.offsetWidth + 14 : 380;
        const startLeft = el.scrollLeft;

        // Aller-retour fluide lorsque la rangée atteint une extrémité
        if (autoDirectionRef.current === 1 && startLeft >= maxScroll - 6) {
          autoDirectionRef.current = -1;
        } else if (autoDirectionRef.current === -1 && startLeft <= 6) {
          autoDirectionRef.current = 1;
        }

        const targetLeft = Math.min(
          maxScroll,
          Math.max(0, startLeft + autoDirectionRef.current * stepPx),
        );
        const distance = targetLeft - startLeft;
        if (Math.abs(distance) < 4) {
          autoDirectionRef.current = autoDirectionRef.current === 1 ? -1 : 1;
          scheduleNextGlide(700);
          return;
        }

        const startedAt = performance.now();
        const animateGlide = (now: number) => {
          if (
            cancelled ||
            !scrollContainer.current ||
            isHoveredRef.current ||
            isTouchedRef.current ||
            dragRef.current.isDown
          ) {
            autoGlideRafRef.current = null;
            if (!cancelled) scheduleNextGlide(900);
            return;
          }

          const progress = Math.min(1, (now - startedAt) / GLIDE_DURATION_MS);
          // Courbe cubique douce (démarrage et arrêt feutrés sans à-coup)
          const eased =
            progress < 0.5
              ? 4 * progress * progress * progress
              : 1 - Math.pow(-2 * progress + 2, 3) / 2;
          scrollContainer.current.scrollLeft = startLeft + distance * eased;

          if (progress < 1) {
            autoGlideRafRef.current = requestAnimationFrame(animateGlide);
          } else {
            autoGlideRafRef.current = null;
            if (targetLeft >= maxScroll - 6) {
              autoDirectionRef.current = -1;
            } else if (targetLeft <= 6) {
              autoDirectionRef.current = 1;
            }
            scheduleNextGlide(DWELL_BETWEEN_GLIDES_MS);
          }
        };

        autoGlideRafRef.current = requestAnimationFrame(animateGlide);
      }, delayMs);
    };

    scheduleNextGlide(INITIAL_DELAY_MS);

    return () => {
      cancelled = true;
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      if (autoGlideRafRef.current !== null) {
        cancelAnimationFrame(autoGlideRafRef.current);
        autoGlideRafRef.current = null;
      }
    };
  }, [autoScroll, autoScrollPaused, isExpanded, isThumbDragging, items.length]);

  useEffect(() => {
    if (isExpanded) {
      stopMotionLoop();
      return;
    }
    syncThumbDom();
    window.addEventListener("resize", updateScrollMetrics, { passive: true });
    return () => {
      window.removeEventListener("resize", updateScrollMetrics);
      if (scrollSyncRafRef.current !== null) {
        cancelAnimationFrame(scrollSyncRafRef.current);
        scrollSyncRafRef.current = null;
      }
      stopMotionLoop();
    };
  }, [isExpanded, items.length, stopMotionLoop, syncThumbDom, updateScrollMetrics]);

  // 1. Glisser-déposer 1:1 avec le curseur (Mouse Drag + Inertie douce)
  const handleCarouselMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const el = scrollContainer.current;
    if (!el) return;

    stopMotionLoop();
    dragRef.current = {
      isDown: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      lastX: e.clientX,
      velocity: 0,
      moved: 0,
    };
    wasDraggedRef.current = false;
    setIsDragging(true);

    const handleWindowMouseMove = (moveEvt: MouseEvent) => {
      if (!dragRef.current.isDown || !scrollContainer.current) return;
      const dx = moveEvt.clientX - dragRef.current.startX;
      const step = moveEvt.clientX - dragRef.current.lastX;
      dragRef.current.lastX = moveEvt.clientX;
      dragRef.current.moved = Math.max(dragRef.current.moved, Math.abs(dx));
      // Lissage exponentiel de la vitesse pour une inertie naturelle sans à-coup
      dragRef.current.velocity = dragRef.current.velocity * 0.4 - step * 0.7;

      if (dragRef.current.moved > 6) {
        wasDraggedRef.current = true;
      }
      scrollContainer.current.scrollLeft = dragRef.current.startScrollLeft - dx;
    };

    const handleWindowMouseUp = () => {
      dragRef.current.isDown = false;
      setIsDragging(false);
      window.removeEventListener("mousemove", handleWindowMouseMove);
      window.removeEventListener("mouseup", handleWindowMouseUp);

      if (Math.abs(dragRef.current.velocity) > 1.2) {
        momentumRef.current = Math.max(
          -24,
          Math.min(24, dragRef.current.velocity),
        );
        startMomentumLoop();
      }
      setTimeout(() => {
        wasDraggedRef.current = false;
      }, 40);
    };

    window.addEventListener("mousemove", handleWindowMouseMove);
    window.addEventListener("mouseup", handleWindowMouseUp);
  };

  // 2. Curseur / Barre de défilement interactive (zéro saut au clic sur le curseur)
  const handleTrackMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const track = trackRef.current;
    const thumb = thumbRef.current;
    const el = scrollContainer.current;
    if (!track || !thumb || !el) return;

    stopMotionLoop();
    setIsThumbDragging(true);

    const trackRect = track.getBoundingClientRect();
    const thumbRect = thumb.getBoundingClientRect();
    const usableTrackWidth = Math.max(1, trackRect.width - thumbRect.width);
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);

    // Si on attrape le curseur lui-même : on conserve le point exact de saisie (aucun saut !)
    // Si on clique sur la piste hors du curseur : on centre le curseur sur le point cliqué
    const clickedOnThumb =
      e.clientX >= thumbRect.left && e.clientX <= thumbRect.right;
    const grabOffset = clickedOnThumb
      ? e.clientX - thumbRect.left
      : thumbRect.width / 2;

    const applyThumbPosition = (clientX: number) => {
      const desiredThumbLeft = clientX - trackRect.left - grabOffset;
      const ratio = Math.min(1, Math.max(0, desiredThumbLeft / usableTrackWidth));
      el.scrollLeft = ratio * maxScroll;
    };

    if (!clickedOnThumb) {
      applyThumbPosition(e.clientX);
    }

    const handleTrackMove = (moveEvt: MouseEvent) => {
      applyThumbPosition(moveEvt.clientX);
    };
    const handleTrackUp = () => {
      setIsThumbDragging(false);
      window.removeEventListener("mousemove", handleTrackMove);
      window.removeEventListener("mouseup", handleTrackUp);
    };

    window.addEventListener("mousemove", handleTrackMove);
    window.addEventListener("mouseup", handleTrackUp);
  };

  const handleCardSelect = (item: ExperienceItem) => {
    if (wasDraggedRef.current) return;
    onSelectItem?.(item);
  };

  const handleScrollLeft = () => {
    stopMotionLoop();
    if (scrollContainer.current) {
      scrollContainer.current.scrollBy({
        left: -410,
        behavior: "smooth",
      });
    }
  };

  const handleScrollRight = () => {
    stopMotionLoop();
    if (scrollContainer.current) {
      scrollContainer.current.scrollBy({
        left: 410,
        behavior: "smooth",
      });
    }
  };

  return (
    <section
      className="w-full py-5 sm:py-6 [contain:layout_style]"
      ref={sectionRef}
    >
      <div className="mx-auto max-w-[1600px] px-4 sm:px-8 lg:px-12">
        {/* En-tête de rangée : empilé proprement sur mobile, aligné sur desktop */}
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-[65ch]">
            <h2 className="font-serif text-2xl font-normal tracking-[-0.015em] text-[#181513] text-balance">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-1 font-sans text-sm font-normal leading-relaxed text-[#57534e]">
                {subtitle}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {!isExpanded && (
              <>
                <Button
                  aria-label="Défiler vers la gauche"
                  className={cn(
                    "h-10 w-10 rounded-none border-stone-300 bg-white text-[#181513] hover:border-[#181513] hover:bg-[#181513] hover:text-white",
                    !scrollNavState.canLeft && "opacity-40",
                  )}
                  onClick={handleScrollLeft}
                  size="icon"
                  type="button"
                  variant="outline"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span className="sr-only">Défiler vers la gauche</span>
                </Button>
                <Button
                  aria-label="Défiler vers la droite"
                  className={cn(
                    "h-10 w-10 rounded-none border-stone-300 bg-white text-[#181513] hover:border-[#181513] hover:bg-[#181513] hover:text-white",
                    !scrollNavState.canRight && "opacity-40",
                  )}
                  onClick={handleScrollRight}
                  size="icon"
                  type="button"
                  variant="outline"
                >
                  <ChevronRight className="h-4 w-4" />
                  <span className="sr-only">Défiler vers la droite</span>
                </Button>
              </>
            )}

            <button
              className="ml-1.5 h-10 cursor-pointer rounded-none border border-stone-300 bg-white px-4 font-sans text-xs font-medium uppercase tracking-[0.1em] text-[#181513] transition-colors hover:border-[#181513] hover:bg-[#181513] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b45309]"
              onClick={() => setIsExpanded((prev) => !prev)}
              type="button"
            >
              {isExpanded ? collapseLabel : showAllLabel}
            </button>
          </div>
        </div>

        {/* Mode Carrousel Horizontal (défilement fluide auto ~1,2 s + glisser-déposer + barre interactive) ou Grille Dépliée */}
        {isExpanded ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((item, idx) => (
              <div key={item.id}>
                <ExperienceCard
                  cardIndex={idx}
                  experience={item}
                  isFavorite={favorites?.has(item.id)}
                  onSelect={onSelectItem}
                  onToggleFavorite={onToggleFavorite}
                  pausePhotoAuto={autoScrollPaused}
                />
              </div>
            ))}
          </div>
        ) : (
          <div
            onMouseEnter={() => {
              isHoveredRef.current = true;
            }}
            onMouseLeave={() => {
              isHoveredRef.current = false;
            }}
            onTouchEnd={() => {
              isTouchedRef.current = false;
            }}
            onTouchStart={() => {
              isTouchedRef.current = true;
              stopMotionLoop();
            }}
          >
            <div
              className={cn(
                "scrollbar-hide flex gap-4 overflow-x-auto px-0.5 pb-2 [&::-webkit-scrollbar]:hidden",
                isDragging ? "cursor-grabbing select-none" : "cursor-grab",
              )}
              data-carousel-track="true"
              onMouseDown={handleCarouselMouseDown}
              onScroll={updateScrollMetrics}
              ref={scrollContainer}
              style={{
                scrollbarWidth: "none",
                msOverflowStyle: "none",
              }}
            >
              {items.map((item, idx) => (
                <div
                  className="w-[310px] flex-none sm:w-[360px] lg:w-[390px]"
                  key={item.id}
                >
                  <ExperienceCard
                    cardIndex={idx}
                    experience={item}
                    isFavorite={favorites?.has(item.id)}
                    onSelect={handleCardSelect}
                    onToggleFavorite={onToggleFavorite}
                    pausePhotoAuto={autoScrollPaused || isDragging}
                  />
                </div>
              ))}
            </div>

            {/* Curseur / Barre de défilement interactive 0px sous le carrousel */}
            {scrollNavState.canScroll && (
              <div className="mt-2.5 flex items-center gap-4">
                <div
                  aria-label="Barre de défilement horizontale du carrousel"
                  className={cn(
                    "group/track relative flex h-4 flex-1 items-center rounded-none",
                    isThumbDragging ? "cursor-grabbing" : "cursor-pointer",
                  )}
                  data-carousel-scrubber="true"
                  onMouseDown={handleTrackMouseDown}
                  ref={trackRef}
                  role="scrollbar"
                  aria-orientation="horizontal"
                  aria-valuenow={0}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div className="relative h-[3px] w-full overflow-hidden rounded-none bg-stone-200 transition-colors group-hover/track:bg-stone-300">
                    <div
                      ref={thumbRef}
                      className={cn(
                        "absolute top-0 left-0 h-full rounded-none bg-[#181513] transition-colors will-change-transform group-hover/track:bg-[#b45309]",
                        isThumbDragging && "bg-[#b45309]",
                      )}
                      style={{
                        width: "40%",
                        transform: "translate3d(0px, 0, 0)",
                      }}
                    />
                  </div>
                </div>
                <span className="hidden shrink-0 font-sans text-xs font-normal text-stone-600 sm:inline">
                  Glisser ou déplacer le curseur
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

export interface CarouselCardsProps {
  onSelectItem?: (item: ExperienceItem) => void;
  favorites?: Set<string>;
  onToggleFavorite?: (id: string) => void;
}

export default function CarouselCards({
  onSelectItem,
  favorites: externalFavorites,
  onToggleFavorite: externalToggleFavorite,
}: CarouselCardsProps = {}) {
  const [internalFavorites, setInternalFavorites] = useState<Set<string>>(
    () => new Set(),
  );

  const activeFavorites = externalFavorites ?? internalFavorites;
  const handleToggleFavorite =
    externalToggleFavorite ??
    ((id: string) => {
      setInternalFavorites((prev) => {
        const next = new Set(prev);
        if (next.has(id)) {
          next.delete(id);
        } else {
          next.add(id);
        }
        return next;
      });
    });

  return (
    <div className="w-full space-y-6">
      <ExperienceSection
        favorites={activeFavorites}
        items={defaultRoomHighlights}
        onSelectItem={onSelectItem}
        onToggleFavorite={handleToggleFavorite}
        subtitle="Pavillons circulaires en terre crue, toits de chaume et suites spacieuses"
        title="Bungalows & Suites Signature"
      />
      <ExperienceSection
        favorites={activeFavorites}
        items={defaultHeritageRooms}
        onSelectItem={onSelectItem}
        onToggleFavorite={handleToggleFavorite}
        subtitle="Textiles Faso Dan Fani tissés main, briques apparentes et confort contemporain"
        title="Chambres Patrimoine & Confort"
      />
      <ExperienceSection
        favorites={activeFavorites}
        items={defaultIncludedSpaces}
        onSelectItem={onSelectItem}
        onToggleFavorite={handleToggleFavorite}
        subtitle="Petit-déjeuner sous paillote, jardins tropicaux, rooftop panoramique et galerie d'art"
        title="Espaces & Prestations du Domaine"
      />
    </div>
  );
}
