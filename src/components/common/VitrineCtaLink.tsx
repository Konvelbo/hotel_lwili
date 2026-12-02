import { forwardRef } from 'react'
import { Link } from '@tanstack/react-router'
import { resolveCtaHref } from '@/lib/cta-config'

export interface VitrineCtaLinkProps
  extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  href: string
  whatsappPhone: string
  whatsappMessage?: string
}

/**
 * Lien CTA universel de la vitrine Lwili :
 * - Routes internes (`/reservation`, `/chambres`, `/calendrier`, etc.) via TanStack Router `<Link>`
 * - Ancres (`#collection-chambres`) via `<a>` natif
 * - Raccourci `whatsapp` ou URLs externes (`https://`, `tel:`, `mailto:`) via `<a>` sécurisé
 */
export const VitrineCtaLink = forwardRef<
  HTMLAnchorElement,
  VitrineCtaLinkProps
>(function VitrineCtaLink(
  { href, whatsappPhone, whatsappMessage, children, target, rel, ...rest },
  ref,
) {
  const resolved = resolveCtaHref(href, whatsappPhone, whatsappMessage)

  if (resolved.isInternalRoute) {
    return (
      <Link ref={ref} to={resolved.href as any} {...(rest as any)}>
        {children}
      </Link>
    )
  }

  return (
    <a
      ref={ref}
      href={resolved.href}
      target={resolved.isExternal ? (target ?? '_blank') : target}
      rel={resolved.isExternal ? (rel ?? 'noopener noreferrer') : rel}
      {...rest}
    >
      {children}
    </a>
  )
})
