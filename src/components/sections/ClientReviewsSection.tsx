import { useState } from 'react'
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Quote,
  Star,
} from 'lucide-react'
import { SphereImageGrid, type ImageData } from '@/components/ui/img-sphere'
import {
  GOOGLE_CLIENT_REVIEWS,
  GOOGLE_MAPS_REVIEWS_META,
  GOOGLE_SPHERE_REVIEWS,
} from '@/lib/reviews/google-maps-reviews'
import { cn } from '@/lib/utils'

export function ClientReviewsSection() {
  const [activeIndex, setActiveIndex] = useState(0)
  const spotlightReview = GOOGLE_CLIENT_REVIEWS[activeIndex] ?? GOOGLE_CLIENT_REVIEWS[0]

  const handleSelectFromSphere = (img: ImageData) => {
    const matchIndex = GOOGLE_CLIENT_REVIEWS.findIndex(
      (r) => r.author === img.author && r.date === img.date,
    )
    if (matchIndex >= 0) {
      setActiveIndex(matchIndex)
    }
  }

  const handlePrev = () => {
    setActiveIndex((prev) =>
      prev === 0 ? GOOGLE_CLIENT_REVIEWS.length - 1 : prev - 1,
    )
  }

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % GOOGLE_CLIENT_REVIEWS.length)
  }

  const ratingValue = spotlightReview.rating ?? 5

  return (
    <section
      id="avis-clients"
      className="relative z-20 py-24 sm:py-32 px-6 sm:px-12 bg-[#12100e] text-white border-t border-stone-800 overflow-hidden [content-visibility:auto] [contain-intrinsic-size:auto_760px]"
    >
      {/* Voile d'ambiance et motif de points subtils */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-10 pointer-events-none select-none bg-[radial-gradient(#b45309_1px,transparent_1px)] [background-size:24px_24px]"
      />

      <div className="max-w-7xl mx-auto relative z-10">
        {/* En-tête de section */}
        <div className="text-center max-w-3xl mx-auto mb-16 sm:mb-20">
          <h2 className="text-3xl sm:text-5xl font-serif text-white font-normal tracking-tight mb-4">
            L’Expérience Vécue par nos Hôtes
          </h2>
          <p className="text-stone-300 text-sm sm:text-base font-normal max-w-[58ch] mx-auto leading-relaxed">
            Découvrez les avis authentiques publiés par nos voyageurs sur Google
            Maps. Faites pivoter la sphère 3D ou parcourez les profils ci-contre.
          </p>
        </div>

        {/* Grille : Colonne Avis Sélectionné (Gauche) + Sphère 3D (Droite) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          {/* Colonne Gauche : Note Google Maps + Card de l'avis sélectionné */}
          <div className="lg:col-span-5 flex flex-col justify-between space-y-6">
            {/* Résumé réel Google Maps */}
            <div className="flex flex-wrap items-center justify-between gap-4 p-4 bg-stone-900/80 border border-stone-800 rounded-none">
              <div className="flex items-center gap-5">
                <div>
                  <div className="text-3xl font-sans tabular-nums text-white font-semibold tracking-tight">
                    {GOOGLE_MAPS_REVIEWS_META.overallRating
                      .toFixed(1)
                      .replace('.', ',')}
                    <span className="text-amber-400 text-lg font-normal">
                      /5
                    </span>
                  </div>
                  <div
                    className="flex items-center gap-1 mt-0.5"
                    aria-label={`Note Google Maps ${GOOGLE_MAPS_REVIEWS_META.overallRating} sur 5`}
                  >
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={cn(
                          'w-3.5 h-3.5',
                          i < Math.round(GOOGLE_MAPS_REVIEWS_META.overallRating)
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-stone-600',
                        )}
                      />
                    ))}
                  </div>
                </div>
                <div className="h-10 w-[1px] bg-stone-800" />
                <div className="text-xs font-sans tabular-nums text-stone-300 space-y-0.5">
                  <div className="text-white font-medium text-sm">
                    Avis Google Maps
                  </div>
                  <div>
                    {GOOGLE_MAPS_REVIEWS_META.totalReviews} avis publiés
                  </div>
                </div>
              </div>

              <a
                href={GOOGLE_MAPS_REVIEWS_META.googleMapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-sans font-medium uppercase tracking-[0.1em] text-amber-400 hover:text-amber-300 transition-colors underline underline-offset-4"
              >
                <span>Google Maps</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </div>

            {/* Card Témoignage Actif */}
            <div className="bg-[#181513] border border-amber-500/30 p-7 sm:p-8 rounded-none shadow-[0_20px_60px_rgba(0,0,0,0.5)] transition-all duration-300 relative">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-16 h-16 shrink-0 border-2 border-amber-500/50 rounded-none overflow-hidden bg-stone-900 shadow-md">
                  <img
                    src={spotlightReview.src}
                    alt={spotlightReview.alt || spotlightReview.author || ''}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover rounded-none"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1 mb-1">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={cn(
                          'w-4 h-4',
                          i < ratingValue
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-stone-700',
                        )}
                      />
                    ))}
                    <span className="text-xs font-sans tabular-nums text-amber-400 font-semibold ml-2">
                      {ratingValue}.0 / 5.0
                    </span>
                  </div>
                  <h3 className="text-lg font-serif text-white font-medium leading-snug">
                    {spotlightReview.author}
                  </h3>
                  {spotlightReview.role && (
                    <p className="text-xs font-sans text-amber-400/90 tracking-[0.04em] font-normal mt-0.5">
                      {spotlightReview.role}
                    </p>
                  )}
                </div>
              </div>

              {spotlightReview.review ? (
                <div className="flex items-start gap-3">
                  <Quote className="w-7 h-7 text-amber-500/30 shrink-0 -mt-1" />
                  <p className="text-sm sm:text-base text-stone-200 italic font-light leading-relaxed">
                    « {spotlightReview.review} »
                  </p>
                </div>
              ) : (
                <p className="text-sm text-stone-300 font-normal leading-relaxed">
                  Note attribuée directement sur la fiche Google Maps de l’Hôtel
                  Lwili :
                </p>
              )}

              {spotlightReview.details && spotlightReview.details.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {spotlightReview.details.map((detail) => (
                    <span
                      key={detail}
                      className="inline-block border border-stone-700 bg-stone-900/90 px-2.5 py-1 text-xs font-sans tabular-nums text-stone-300 rounded-none"
                    >
                      {detail}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-6 pt-4 border-t border-stone-800/80 flex items-center justify-between gap-3 text-xs font-sans tabular-nums text-stone-400">
                <span className="text-amber-400/90">
                  {spotlightReview.source ?? 'Google Maps'}
                </span>
                <span>{spotlightReview.date}</span>
              </div>
            </div>

            {/* Navigation directe + guide d'interaction */}
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs font-sans text-stone-300">
                <span
                  aria-hidden="true"
                  className="w-2 h-2 bg-amber-400 rounded-none shrink-0"
                />
                <span>
                  Touchez un profil sur la sphère ou parcourez les{' '}
                  {GOOGLE_CLIENT_REVIEWS.length} avis affichés
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-sans tabular-nums text-stone-400 mr-1">
                  {activeIndex + 1} / {GOOGLE_CLIENT_REVIEWS.length}
                </span>
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Avis précédent"
                  className="w-9 h-9 border border-stone-700 bg-stone-900/80 text-stone-200 hover:border-amber-400 hover:text-white transition-colors rounded-none flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Avis suivant"
                  className="w-9 h-9 border border-stone-700 bg-stone-900/80 text-stone-200 hover:border-amber-400 hover:text-white transition-colors rounded-none flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Colonne Droite : La Sphère 3D Interactive */}
          <div className="lg:col-span-7 flex justify-center items-center overflow-visible">
            <SphereImageGrid
              images={GOOGLE_SPHERE_REVIEWS}
              containerSize={560}
              sphereRadius={220}
              autoRotate={true}
              autoRotateSpeed={0.2}
              dragSensitivity={0.7}
              onSelectReview={handleSelectFromSphere}
            />
          </div>
        </div>
      </div>
    </section>
  )
}
