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
        'relative mx-auto w-full max-w-md lg:max-w-none select-none',
        className,
      )}
    >
      {/* Cadre Principal (Grande photo - Architecture traditionnelle) */}
      <div className="group relative z-10 w-4/5 aspect-[4/5] overflow-hidden rounded-none border border-stone-200/80 bg-stone-100 shadow-[0_20px_50px_rgba(0,0,0,0.15)] transition-all duration-700 ease-out hover:shadow-[0_25px_60px_rgba(0,0,0,0.22)]">
        <img
          src={primaryImage}
          alt={primaryAlt}
          loading="lazy"
          className="h-full w-full object-cover object-center rounded-none transform-gpu transition-transform duration-700 ease-out group-hover:scale-105"
        />
        {/* Voile dégradé subtil au pied de l'image */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent pointer-events-none" />
        <div className="absolute bottom-4 left-4 right-4 pointer-events-none">
          <span className="inline-block text-[10px] font-mono uppercase tracking-[0.2em] text-white/90 bg-black/60 px-2.5 py-1 backdrop-blur-sm border border-white/20">
            Architecture de Terre &amp; Chaume
          </span>
        </div>
      </div>

      {/* Cadre Secondaire Superposé (Motif Lwili Peendé ou Détail Artisanal) */}
      <div className="group absolute -bottom-6 -right-2 sm:-bottom-8 sm:right-4 z-20 w-3/5 aspect-[4/3] overflow-hidden rounded-none border-4 border-white bg-stone-900 shadow-[0_25px_60px_rgba(0,0,0,0.3)] transition-all duration-700 ease-out hover:shadow-[0_30px_70px_rgba(0,0,0,0.4)] hover:-translate-y-1">
        <img
          src={secondaryImage}
          alt={secondaryAlt}
          loading="lazy"
          className="h-full w-full object-cover object-center rounded-none transform-gpu transition-transform duration-700 ease-out group-hover:scale-110"
        />
        {/* Voile et badge culturel */}
        <div className="absolute inset-0 bg-black/25 pointer-events-none" />
        <div className="absolute bottom-3 left-3 right-3 pointer-events-none flex items-center justify-between">
          <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-amber-300 bg-[#181513]/90 px-2.5 py-1 backdrop-blur-sm border border-amber-400/30">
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
