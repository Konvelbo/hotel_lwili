import { cn } from '@/lib/utils'

export interface ArtCollageProps {
  primaryImage: string
  secondaryImage: string
  primaryAlt?: string
  secondaryAlt?: string
  className?: string
}

export function ArtCollage({
  primaryImage,
  secondaryImage,
  primaryAlt = 'Image principale',
  secondaryAlt = 'Image secondaire',
  className,
}: ArtCollageProps) {
  return (
    <div
      className={cn(
        'relative mx-auto w-full max-w-md lg:max-w-none pb-8 sm:pb-10 select-none',
        className,
      )}
    >
      {/* Cadre Principal (Grande photo - Architecture traditionnelle) */}
      <div
        data-collage-primary="true"
        className="group relative z-10 w-4/5 aspect-[4/5] overflow-hidden rounded-none border border-stone-200/80 bg-stone-100 shadow-[0_20px_50px_rgba(0,0,0,0.16)] transition-colors duration-500 ease-out hover:border-stone-300 will-change-transform [contain:layout_style]"
      >
        <img
          src={primaryImage}
          alt={primaryAlt}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover object-center rounded-none transition-transform duration-700 ease-out group-hover:scale-105"
        />
        {/* Voile dégradé subtil au pied de l'image */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent pointer-events-none" />
        <div className="absolute top-3 left-3 right-3 sm:top-4 sm:left-4 sm:right-4 pointer-events-none">
          <span className="inline-block text-xs font-sans uppercase tracking-[0.14em] text-white bg-black/80 px-2.5 py-1 border border-white/20">
            Architecture de Terre &amp; Chaume
          </span>
        </div>
      </div>

      {/* Cadre Secondaire Superposé (Motif Lwili Peendé ou Détail Artisanal) */}
      <div
        data-collage-secondary="true"
        className="group absolute bottom-0 right-0 sm:right-4 z-20 w-3/5 aspect-[4/3] overflow-hidden rounded-none border-4 border-white bg-stone-900 shadow-[0_20px_50px_rgba(0,0,0,0.28)] transition-transform duration-700 ease-out hover:-translate-y-1 will-change-transform"
      >
        <img
          src={secondaryImage}
          alt={secondaryAlt}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover object-center rounded-none transition-transform duration-700 ease-out group-hover:scale-110"
        />
        {/* Voile et badge culturel */}
        <div className="absolute inset-0 bg-black/25 pointer-events-none" />
        <div className="absolute bottom-3 left-3 right-3 pointer-events-none flex items-center justify-between">
          <span className="text-xs font-sans uppercase tracking-[0.12em] text-amber-300 bg-[#181513]/95 px-2.5 py-1 border border-amber-400/30">
            Lwili Peendé • Colombe Sacrée
          </span>
        </div>
      </div>

      {/* Élément d'ornement d'arrière-plan géométrique discret */}
      <div
        aria-hidden
        className="absolute -top-4 -left-4 w-28 h-28 border border-amber-600/20 -z-10 pointer-events-none hidden sm:block"
      />
    </div>
  )
}
