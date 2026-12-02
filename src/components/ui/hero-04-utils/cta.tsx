import { ArrowUpRight } from 'lucide-react'
import { Button, type ButtonProps } from '@/components/ui/button'
import { VitrineCtaLink } from '@/components/common/VitrineCtaLink'
import { usePublicVitrineConfig } from '@/lib/use-public-vitrine-config'

export interface CtaProps {
  ctaEnabled?: boolean
  text: string
  link?: string
  variant?: ButtonProps['variant']
  size?: ButtonProps['size']
  target?: string
  showArrow?: boolean
}

export function Cta({ cta }: { cta: CtaProps }) {
  const { hotel, cta: vitrineCta } = usePublicVitrineConfig()

  if (!cta?.ctaEnabled) return null

  const content = (
    <>
      <span>{cta.text}</span>
      {cta.showArrow !== false && (
        <ArrowUpRight className="ml-2 h-4 w-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      )}
    </>
  )

  if (cta.link) {
    return (
      <Button
        variant={cta.variant}
        size={cta.size}
        asChild
        className="group"
      >
        <VitrineCtaLink
          href={cta.link}
          target={cta.target}
          whatsappMessage={vitrineCta.floatingWhatsApp.message}
          whatsappPhone={hotel.whatsappPhone}
        >
          {content}
        </VitrineCtaLink>
      </Button>
    )
  }

  return (
    <Button variant={cta.variant} size={cta.size} className="group">
      {content}
    </Button>
  )
}
