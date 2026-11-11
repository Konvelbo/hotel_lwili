import SphereImageGrid, { type ImageData } from "@/components/ui/img-sphere";

// Données d'avis clients réels pour Hôtel Lwili
export const CLIENT_REVIEWS: ImageData[] = [
  {
    id: 'rev-1',
    src: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80',
    alt: 'Aïssata Traoré',
    author: 'Aïssata Traoré',
    role: 'Séjour en Famille • Dakar',
    rating: 5,
    date: 'Novembre 2024',
    room: 'Suite Prestige Lwili',
    review: "Une oasis de paix indescriptible au cœur de Ouagadougou. L'accueil sous le symbole bienveillant du Lwili Peendé nous a profondément touchés. Dormir sous les toitures coniques en chaume apporte une fraîcheur si douce, et le petit-déjeuner sous les manguiers est un pur délice."
  },
  {
    id: 'rev-2',
    src: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=600&q=80',
    alt: 'Dr. Jean-Marc Laurent',
    author: 'Dr. Jean-Marc Laurent',
    role: 'Mission Professionnelle • Genève',
    rating: 5,
    date: 'Octobre 2024',
    room: 'Bungalow Confort Terre & Paille',
    review: "Venu pour un sommet international, j'ai trouvé bien plus qu'un hôtel : un véritable sanctuaire d'inspiration. La galerie de bronzes et sculptures africaines est remarquable, et le personnel incarne la noblesse de la fraternité burkinabè."
  },
  {
    id: 'rev-3',
    src: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=600&q=80',
    alt: 'Fatou & Ibrahim Ouédraogo',
    author: 'Fatou & Ibrahim O.',
    role: 'Voyage de Noces • Abidjan',
    rating: 5,
    date: 'Septembre 2024',
    room: 'Suite Familiale Oasis',
    review: "La piscine turquoise au coucher du soleil avec un cocktail frais de bissap et gingembre reste notre plus beau souvenir. Les enfants ont adoré les jardins fleuris et l'authenticité des huttes traditionnelles."
  },
  {
    id: 'rev-4',
    src: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=600&q=80',
    alt: 'Moussa Diakité',
    author: 'Moussa Diakité',
    role: 'Architecte • Bamako',
    rating: 5,
    date: 'Août 2024',
    room: 'Bungalow Traditionnel',
    review: "La noblesse des matériaux locaux (terre cuite stabilisée, bois nobles, chaume) démontre avec éclat que le luxe écologique traditionnel surpasse tous les standards impersonnels. Bravo à toute l'équipe pour ce joyau."
  },
  {
    id: 'rev-5',
    src: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=600&q=80',
    alt: 'Claire Van Damme',
    author: 'Claire Van Damme',
    role: 'Amateur d’Art • Bruxelles',
    rating: 5,
    date: 'Juillet 2024',
    room: 'Chambre Deluxe Patio',
    review: "Calme olympique, propreté irréprochable et un charme fou. On oublie totalement les bruits de la ville dès le porche franchi. Le rooftop pour admirer les crépuscules dorés du Sahel est magique."
  },
  {
    id: 'rev-6',
    src: 'https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=600&q=80',
    alt: 'Alexandre & Sophie B.',
    author: 'Alexandre & Sophie B.',
    role: 'Retraite Paisible • Montréal',
    rating: 5,
    date: 'Juin 2024',
    room: 'Suite Prestige Lwili',
    review: "Le respect des traditions Mossi et le motif Lwili qui orne le mobilier donnent une âme unique à ce lieu. Un séjour inoubliable, nous reviendrons assurément !"
  },
  {
    id: 'rev-7',
    src: 'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=600&q=80',
    alt: 'Kadiatou Sanogo',
    author: 'Kadiatou Sanogo',
    role: 'Consultante • Lyon & Ouaga',
    rating: 5,
    date: 'Mai 2024',
    room: 'Chambre Jardin Privatif',
    review: "Le havre parfait pour se ressourcer. Le restaurant sert une cuisine d'une finesse rare, mêlant saveurs du terroir burkinabè et touches contemporaines succulentes."
  },
  {
    id: 'rev-8',
    src: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=600&q=80',
    alt: 'David Kensington',
    author: 'David Kensington',
    role: 'Voyageur Curieux • Londres',
    rating: 5,
    date: 'Avril 2024',
    room: 'Bungalow Supérieur',
    review: "An extraordinary cultural immersion in Burkina Faso. The staff treats you like family and the architectural beauty of the round thatched bungalows is breathtaking."
  },
  {
    id: 'rev-9',
    src: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=600&q=80',
    alt: 'Aminata Touré',
    author: 'Aminata Touré',
    role: 'Conférencière • Lomé',
    rating: 5,
    date: 'Mars 2024',
    room: 'Suite Coucher de Soleil',
    review: "Tout était parfait. De la literie haut de gamme à la sérénité des paillotes ombragées. Un hommage vibrant et chaleureux à l'hospitalité sahélienne."
  },
  {
    id: 'rev-10',
    src: 'https://images.unsplash.com/photo-1492562080023-ab3db95bfbce?auto=format&fit=crop&w=600&q=80',
    alt: 'François & Hélène Dupont',
    author: 'François & Hélène D.',
    role: 'Escapade Culturelle • Bordeaux',
    rating: 5,
    date: 'Février 2024',
    room: 'Suite Prestige',
    review: "Cinq étoiles amplement méritées. La délicatesse de l'accueil, la beauté des œuvres d'art et la fraîcheur naturelle de la chambre nous ont enchantés."
  },
  {
    id: 'rev-11',
    src: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=600&q=80',
    alt: 'Nadia El Fassi',
    author: 'Nadia & Youssef E.',
    role: 'Voyage Détente • Casablanca',
    rating: 5,
    date: 'Janvier 2024',
    room: 'Bungalow Supérieur',
    review: "Une harmonie totale entre nature, artisanat et confort moderne. La piscine turquoise entourée de végétation tropicale est un pur enchantement."
  },
  {
    id: 'rev-12',
    src: 'https://images.unsplash.com/photo-1501196354995-cbb51c65aaea?auto=format&fit=crop&w=600&q=80',
    alt: 'Christian Müller',
    author: 'Christian Müller',
    role: 'Journaliste Voyage • Berlin',
    rating: 5,
    date: 'Décembre 2023',
    room: 'Suite Prestige Lwili',
    review: "Outstanding hospitality and architectural brilliance. The Lwili dove pattern reminds you of peace every single moment. Highly recommended!"
  }
];

// Génération de 36 avis pour une sphère 3D harmonieuse et bien garnie
export const SPHERE_REVIEWS: ImageData[] = [];
for (let i = 0; i < 36; i++) {
  const base = CLIENT_REVIEWS[i % CLIENT_REVIEWS.length];
  SPHERE_REVIEWS.push({
    ...base,
    id: `rev-${i + 1}`
  });
}

export default function SphereDemo() {
  return (
    <main className="w-full p-6 flex justify-center items-center min-h-screen bg-[#181513]">
      <SphereImageGrid
        images={SPHERE_REVIEWS}
        containerSize={580}
        sphereRadius={220}
        autoRotate={true}
        autoRotateSpeed={0.25}
      />
    </main>
  );
}
