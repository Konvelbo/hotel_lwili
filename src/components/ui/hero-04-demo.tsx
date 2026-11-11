import { Hero04, type Hero04Props } from '@/components/ui/hero-04'

const values: Hero04Props = {
  kicker: 'HÉRITAGE CULTUREL & HOSPITALITÉ SACRÉE',
  title: "L'Âme de l'Hôtel Lwili",
  titleLine2: 'et le Symbole du Lwili Peendé',
  description:
    "Né d'une passion pour les arts et traditions du Burkina Faso, l'Hôtel Lwili incarne la rencontre harmonieuse entre authenticité soudano-sahélienne et sérénité contemporaine. Les bungalows circulaires en terre crue stabilisée et toitures coniques de chaume offrent une climatisation thermique naturelle au cœur d'un jardin tropical luxuriant.",
  washImage: '/images/lwili-pattern.png',
  primaryImage: '/images/gm_09_architecture_traditionnelle.jpg',
  secondaryImage: '/images/lwili-pattern.png',
  primaryAlt: 'Architecture traditionnelle des bungalows Hôtel Lwili',
  secondaryAlt: 'Motif traditionnel Lwili Peendé aux colombes sacrées',
  animation: 'subtle',
  primaryCTA: {
    ctaEnabled: true,
    text: 'Explorer nos Chambres',
    link: '/chambres',
    variant: 'default',
    size: 'default',
  },
  secondaryCTA: {
    ctaEnabled: true,
    text: 'Réserver un Séjour',
    link: '/reservation',
    variant: 'link',
  },
}

export default function Hero04Demo() {
  return <Hero04 {...values} />
}
