import { createFileRoute, Link } from '@tanstack/react-router'
import { Navbar } from '../components/navigation/Navbar'
import { ArrowUpRight, Bed, Wifi, Wind, ShieldCheck, Coffee } from 'lucide-react'

export const Route = createFileRoute('/chambres')({
  component: ChambresPage,
})

const CHAMBRES = [
  {
    id: 'suite-prestige',
    name: 'Suite Prestige Traditionnelle',
    type: 'Bungalow Rond Supérieur',
    price: '45 000 FCFA',
    priceEur: '≈ 68 €',
    image: '/images/image-pertinant/02-chambres-et-suites/01_suite_luxe_chambre_violette_4k.jpg',
    status: 'Disponible',
    statusColor: 'bg-emerald-500',
    description: 'Grande chambre circulaire aux murs en briques de terre cuite, grand lit double avec voilages, tête de lit sculptée main et salle de bain privative avec douche à l’italienne.',
    features: ['Lit King Size', 'Climatisation silencieuse', 'Wi-Fi Fibre', 'Salle de bain privée', 'Petit-déjeuner inclus', 'Terrasse ombragée'],
  },
  {
    id: 'bungalow-briques',
    name: 'Bungalow Confort Authentique',
    type: 'Bungalow Briques Apparentes',
    price: '38 000 FCFA',
    priceEur: '≈ 58 €',
    image: '/images/image-pertinant/02-chambres-et-suites/02_chambre_briques_rouges_lit_double_4k.jpg',
    status: 'Disponible',
    statusColor: 'bg-emerald-500',
    description: 'Chambre spacieuse mariant la fraîcheur naturelle des briques sahéliennes et un mobilier exclusif en bois de rônier.',
    features: ['Lit Queen Size', 'Climatisation', 'Wi-Fi Fibre', 'Bureau de travail', 'Petit-déjeuner inclus'],
  },
  {
    id: 'chambre-danfani',
    name: 'Chambre Charme Faso Dan Fani',
    type: 'Chambre Patrimoine Burkinabé',
    price: '40 000 FCFA',
    priceEur: '≈ 61 €',
    image: '/images/image-pertinant/02-chambres-et-suites/04_chambre_tissus_faso_dan_fani_4k.jpg',
    status: 'Disponible',
    statusColor: 'bg-emerald-500',
    description: 'Parée de textiles nobles Faso Dan Fani tissés par les maîtres artisans du Burkina Faso. Ambiance feutrée et chaleureuse.',
    features: ['Lit Double Confort', 'Climatisation', 'Tissus artisanaux', 'Wi-Fi Fibre', 'Vue Jardin'],
  },
  {
    id: 'chambre-twin',
    name: 'Chambre Double Twin',
    type: 'Deux Lits Simples',
    price: '35 000 FCFA',
    priceEur: '≈ 53 €',
    image: '/images/image-pertinant/02-chambres-et-suites/08_chambre_twin_deux_lits_4k.jpg',
    status: 'Dernière chambre libre',
    statusColor: 'bg-amber-500',
    description: 'Idéale pour collègues ou amis en déplacement professionnel ou culturel à Ouagadougou. Deux lits simples indépendants et confort supérieur.',
    features: ['2 Lits Simples', 'Climatisation', 'Wi-Fi Fibre', 'Coffre-fort', 'Espace Bagages'],
  },
]

function ChambresPage() {
  return (
    <div className="min-h-screen bg-stone-950 text-white">
      <Navbar isVisible={true} />

      <main className="max-w-7xl mx-auto px-6 sm:px-10 pt-32 pb-24">
        {/* En-tête de la Page Chambres */}
        <div className="max-w-3xl mb-16">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-400/10 border border-amber-400/20 text-amber-300 font-mono text-xs uppercase tracking-[0.2em] mb-4">
            Collection d’Hébergements
          </div>
          <h1 className="text-4xl sm:text-6xl font-serif text-white tracking-tight">
            Chambres, Suites & <span className="italic font-light text-amber-300">Bungalows</span>
          </h1>
          <p className="mt-4 text-stone-300 font-sans text-base sm:text-lg leading-relaxed">
            Chaque chambre est une pièce unique alliant la fraîcheur de l’architecture bioclimatique sahélienne et les commodités hôtelières les plus exigeantes.
          </p>
        </div>

        {/* Grille des Chambres */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12">
          {CHAMBRES.map((room) => (
            <div
              key={room.id}
              className="group bg-stone-900/60 border border-white/10 rounded-3xl overflow-hidden hover:border-amber-400/40 transition-all duration-300 flex flex-col justify-between shadow-xl"
            >
              <div>
                {/* Photo 4K de la chambre */}
                <div className="relative w-full h-72 sm:h-80 overflow-hidden bg-black">
                  <img
                    src={room.image}
                    alt={room.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                  
                  {/* Badge statut disponibilité */}
                  <div className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-stone-950/80 backdrop-blur-md border border-white/10 text-xs font-mono">
                    <span className={`w-2 h-2 rounded-full ${room.statusColor}`} />
                    <span>{room.status}</span>
                  </div>

                  {/* Prix en superposition */}
                  <div className="absolute bottom-4 right-4 text-right">
                    <span className="text-xs font-mono text-stone-300 block">Par nuitée</span>
                    <span className="text-xl font-bold font-mono text-white">{room.price}</span>
                    <span className="text-xs font-mono text-amber-300/80 block">{room.priceEur}</span>
                  </div>
                </div>

                {/* Détails & Description */}
                <div className="p-6 sm:p-8">
                  <span className="text-xs font-mono uppercase tracking-[0.15em] text-amber-400 block mb-1">
                    {room.type}
                  </span>
                  <h2 className="text-2xl font-serif text-white font-normal mb-3">{room.name}</h2>
                  <p className="text-stone-300 text-sm leading-relaxed mb-6 font-light">{room.description}</p>

                  {/* Équipements inclus */}
                  <div className="grid grid-cols-2 gap-2.5 pt-4 border-t border-white/10 text-xs text-stone-300 font-sans">
                    {room.features.map((feat, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <span className="w-1 h-1 rounded-full bg-amber-400" />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Bouton Réserver Directement cette chambre */}
              <div className="p-6 sm:p-8 pt-0">
                <Link
                  to="/reservation"
                  search={{ chambre: room.id }}
                  className="w-full inline-flex items-center justify-center gap-2 py-3.5 rounded-full bg-white text-stone-950 hover:bg-amber-300 font-sans text-xs uppercase tracking-[0.15em] font-semibold transition-all duration-200 shadow-md hover:scale-[1.01]"
                >
                  <span>Réserver cette chambre</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}
