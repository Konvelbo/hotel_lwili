import {
  HeadContent,
  Scripts,
  createRootRoute,
  useRouterState,
} from '@tanstack/react-router'
import { lazy, Suspense, useEffect } from 'react'

import ConvexProvider from '../integrations/convex/provider'
import { markIntroCompleted } from '../lib/introState'
import { Toaster } from '@/components/ui/sonner'
import { FloatingMessageWidget } from '@/components/common/FloatingMessageWidget'
import { HotelJsonLd } from '@/components/common/HotelJsonLd'
import { SmoothScrollManager } from '@/components/common/SmoothScrollManager'

import appCss from '../styles.css?url'

const DevToolsLazy = import.meta.env.DEV
  ? lazy(async () => {
      const [{ TanStackDevtools }, { TanStackRouterDevtoolsPanel }] =
        await Promise.all([
          import('@tanstack/react-devtools'),
          import('@tanstack/react-router-devtools'),
        ])
      return {
        default: function LwiliDevTools() {
          return (
            <TanStackDevtools
              config={{
                position: 'bottom-right',
              }}
              plugins={[
                {
                  name: 'Tanstack Router',
                  render: <TanStackRouterDevtoolsPanel />,
                },
              ]}
            />
          )
        },
      }
    })
  : null

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title:
          'Hôtel Lwili — Sanctuaire d’exception à Ouagadougou | Résidence & Art',
      },
      {
        name: 'description',
        content:
          'Découvrez la Résidence Hôtel Lwili à Ouagadougou, Burkina Faso. Architecture soudano-sahélienne en briques de terre crue, toits de chaume, suites d’artisanat d’art, gastronomie locale et sanctuaire de paix.',
      },
    ],
    links: [
      {
        rel: 'preconnect',
        href: 'https://fonts.googleapis.com',
      },
      {
        rel: 'preconnect',
        href: 'https://fonts.gstatic.com',
        crossOrigin: 'anonymous',
      },
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,500;0,600;1,400;1,500&family=Plus+Jakarta+Sans:ital,wght@0,300;0,400;0,500;0,600;0,700;1,300;1,400&display=swap',
      },
      {
        rel: 'stylesheet',
        href: appCss,
      },
      {
        rel: 'preload',
        as: 'image',
        href: '/images/lwili-pattern.webp',
        type: 'image/webp',
      },
    ],
  }),
  shellComponent: RootDocument,
})

function RouteIntroTracker() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  useEffect(() => {
    if (pathname !== '/') {
      markIntroCompleted()
    }
  }, [pathname])

  return null
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <HeadContent />
        <script
          dangerouslySetInnerHTML={{
            __html:
              "if(location.pathname==='/'&&!location.search.includes('opened=1')&&'scrollRestoration'in history){history.scrollRestoration='manual';}",
          }}
        />
      </head>
      <body>
        <ConvexProvider>
          <HotelJsonLd />
          <RouteIntroTracker />
          <SmoothScrollManager />
          {children}
          <FloatingMessageWidget />
          <Toaster position="bottom-right" />
          {DevToolsLazy && (
            <Suspense fallback={null}>
              <DevToolsLazy />
            </Suspense>
          )}
        </ConvexProvider>
        <Scripts />
      </body>
    </html>
  )
}
