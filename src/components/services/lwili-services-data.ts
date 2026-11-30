export interface HotelServiceItem {
  title: string
  category: string
  description: string
  included: boolean
}

export interface FaqEntry {
  question: string
  answer: string
}

export const LWILI_SERVICES: HotelServiceItem[] = [
  {
    title: 'Restaurant & Bar sous Paillote',
    category: 'Gastronomie',
    description:
      'Spécialités burkinabè (poulet bicyclette braisé, filet de capitaine grillé, riz gras au soumbala) et cuisine internationale servis au bord de la piscine.',
    included: false,
  },
  {
    title: 'Petit-déjeuner Sahélien & Continental',
    category: 'Matinée · dès 6h30',
    description:
      'Fruits frais de Banfora, jus maison de bissap et gingembre, œufs minute, viennoiseries et café arabica.',
    included: true,
  },
  {
    title: 'Navette Aéroport Thomas Sankara (OUA)',
    category: 'Mobilité · ~10 min',
    description:
      'Transfert privé climatisé entre l’aéroport international (3,2 km) et la résidence sur simple réservation préalable.',
    included: false,
  },
  {
    title: 'Piscine d’eau douce & Jardins tropicaux',
    category: 'Détente',
    description:
      'Bassin entretenu chaque matin, transats en bois exotique, patios ombragés de bougainvilliers et rooftop panoramique.',
    included: true,
  },
  {
    title: 'Wi-Fi Fibre optique & Énergie autonome',
    category: 'Confort pro',
    description:
      'Connexion haut débit couvrant bungalows et terrasses, groupe électrogène automatique et réserve d’eau permanente.',
    included: true,
  },
  {
    title: 'Réception & Sécurité 24h/24',
    category: 'Sérénité',
    description:
      'Domaine entièrement clos au quartier Dapoya, parking privé surveillé et équipe bilingue français / anglais.',
    included: true,
  },
]

export const LWILI_FAQ: FaqEntry[] = [
  {
    question: 'Dois-je créer un compte pour réserver en ligne ?',
    answer:
      'Non. Vous réservez directement en moins de deux minutes avec votre nom, numéro WhatsApp et adresse email. Vous recevez immédiatement un code de réservation (ex. LWL-4821) pour consulter ou gérer votre séjour.',
  },
  {
    question: 'Quels sont les horaires d’arrivée et de départ ?',
    answer:
      'L’arrivée (check-in) est possible à partir de 14h00 et le départ (check-out) jusqu’à 12h00 (fuseau Africa/Ouagadougou). La réception étant ouverte 24h/24, les arrivées tardives par vol de nuit sont accueillies sans souci.',
  },
  {
    question: 'Quels moyens de paiement acceptez-vous ?',
    answer:
      'Les tarifs sont affichés en Francs CFA (XOF). Vous pouvez réserver avec paiement à l’arrivée (espèces FCFA/EUR, Orange Money, Moov Money ou carte au guichet), ou régler un acompte / solde en ligne.',
  },
  {
    question: 'Quelle est votre politique d’annulation ?',
    answer:
      'L’annulation est gratuite jusqu’à 48 heures avant la date d’arrivée (14h00 heure de Ouagadougou). Passé ce délai, une pénalité de 50 % du montant total s’applique.',
  },
  {
    question: 'Comment réserver la navette depuis l’aéroport ?',
    answer:
      'Cochez simplement l’option « Transfert Aéroport » à l’étape 2 du tunnel de réservation et indiquez votre numéro de vol dans les demandes spéciales, ou envoyez-nous votre code sur WhatsApp.',
  },
]
