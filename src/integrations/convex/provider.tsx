import { ConvexProvider } from 'convex/react'
import { ConvexQueryClient } from '@convex-dev/react-query'

const CONVEX_URL =
  (import.meta as any).env.VITE_CONVEX_URL || 'https://placeholder.convex.cloud'

export const convexQueryClient = new ConvexQueryClient(CONVEX_URL)

/**
 * Provider léger pour le site public (vitrine, chambres, calendrier, réservation) :
 * 0 import Clerk → bundle public allégé de ~200+ Ko et chargement ultra-fluide.
 */
export default function AppConvexProvider({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <ConvexProvider client={convexQueryClient.convexClient}>
      {children}
    </ConvexProvider>
  )
}
