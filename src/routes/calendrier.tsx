import { createFileRoute, Link } from '@tanstack/react-router'
import { Navbar } from '../components/navigation/Navbar'
import { Footer } from '#/components/sections/footer'
import { HotelCalendar } from '@/components/comp-542'
import { Button } from '@/components/ui/button'
import { VitrineCtaLink } from '@/components/common/VitrineCtaLink'
import { usePublicVitrineConfig } from '@/lib/use-public-vitrine-config'
import { buildWhatsAppUrl } from '@/lib/whatsapp'
import { ArrowUpRight, MessageCircle, ShieldCheck } from 'lucide-react'

export const Route = createFileRoute('/calendrier')({
  component: CalendrierPage,
  validateSearch: (search: Record<string, unknown>): { chambre?: string } => ({
    chambre: typeof search.chambre === 'string' ? search.chambre : undefined,
  }),
})

function CalendrierPage() {
  const { chambre } = Route.useSearch()
  const { hotel, cta } = usePublicVitrineConfig()

  return (
    <div className="min-h-screen bg-[#faf8f5] font-sans text-[#181513]">
      <Navbar isVisible={true} />

      {/* En-tête éditorial sombre (harmonie avec /chambres & lisibilité Navbar blanche) */}
      <header className="relative overflow-hidden border-b border-stone-800 bg-[#141210] pt-28 pb-14 text-white sm:pt-36 sm:pb-16">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-center bg-repeat opacity-15"
          style={{
            backgroundImage: "url('/images/lwili-pattern.webp')",
            backgroundSize: '260px auto',
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#141210]/85 via-[#141210]/90 to-[#141210]"
        />

        <div className="relative z-10 mx-auto max-w-[1600px] px-4 sm:px-8 lg:px-12">
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <nav aria-label="Fil d'Ariane" className="mb-3 flex items-center gap-2 font-sans text-xs text-stone-300">
                <Link className="hover:text-white transition-colors" to="/">
                  Accueil
                </Link>
                <span aria-hidden="true" className="text-stone-500">/</span>
                <span className="text-amber-300">Calendrier</span>
              </nav>
              <h1 className="font-serif text-4xl font-normal leading-[1.1] tracking-[-0.015em] text-white sm:text-5xl lg:text-6xl">
                Calendrier des{' '}
                <br className="hidden lg:inline" />
                <span className="font-normal text-amber-300">
                  disponibilités
                </span>
              </h1>
              <p className="mt-4 max-w-lg font-sans text-sm font-normal leading-relaxed text-stone-200 sm:text-[15.5px]">
                Consultez l’occupation de nos bungalows en terre cuite, suites
                prestige et chambres Faso Dan Fani. Sélectionnez une date
                d’arrivée directement sur le calendrier pour réserver au
                meilleur tarif direct, sans commission.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-none border border-white/15 bg-white/5 px-4 py-2.5 text-xs text-stone-200">
                <span className="block text-xs uppercase tracking-[0.1em] text-stone-300">
                  Horaires standards
                </span>
                <span className="text-sm font-semibold tabular-nums text-white">
                  Arrivée {hotel.checkInTime.replace(':', 'h')} · Départ{' '}
                  {hotel.checkOutTime.replace(':', 'h')}
                </span>
              </div>
              {cta.calendrierHeader.enabled && (
                <Button asChild variant="terracotta" className="group h-[54px] px-6">
                  <VitrineCtaLink
                    href={cta.calendrierHeader.href}
                    whatsappPhone={hotel.whatsappPhone}
                    whatsappMessage={cta.floatingWhatsApp.message}
                  >
                    <span>{cta.calendrierHeader.label}</span>
                    <ArrowUpRight className="ml-1.5 h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </VitrineCtaLink>
                </Button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Corps principal : Composant Calendrier comp-542 */}
      <main className="mx-auto max-w-[1600px] px-4 py-10 sm:px-8 sm:py-14 lg:px-12">
        <HotelCalendar
          initialRoomSlug={chambre || 'all'}
          mode="public"
        />

        {/* Bloc réassurance réservation directe */}
        <section className="mt-12 grid grid-cols-1 gap-6 border border-stone-200 bg-white p-6 sm:p-8 lg:grid-cols-12 lg:items-center">
          <div className="space-y-2.5 lg:col-span-8">
            <h2 className="font-serif text-2xl font-normal text-[#181513]">
              Besoin d’un séjour groupe, d’un long séjour ou d’une arrivée tardive ?
            </h2>
            <p className="max-w-lg text-sm leading-relaxed text-stone-600">
              Notre réception à Dapoya est ouverte 24h/24 et répond en quelques
              minutes sur WhatsApp pour bloquer plusieurs chambres ou organiser
              votre navette depuis l’aéroport international Thomas Sankara.
            </p>
            <div className="flex items-center gap-2 pt-1 text-xs font-medium text-[#b45309]">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Garantie Zéro Double Réservation &amp; Meilleur Tarif Direct</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
            <Button asChild variant="outline">
              <Link to="/chambres">Explorer les chambres</Link>
            </Button>
            {cta.calendrierGroupWhatsApp.enabled && (
              <Button asChild variant="default">
                <a
                  href={buildWhatsAppUrl(
                    cta.calendrierGroupWhatsApp.message,
                    hotel.whatsappPhone,
                  )}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  <MessageCircle className="mr-2 h-4 w-4" />
                  <span>{cta.calendrierGroupWhatsApp.label}</span>
                </a>
              </Button>
            )}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
