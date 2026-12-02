/**
 * PAGE ARCHIVÉE — INACTIVE SUR LA VITRINE PUBLIQUE
 *
 * Cette page (`/calendrier`) a été retirée de `src/routes/` et déplacée ici
 * (`src/inactif/calendrier/calendrier.tsx`) afin qu’elle ne soit plus exposée ni
 * accessible aux visiteurs de la vitrine publique.
 *
 * Le calendrier d’administration (`src/routes/$portalSlug/admin/calendrier.tsx`)
 * reste quant à lui pleinement actif pour la réception.
 *
 * Pour réactiver cette page un jour : la replacer dans `src/routes/calendrier.tsx`
 * et rétablir les liens souhaités dans la navigation.
 */

import { createFileRoute, Link } from '@tanstack/react-router'
import { Navbar } from '@/components/navigation/Navbar'
import { Footer } from '#/components/sections/footer'
import { HotelCalendar } from '@/components/comp-542'
import { Button } from '@/components/ui/button'
import { VitrineCtaLink } from '@/components/common/VitrineCtaLink'
import {
  EditorialHeroBackdrop,
  EditorialTitleWord,
} from '@/components/common/EditorialHeroBackdrop'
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

      {/* En-tête éditorial sombre (chorégraphie architecturale GPU identique à /chambres) */}
      <header className="relative overflow-hidden border-b border-stone-800 bg-[#141210] pt-28 pb-14 text-white sm:pt-36 sm:pb-16">
        <EditorialHeroBackdrop />

        <div className="relative z-10 mx-auto max-w-[1600px] px-4 sm:px-8 lg:px-12">
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
            <div className="max-w-3xl">
              <nav
                aria-label="Fil d'Ariane"
                className="lwili-ch-slide-r mb-3 flex items-center gap-2 font-sans text-xs text-stone-300"
                style={{ animationDelay: '80ms' }}
              >
                <Link className="hover:text-white transition-colors" to="/">
                  Accueil
                </Link>
                <span aria-hidden="true" className="text-stone-500">/</span>
                <span className="text-amber-300">Calendrier</span>
              </nav>
              <h1 className="font-serif text-4xl font-normal leading-[1.14] tracking-[-0.015em] text-white sm:text-5xl lg:text-6xl">
                <EditorialTitleWord delayMs={120}>Calendrier</EditorialTitleWord>{' '}
                <EditorialTitleWord delayMs={240}>des</EditorialTitleWord>{' '}
                <br className="hidden lg:inline" />
                <EditorialTitleWord
                  accent
                  delayMs={360}
                  underline
                  underlineDelayMs={560}
                >
                  disponibilités
                </EditorialTitleWord>
              </h1>
              <p
                className="lwili-ch-rise mt-5 max-w-lg font-sans text-sm font-normal leading-relaxed text-stone-200 sm:text-base"
                style={{ animationDelay: '420ms' }}
              >
                Consultez l’occupation de nos bungalows en terre cuite, suites
                prestige et chambres Faso Dan Fani. Sélectionnez une date
                d’arrivée directement sur le calendrier pour réserver au
                meilleur tarif direct, sans commission.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div
                className="lwili-ch-shutter-up relative rounded-none border border-white/15 bg-white/5 px-4 py-2.5 text-xs text-stone-200"
                style={{ animationDelay: '380ms' }}
              >
                <span
                  aria-hidden="true"
                  className="lwili-ch-search-rule-x pointer-events-none absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-[#fcd34d] via-[#b45309] to-transparent"
                  style={{ animationDelay: '540ms' }}
                />
                <span className="block text-xs uppercase tracking-[0.1em] text-stone-300">
                  Horaires standards
                </span>
                <span className="text-sm font-semibold tabular-nums text-white">
                  Arrivée {hotel.checkInTime.replace(':', 'h')} · Départ{' '}
                  {hotel.checkOutTime.replace(':', 'h')}
                </span>
              </div>
              {cta.calendrierHeader.enabled && (
                <div
                  className="lwili-ch-shutter-right inline-flex"
                  style={{ animationDelay: '500ms' }}
                >
                  <Button
                    asChild
                    variant="terracotta"
                    className="group relative h-[54px] overflow-hidden rounded-none px-6"
                  >
                    <VitrineCtaLink
                      href={cta.calendrierHeader.href}
                      whatsappPhone={hotel.whatsappPhone}
                      whatsappMessage={cta.floatingWhatsApp.message}
                      className="inline-flex items-center gap-1.5"
                    >
                      <span
                        aria-hidden="true"
                        className="lwili-ch-cta-sheen pointer-events-none absolute inset-y-0 -left-1/3 w-1/2 bg-gradient-to-r from-transparent via-amber-200/35 to-transparent"
                        style={{ animationDelay: '1080ms' }}
                      />
                      <span className="relative z-10">
                        {cta.calendrierHeader.label}
                      </span>
                      <ArrowUpRight className="relative z-10 h-4 w-4 transition-transform duration-300 ease-out group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                    </VitrineCtaLink>
                  </Button>
                </div>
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
