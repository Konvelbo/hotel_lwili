export type DropdownKey = "hotel" | "chambres" | null

export interface MenuItem {
  title: string
  href: string
  hash?: string
  search?: Record<string, string>
  desc?: string
}

export interface DropdownSection {
  title: string
  links: MenuItem[]
  card: {
    category: string
    title: string
    image: string
    linkText: string
    href: string
    hash?: string
  }
}

export const DROPDOWNS: Record<"hotel" | "chambres", DropdownSection> = {
  hotel: {
    title: "L'Hôtel",
    links: [
      {
        title: "L'Histoire & L'Héritage",
        href: "/",
        hash: "histoire-heritage",
        desc: "Le symbole du Lwili Peendé & nos origines",
      },
      {
        title: "Architecture Bioclimatique",
        href: "/",
        hash: "architecture-bioclimatique",
        desc: "Briques de terre cuite et toits de chaume",
      },
      {
        title: "Jardins & Patios",
        href: "/",
        hash: "jardins-patios",
        desc: "Oasis aquatique, verdure et bougainvilliers",
      },
      {
        title: "Restaurant & Bar sous Paillote",
        href: "/services",
        hash: "services-residence",
        desc: "Gastronomie locale et cocktails",
      },
      {
        title: "Services, FAQ & Accès",
        href: "/services",
        hash: "faq-acces",
        desc: "Restaurant, navette, conditions & contact",
      },
      {
        title: "Suivre ma réservation",
        href: "/ma-reservation",
        desc: "Consulter ou annuler avec votre code",
      },
    ],
    card: {
      category: "Architecture & Sérénité",
      title: "L'esprit Lwili au cœur d'Ouagadougou",
      image: "/images/hero_slide_01.webp",
      linkText: "Explorer le sanctuaire",
      href: "/",
      hash: "experience-lwili",
    },
  },
  chambres: {
    title: "Chambres & Suites",
    links: [
      {
        title: "Suite Prestige Parentale",
        href: "/chambres",
        search: { chambre: "suite-prestige-1" },
        desc: "Voilages et tête de lit sculptée",
      },
      {
        title: "Bungalow Confort Authentique",
        href: "/chambres",
        search: { chambre: "bungalow-rond-chaume" },
        desc: "Fraîcheur des briques apparentes",
      },
      {
        title: "Chambre Charme Faso Dan Fani",
        href: "/chambres",
        search: { chambre: "chambre-faso-dan-fani" },
        desc: "Textiles traditionnels tissés main",
      },
      {
        title: "Chambre Double Twin",
        href: "/chambres",
        search: { chambre: "chambre-twin-confort" },
        desc: "Deux lits séparés grand confort",
      },
      {
        title: "Disponibilités & Équipements",
        href: "/chambres",
        desc: "Clim, Wi-Fi Fibre, SDB privée",
      },
    ],
    card: {
      category: "Collection d'Hébergements",
      title: "Réservez directement votre chambre en 1 clic",
      image: "/images/hero_slide_02.webp",
      linkText: "Voir toutes les chambres",
      href: "/chambres",
    },
  },
}

export const MOBILE_NAV_LINKS = [
  {
    title: "Accueil",
    href: "/",
    desc: "Découvrir la Résidence Hôtel Lwili",
  },
  {
    title: "Chambres & Suites",
    href: "/chambres",
    desc: "Bungalows, suites et disponibilités",
  },
  {
    title: "Calendrier",
    href: "/calendrier",
    desc: "Occupation mensuelle en temps réel",
  },
  {
    title: "Services & FAQ",
    href: "/services",
    desc: "Paillote, navette aéroport & conditions",
  },
  {
    title: "Ma réservation",
    href: "/ma-reservation",
    desc: "Suivre ou annuler avec votre code LWL",
  },
] as const
