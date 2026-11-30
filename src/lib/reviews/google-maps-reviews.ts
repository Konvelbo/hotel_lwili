import type { ImageData } from '@/components/ui/img-sphere'

export const GOOGLE_MAPS_REVIEWS_META = {
  placeName: 'Hôtel Lwili',
  overallRating: 3.9,
  totalReviews: 106,
  googleMapsUrl:
    'https://www.google.com/maps/place/H%C3%B4tel+Lwili/@12.3821001,-1.5245346,17z/data=!4m11!3m10!1s0xe2e9580c2dda431:0x1d3aff9d6b8ae37d!5m2!4m1!1i2!8m2!3d12.3821001!4d-1.5219597!9m1!1b1!16s%2Fg%2F11f4wtwr4h',
} as const

/**
 * Avis authentiques récupérés depuis la fiche Google Maps officielle de l'Hôtel Lwili
 * (Ouagadougou, Dapoya) avec les photos de profil et métadonnées réelles des voyageurs.
 */
export const GOOGLE_CLIENT_REVIEWS: ImageData[] = [
  {
    id: 'gmap-martial-panucci',
    src: '/images/reviews/martial-panucci.jpg',
    alt: "Photo de profil de Martial Pa'nucci Officiel",
    author: "Martial Pa'nucci Officiel",
    role: 'Local Guide · 60 avis · 119 photos',
    rating: 5,
    date: 'il y a 3 ans',
    source: 'Google Maps',
    review:
      'Très beau cadre avec un intérieur incroyable en termes de verdure et convivialité 😍',
    details: [
      'Chambres : 5/5',
      'Service : 5/5',
      'Emplacement : 3/5',
      'Séjour professionnel · Couple',
      'Beau panorama · Bon rapport qualité-prix',
    ],
    googleMapsUrl: GOOGLE_MAPS_REVIEWS_META.googleMapsUrl,
  },
  {
    id: 'gmap-mariam-ouattara',
    src: '/images/reviews/mariam-ouattara.jpg',
    alt: 'Photo de profil de Mariam OUATTARA (Les Récits 2 Mamni)',
    author: 'Mariam OUATTARA (Les Récits 2 Mamni)',
    role: 'Local Guide · 32 avis · 96 photos',
    rating: 5,
    date: 'il y a 4 ans',
    source: 'Google Maps',
    review:
      "L'hôtel Lwili, est topissime ;-) Un cadre agréable à vivre, des chambres artistiquement meublées, un personnel super sympa et respectueux.",
    googleMapsUrl: GOOGLE_MAPS_REVIEWS_META.googleMapsUrl,
  },
  {
    id: 'gmap-karim-belem',
    src: '/images/reviews/karim-belem.jpg',
    alt: 'Photo de profil de KARIM BELEM',
    author: 'KARIM BELEM',
    role: 'Local Guide · 147 avis · 3 photos',
    rating: 5,
    date: 'Modifié il y a 9 mois',
    source: 'Google Maps',
    review: 'Cadre propice pour vos détente et séjour',
    googleMapsUrl: GOOGLE_MAPS_REVIEWS_META.googleMapsUrl,
  },
  {
    id: 'gmap-141henrietten',
    src: '/images/reviews/henrietten.png',
    alt: 'Profil de 141henrietten',
    author: '141henrietten',
    role: 'Voyageur · Tripadvisor via Google',
    rating: 5,
    date: 'il y a 3 ans',
    source: 'Tripadvisor via Google',
    review:
      "Un hôtel très chaleureux avec un personnel attentionné qui vous met en confiance. Nous avons passé un excellent séjour, ri et dansé dans un cadre magnifique et intimiste. Je recommande vivement cet endroit, riche en œuvres d'art.",
    googleMapsUrl: GOOGLE_MAPS_REVIEWS_META.googleMapsUrl,
  },
  {
    id: 'gmap-ouedraogo400',
    src: '/images/reviews/ouedraogo400.png',
    alt: 'Profil de ouedraogo400',
    author: 'ouedraogo400',
    role: 'Voyageur · Tripadvisor via Google',
    rating: 5,
    date: 'il y a 8 ans',
    source: 'Tripadvisor via Google',
    review:
      'Excellent séjour à la résidence Lwili. La chambre est superbe, les installations sont propres, la cuisine délicieuse ! Merci pour vos attentions et la visite au Musée Manéga et à Laongo. Nous reviendrons avec plaisir',
    googleMapsUrl: GOOGLE_MAPS_REVIEWS_META.googleMapsUrl,
  },
  {
    id: 'gmap-gabriel-chiesa',
    src: '/images/reviews/gabriel-chiesa.jpg',
    alt: 'Photo de profil de E.M.Gabriel Chiesa',
    author: 'E.M.Gabriel Chiesa',
    role: 'Local Guide · 35 avis · 6 photos',
    rating: 5,
    date: 'il y a 5 ans',
    source: 'Google Maps',
    review: 'Un vrai lieu, au juste prix. Pour la jet-set arty mondiale :-)',
    googleMapsUrl: GOOGLE_MAPS_REVIEWS_META.googleMapsUrl,
  },
  {
    id: 'gmap-nebnoma-kabore',
    src: '/images/reviews/nebnoma-kabore.jpg',
    alt: 'Photo de profil de Nebnoma A. KABORE',
    author: 'Nebnoma A. KABORE',
    role: 'Voyageur Google · 1 avis',
    rating: 5,
    date: 'il y a 9 ans',
    source: 'Google Maps',
    review: 'Bel hôtel qui conjugué modernité et tradition avec un accès facile.',
    googleMapsUrl: GOOGLE_MAPS_REVIEWS_META.googleMapsUrl,
  },
  {
    id: 'gmap-shimnik',
    src: '/images/reviews/shimnik.png',
    alt: 'Profil de Shimnik',
    author: 'Shimnik',
    role: 'Voyageur · Tripadvisor via Google',
    rating: 5,
    date: 'il y a 7 ans',
    source: 'Tripadvisor via Google',
    review:
      "La résidence Lwili est un endroit agréable, juste à l'extérieur du centre-ville. Je recommande plutôt de séjourner en dehors du centre de Ouaga, souvent bruyant, sale et pollué. L'hôtel convient aussi bien aux séjours de loisirs qu'aux …",
    googleMapsUrl: GOOGLE_MAPS_REVIEWS_META.googleMapsUrl,
  },
  {
    id: 'gmap-komlan-dzadou',
    src: '/images/reviews/komlan-dzadou.png',
    alt: 'Profil de Komlan Dzadou',
    author: 'Komlan Dzadou',
    role: 'Voyageur Google Maps',
    rating: 5,
    date: 'il y a 9 mois',
    source: 'Google Maps',
    details: ['Chambres : 5/5', 'Service : 5/5', 'Emplacement : 5/5'],
    googleMapsUrl: GOOGLE_MAPS_REVIEWS_META.googleMapsUrl,
  },
  {
    id: 'gmap-yves-yenkone',
    src: '/images/reviews/yves-yenkone.jpg',
    alt: 'Photo de profil de Yves Franck Cambel Yenkone',
    author: 'Yves Franck Cambel Yenkone',
    role: 'Local Guide · 31 avis · 3 photos',
    rating: 3,
    date: 'il y a une semaine',
    source: 'Google Maps',
    details: ['Chambres : 4/5', 'Service : 4/5', 'Emplacement : 4/5'],
    googleMapsUrl: GOOGLE_MAPS_REVIEWS_META.googleMapsUrl,
  },
  {
    id: 'gmap-bretts11',
    src: '/images/reviews/bretts11.png',
    alt: 'Profil de bretts11',
    author: 'bretts11',
    role: 'Voyageur · Tripadvisor via Google',
    rating: 3,
    date: 'il y a 2 ans',
    source: 'Tripadvisor via Google',
    review:
      "J'ai séjourné deux fois dans cet hôtel et j'ai testé trois types de chambres différents. Les chambres à l'intérieur du bâtiment sont assez traditionnelles. J'ai logé dans une chambre aménagée dans une hutte traditionnelle, plus petite et …",
    googleMapsUrl: GOOGLE_MAPS_REVIEWS_META.googleMapsUrl,
  },
  {
    id: 'gmap-jcbolay',
    src: '/images/reviews/jcbolay.png',
    alt: 'Profil de jcbolay',
    author: 'jcbolay',
    role: 'Voyageur · Tripadvisor via Google',
    rating: 3,
    date: 'il y a 7 ans',
    source: 'Tripadvisor via Google',
    review:
      'Agréable séjour dans un nouvel hôtel situé un peu en dehors du centre, dans un quartier populaire de Ouaga. Accueil très sympa, chambre propre mais petite et sombre. Douche et toilette ensemble, mobilier rudimentaire mais bon lit. Calme.',
    googleMapsUrl: GOOGLE_MAPS_REVIEWS_META.googleMapsUrl,
  },
  {
    id: 'gmap-floriane-yebadokpo',
    src: '/images/reviews/floriane-yebadokpo.png',
    alt: 'Photo de profil de Floriane Nelly Yebadokpo',
    author: 'Floriane Nelly Yebadokpo',
    role: 'Local Guide · 25 avis · 23 photos',
    rating: 3,
    date: 'il y a 7 ans',
    source: 'Google Maps',
    review:
      "Les chambres sont correctes. Le personnel est accueillant. Par contre, les serviettes de bain n'étaient pas propres. Il faut aussi noter que le repas met un temps fou à arriver. J'ai du attendre près de 3h après ma commande.",
    googleMapsUrl: GOOGLE_MAPS_REVIEWS_META.googleMapsUrl,
  },
]

/**
 * Répartition équilibrée de 36 nœuds sur la sphère 3D Fibonacci
 * à partir des profils et avis Google Maps authentiques.
 */
export const GOOGLE_SPHERE_REVIEWS: ImageData[] = Array.from(
  { length: 36 },
  (_, index) => {
    const base = GOOGLE_CLIENT_REVIEWS[index % GOOGLE_CLIENT_REVIEWS.length]
    return {
      ...base,
      id: `${base.id}-${index + 1}`,
    }
  },
)
