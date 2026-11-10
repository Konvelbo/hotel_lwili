import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { Navbar } from '../components/navigation/Navbar'
import { Calendar, Users, CheckCircle2, MessageCircle, Mail, Phone, ShieldCheck } from 'lucide-react'

export const Route = createFileRoute('/reservation')({
  component: ReservationPage,
  validateSearch: (search: Record<string, unknown>) => {
    return {
      chambre: (search.chambre as string) || 'suite-prestige',
    }
  },
})

function ReservationPage() {
  const search = Route.useSearch()
  const [selectedRoom, setSelectedRoom] = useState(search.chambre || 'suite-prestige')
  const [checkIn, setCheckIn] = useState('')
  const [checkOut, setCheckOut] = useState('')
  const [guests, setGuests] = useState('2')
  const [guestName, setGuestName] = useState('')
  const [guestEmail, setGuestEmail] = useState('')
  const [guestPhone, setGuestPhone] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const ROOM_OPTIONS = [
    { id: 'suite-prestige', label: 'Suite Prestige Traditionnelle', price: 45000 },
    { id: 'bungalow-briques', label: 'Bungalow Confort Authentique', price: 38000 },
    { id: 'chambre-danfani', label: 'Chambre Charme Faso Dan Fani', price: 40000 },
    { id: 'chambre-twin', label: 'Chambre Double Twin', price: 35000 },
  ]

  const currentRoom = ROOM_OPTIONS.find((r) => r.id === selectedRoom) || ROOM_OPTIONS[0]

  const handleWhatsAppReservation = () => {
    const text = encodeURIComponent(
      `Bonjour Hôtel Lwili, je souhaite réserver :\n\n- Hébergement : ${currentRoom.label}\n- Arrivée : ${checkIn || 'À définir'}\n- Départ : ${checkOut || 'À définir'}\n- Voyageurs : ${guests}\n- Nom : ${guestName || 'Non précisé'}\n\nMerci de me confirmer la disponibilité !`
    )
    window.open(`https://wa.me/22670000000?text=${text}`, '_blank')
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
  }

  return (
    <div className="min-h-screen bg-stone-950 text-white">
      <Navbar isVisible={true} />

      <main className="max-w-7xl mx-auto px-6 sm:px-10 pt-32 pb-24">
        <div className="max-w-3xl mb-12">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-none bg-amber-400/10 border border-amber-400/20 text-amber-300 font-mono text-xs uppercase tracking-[0.2em] mb-4">
            Réservation Directe Sans Frais
          </div>
          <h1 className="text-4xl sm:text-6xl font-serif text-white tracking-tight">
            Planifiez votre <span className="italic font-light text-amber-300">séjour</span>
          </h1>
          <p className="mt-4 text-stone-300 font-sans text-base sm:text-lg">
            Réservez en direct sans intermédiaire : meilleur tarif garanti, accueil personnalisé et navette aéroport offerte.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Formulaire de réservation */}
          <div className="lg:col-span-7 bg-stone-900/60 border border-white/10 rounded-none p-6 sm:p-10 shadow-2xl">
            {submitted ? (
              <div className="text-center py-12">
                <div className="w-16 h-16 rounded-none bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto mb-6 border border-emerald-500/30">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h3 className="font-serif text-3xl text-white mb-3">Demande transmise avec succès</h3>
                <p className="text-stone-300 max-w-md mx-auto text-sm leading-relaxed mb-8">
                  Notre équipe de conciergerie a bien reçu votre demande pour {currentRoom.label}. Nous vous contacterons sous 2 heures pour la confirmation.
                </p>
                <button
                  onClick={() => setSubmitted(false)}
                  className="px-6 py-3 rounded-none bg-white text-stone-950 font-mono text-xs uppercase tracking-wider font-semibold"
                >
                  Effectuer une autre réservation
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-stone-300 mb-2">
                    Sélectionnez votre Hébergement
                  </label>
                  <select
                    value={selectedRoom}
                    onChange={(e) => setSelectedRoom(e.target.value)}
                    className="w-full bg-stone-950 border border-white/15 rounded-none px-4 py-3.5 text-white font-sans focus:outline-none focus:border-amber-400"
                  >
                    {ROOM_OPTIONS.map((room) => (
                      <option key={room.id} value={room.id} className="bg-stone-950 text-white">
                        {room.label} — {room.price.toLocaleString()} FCFA / nuit
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-stone-300 mb-2">
                      Date d'Arrivée
                    </label>
                    <input
                      type="date"
                      required
                      value={checkIn}
                      onChange={(e) => setCheckIn(e.target.value)}
                      className="w-full bg-stone-950 border border-white/15 rounded-none px-4 py-3 text-white font-sans focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-stone-300 mb-2">
                      Date de Départ
                    </label>
                    <input
                      type="date"
                      required
                      value={checkOut}
                      onChange={(e) => setCheckOut(e.target.value)}
                      className="w-full bg-stone-950 border border-white/15 rounded-none px-4 py-3 text-white font-sans focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-mono uppercase tracking-wider text-stone-300 mb-2">
                    Nombre d'Hôtes
                  </label>
                  <select
                    value={guests}
                    onChange={(e) => setGuests(e.target.value)}
                    className="w-full bg-stone-950 border border-white/15 rounded-none px-4 py-3 text-white font-sans focus:outline-none focus:border-amber-400"
                  >
                    <option value="1">1 Adulte</option>
                    <option value="2">2 Adultes</option>
                    <option value="3">3 Personnes</option>
                    <option value="4">Famille (4 personnes)</option>
                  </select>
                </div>

                <div className="pt-4 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-stone-300 mb-2">
                      Nom complet
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ex : Jean Dupont"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      className="w-full bg-stone-950 border border-white/15 rounded-none px-4 py-3 text-white font-sans focus:outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono uppercase tracking-wider text-stone-300 mb-2">
                      Adresse Email
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="jean.dupont@email.com"
                      value={guestEmail}
                      onChange={(e) => setGuestEmail(e.target.value)}
                      className="w-full bg-stone-950 border border-white/15 rounded-none px-4 py-3 text-white font-sans focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-4 pt-4">
                  <button
                    type="submit"
                    className="flex-1 py-4 rounded-none bg-white text-stone-950 hover:bg-amber-300 font-sans text-xs uppercase tracking-[0.15em] font-bold transition-all duration-200 shadow-xl"
                  >
                    Confirmer la réservation
                  </button>

                  <button
                    type="button"
                    onClick={handleWhatsAppReservation}
                    className="inline-flex items-center justify-center gap-2 px-6 py-4 rounded-none bg-emerald-600 hover:bg-emerald-500 text-white font-sans text-xs uppercase tracking-[0.15em] font-semibold transition-all duration-200"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp Direct</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Récapitulatif et Réassurance internationale */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-stone-900/40 border border-white/10 rounded-none p-6 sm:p-8">
              <h3 className="font-serif text-xl text-white mb-4">Récapitulatif de votre choix</h3>
              <div className="space-y-3 font-mono text-xs text-stone-300 pb-4 border-b border-white/10">
                <div className="flex justify-between">
                  <span>Hébergement :</span>
                  <span className="text-white font-sans font-medium">{currentRoom.label}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tarif par nuitée :</span>
                  <span className="text-amber-300 font-bold">{currentRoom.price.toLocaleString()} FCFA</span>
                </div>
                <div className="flex justify-between">
                  <span>Équivalent EUR :</span>
                  <span className="text-stone-400">≈ {Math.round(currentRoom.price / 655.957)} €</span>
                </div>
                <div className="flex justify-between">
                  <span>Petit-déjeuner :</span>
                  <span className="text-emerald-400">Inclus chaque matin</span>
                </div>
              </div>

              <div className="mt-6 space-y-3.5 text-xs text-stone-300">
                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>Sécurité 24h/24 et gardiennage permanent dans un quartier résidentiel calme.</span>
                </div>
                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>Groupe électrogène autonome & réserve d'eau assurant une continuité de service totale.</span>
                </div>
                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>Wi-Fi Fibre optique haute vitesse couvrant l'ensemble des bungalows et terrasses.</span>
                </div>
              </div>
            </div>

            <div className="bg-stone-900/40 border border-white/10 rounded-none p-6 text-xs font-mono text-stone-400 flex items-center justify-between">
              <span>Besoin d'un renseignement immédiat ?</span>
              <a
                href="tel:+22670000000"
                className="text-amber-300 hover:underline flex items-center gap-1.5"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>+226 70 XX XX XX</span>
              </a>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
