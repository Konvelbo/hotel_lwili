import { Link } from '@tanstack/react-router'
import { Button, type ButtonProps } from '@/components/ui/button'

export interface CtaProps {
  ctaEnabled?: boolean
  text: string
  link?: string
  variant?: ButtonProps['variant']
  size?: ButtonProps['size']
  target?: string
}

export function Cta({ cta }: { cta: CtaProps }) {
  if (!cta?.ctaEnabled) return null

  if (cta.link) {
    const isInternal = cta.link.startsWith('/') && !cta.target
    return (
      <Button variant={cta.variant} size={cta.size} asChild>
        {isInternal ? (
          <Link to={cta.link}>{cta.text}</Link>
        ) : (
          <a href={cta.link} target={cta.target}>
            {cta.text}
          </a>
        )}
      </Button>
    )
  }

  return (
    <Button variant={cta.variant} size={cta.size}>
      {cta.text}
    </Button>
  )
}
