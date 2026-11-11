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
    return (
      <Button variant={cta.variant} size={cta.size} asChild>
        <a href={cta.link} target={cta.target}>
          {cta.text}
        </a>
      </Button>
    )
  }

  return (
    <Button variant={cta.variant} size={cta.size}>
      {cta.text}
    </Button>
  )
}
