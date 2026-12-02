import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import {
  ArrowUpRight,
  ChevronDown,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Mail,
} from 'lucide-react'
import { Navbar } from '../components/navigation/Navbar'
import { Footer } from '#/components/sections/footer'
import { Button } from '@/components/ui/button'
import { VitrineCtaLink } from '@/components/common/VitrineCtaLink'
import {
  EditorialHeroBackdrop,
  EditorialTitleWord,
} from '@/components/common/EditorialHeroBackdrop'
import {
  LWILI_FAQ,
  LWILI_SERVICES,
} from '@/components/services/lwili-services-data'
import { usePublicVitrineConfig } from '@/lib/use-public-vitrine-config'
import { buildWhatsAppUrl } from '@/lib/whatsapp'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/services')({
  component: ServicesPage,
})

function ServicesPage() {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0)
  const { hotel, cta } = usePublicVitrineConfig()

  return (
    <div className="min-h-screen bg-[#faf8f5] font-sans text-[#181513]">
      <Navbar isVisible={true} />

      <header className="relative overflow-hidden border-b border-stone-800 bg-[#141210] pt-28 pb-14 text-white sm:pt-36 sm:pb-16">
        <EditorialHeroBackdrop />
        <div className="relative z-10 mx-auto max-w-[1440px] px-4 sm:px-8 lg:px-12">
          <nav
            aria-label="Fil d'Ariane"
            className="lwili-ch-slide-r mb-3 flex items-center gap-2 font-sans text-xs text-stone-300"
            style={{ animationDelay: '80ms' }}
          >
            <Link className="hover:text-white transition-colors" to="/">
              Accueil
            </Link>
            <span aria-hidden="true" className="text-stone-500">/</span>
            <span className="text-amber-300">Services &amp; FAQ</span>
          </nav>
          <h1 className="font-serif text-4xl font-normal leading-[1.14] tracking-[-0.015em] text-white sm:text-5xl lg:text-6xl">
            <EditorialTitleWord delayMs={120}>Services,</EditorialTitleWord>{' '}
            <EditorialTitleWord delayMs={240}>FAQ &amp;</EditorialTitleWord>{' '}
            <EditorialTitleWord
              accent
              delayMs={360}
              underline
              underlineDelayMs={560}
            >
              Conditions
            </EditorialTitleWord>
          </h1>
          <p
            className="lwili-ch-rise mt-5 max-w-[60ch] text-sm font-normal leading-relaxed text-stone-200 sm:text-base"
            style={{ animationDelay: '420ms' }}
          >
            Tout ce qu’il faut savoir pour préparer votre séjour à la Résidence
            Hôtel Lwili, au cœur du quartier Dapoya à Ouagadougou.
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] space-y-16 px-4 py-12 sm:px-8 sm:py-16 lg:px-12">
        {/* 1. Grille des services */}
        <section id="services-residence" className="scroll-mt-24">
          <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-serif text-3xl font-normal text-[#181513]">
                Confort sahélien &amp; services 24h/24
              </h2>
              <p className="mt-1 text-sm text-stone-600">
                Prestations incluses et services personnalisés à la résidence.
              </p>
            </div>
            {cta.servicesHeader.enabled && (
              <Button asChild variant="terracotta" className="group">
                <VitrineCtaLink
                  href={cta.servicesHeader.href}
                  whatsappPhone={hotel.whatsappPhone}
                  whatsappMessage={cta.floatingWhatsApp.message}
                  className="inline-flex items-center gap-2"
                >
                  <span>{cta.servicesHeader.label}</span>
                  <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </VitrineCtaLink>
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {LWILI_SERVICES.map((service) => (
              <article
                className="flex flex-col justify-between border border-stone-200 bg-white p-6"
                key={service.title}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#b45309]">
                      {service.category}
                    </span>
                    <span
                      className={cn(
                        'border px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.06em]',
                        service.included
                          ? 'border-emerald-700/20 bg-emerald-50 text-emerald-800'
                          : 'border-stone-200 bg-[#faf8f5] text-stone-700',
                      )}
                    >
                      {service.included ? 'Inclus' : 'Sur demande'}
                    </span>
                  </div>
                  <h3 className="mt-3 font-serif text-xl font-normal text-[#181513]">
                    {service.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-stone-600 sm:text-sm">
                    {service.description}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* 2. FAQ + Politique d'annulation */}
        <section id="faq-acces" className="grid grid-cols-1 gap-8 scroll-mt-24 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="mb-6 font-serif text-3xl font-normal text-[#181513]">
              FAQ Voyageurs
            </h2>

            <div className="divide-y divide-stone-200 border border-stone-200 bg-white">
              {LWILI_FAQ.map((entry, idx) => {
                const isOpen = openFaqIdx === idx
                return (
                  <div key={entry.question}>
                    <button
                      aria-expanded={isOpen}
                      className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4 text-left font-serif text-base font-normal text-[#181513] hover:bg-[#faf8f5]"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      type="button"
                    >
                      <span>{entry.question}</span>
                      <ChevronDown
                        className={cn(
                          'h-4 w-4 shrink-0 text-stone-600 transition-transform',
                          isOpen && 'rotate-180 text-[#b45309]',
                        )}
                      />
                    </button>
                    {isOpen && (
                      <div className="border-t border-stone-100 bg-[#faf8f5] px-5 py-4 text-xs leading-relaxed text-stone-700 sm:text-sm">
                        <p className="max-w-lg">{entry.answer}</p>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* Politique d'annulation & Contact Dapoya */}
          <div className="space-y-6 lg:col-span-5">
            <div className="border border-stone-200 bg-white p-6">
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.14em] text-[#b45309]">
                <ShieldCheck className="h-4 w-4" />
                <span>Politique d’annulation &amp; Conditions</span>
              </div>
              <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-stone-700 sm:text-sm">
                <li>
                  • <strong>Annulation gratuite</strong> jusqu’à{' '}
                  {hotel.freeCancelHours}h avant l’arrivée (
                  {hotel.checkInTime.replace(':', 'h')} UTC).
                </li>
                <li>
                  • <strong>Annulation tardive</strong> (&lt;{' '}
                  {hotel.freeCancelHours}h) : pénalité de{' '}
                  {hotel.lateCancelPenaltyPct} % du montant total.
                </li>
                <li>
                  • <strong>Tarif figé</strong> : le prix confirmé sur votre
                  code ne change jamais après réservation.
                </li>
                <li>
                  • <strong>Données personnelles</strong> : collecte minimale
                  (nom, téléphone, email), suppression possible sur simple
                  demande à la réception.
                </li>
              </ul>
            </div>

            <div className="border border-stone-200 bg-white p-6">
              <h3 className="font-serif text-2xl font-normal text-[#181513]">
                {hotel.name}
              </h3>
              <p className="mt-1 text-xs font-medium uppercase tracking-[0.12em] text-[#b45309]">
                Contact &amp; Accès Dapoya
              </p>
              <div className="mt-4 space-y-3 text-xs text-stone-700 sm:text-sm">
                <p className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#b45309]" />
                  <span>{hotel.address}</span>
                </p>
                <p className="flex items-center gap-2.5 tabular-nums">
                  <Phone className="h-4 w-4 shrink-0 text-[#b45309]" />
                  <a
                    href={`tel:${hotel.phone.replace(/\s+/g, '')}`}
                    className="hover:text-[#b45309] transition-colors"
                  >
                    {hotel.phone}
                  </a>
                </p>
                <p className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-[#b45309]" />
                  <a
                    href={`mailto:${hotel.email}`}
                    className="hover:text-[#b45309] transition-colors"
                  >
                    {hotel.email}
                  </a>
                </p>
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                <Button asChild size="sm" variant="terracotta">
                  <a
                    href={buildWhatsAppUrl(
                      'Bonjour Résidence Hôtel Lwili, j’ai une question sur vos services.',
                      hotel.whatsappPhone,
                    )}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    <MessageCircle className="mr-2 h-4 w-4" />
                    <span>Écrire sur WhatsApp</span>
                  </a>
                </Button>
                <Button asChild size="sm" variant="outline">
                  <a
                    href="https://maps.google.com/?q=12.3821001,-1.5219597"
                    rel="noreferrer"
                    target="_blank"
                  >
                    Voir sur Google Maps
                  </a>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
