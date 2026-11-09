import { useEffect, useRef, useState } from "react"
import { Link, useRouterState } from "@tanstack/react-router"
import { ChevronDown, Menu, X, ArrowUpRight } from "lucide-react"
import gsap from "gsap"

interface NavbarProps {
  isVisible: boolean
}

export function Navbar({ isVisible }: NavbarProps) {
  const navRef = useRef<HTMLElement>(null)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [isScrolled, setIsScrolled] = useState(false)
  const routerState = useRouterState()
  const currentPath = routerState.location.pathname

  // Animation d'apparition douce depuis le haut (Stellar style)
  useEffect(() => {
    if (isVisible && navRef.current) {
      gsap.fromTo(
        navRef.current,
        { y: -80, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.85,
          ease: "power3.out",
          force3D: true,
        }
      )
    }
  }, [isVisible])

  // Effet d'arrière-plan au scroll
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 40)
    }
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  const navLinks = [
    { label: "L'Hôtel", href: "/", hasDropdown: true },
    { label: "Chambres & Suites", href: "/chambres", hasDropdown: true },
    { label: "Réservation", href: "/reservation", hasDropdown: false },
  ]

  return (
    <>
      <header
        ref={navRef}
        className={`fixed top-0 inset-x-0 z-40 transition-colors duration-500 will-change-transform ${
          isScrolled
            ? "bg-stone-950/85 backdrop-blur-md border-b border-white/10 py-3.5 shadow-2xl"
            : "bg-gradient-to-b from-black/80 via-black/40 to-transparent py-5"
        }`}
        style={{ opacity: isVisible ? 1 : 0 }}
      >
        <div className="max-w-7xl mx-auto px-6 sm:px-10 flex items-center justify-between">
          {/* Gauche : Logo Lwili (Stellar style avec point signature) */}
          <Link
            to="/"
            className="group flex items-baseline gap-1 text-white no-underline transition-opacity duration-200 hover:opacity-85"
          >
            <span className="font-serif text-2xl sm:text-3xl tracking-tight text-white font-normal">
              Lwili
            </span>
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 group-hover:scale-125 transition-transform duration-300" />
          </Link>

          {/* Centre : Liens de navigation avec flèche discrète ↓ */}
          <nav className="hidden md:flex items-center gap-8">
            {navLinks.map((link) => {
              const isActive = currentPath === link.href
              return (
                <Link
                  key={link.href}
                  to={link.href}
                  className={`group inline-flex items-center gap-1.5 text-sm font-sans tracking-wide transition-all duration-200 no-underline ${
                    isActive
                      ? "text-amber-300 font-medium"
                      : "text-white/80 hover:text-white font-normal"
                  }`}
                >
                  <span>{link.label}</span>
                  {link.hasDropdown && (
                    <ChevronDown className="w-3.5 h-3.5 text-white/50 group-hover:text-amber-400 group-hover:translate-y-0.5 transition-all duration-200" />
                  )}
                  {isActive && (
                    <span className="absolute -bottom-1 left-0 right-0 h-0.5 bg-amber-400 rounded-full" />
                  )}
                </Link>
              )
            })}
          </nav>

          {/* Droite : Bouton Réserver & Menu Mobile */}
          <div className="flex items-center gap-4">
            <Link
              to="/reservation"
              className="hidden sm:inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-mono uppercase tracking-[0.15em] font-medium bg-white text-stone-950 hover:bg-amber-300 hover:text-stone-950 transition-all duration-300 shadow-md hover:shadow-amber-500/20 hover:scale-[1.02] active:scale-[0.98]"
            >
              <span>Réserver</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>

            {/* Bouton Hamburger Mobile */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 text-white hover:text-amber-300 transition-colors"
              aria-label="Ouvrir le menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </header>

      {/* Tiroir Menu Mobile */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-30 bg-stone-950/95 backdrop-blur-xl md:hidden pt-24 px-8 pb-10 flex flex-col justify-between">
          <nav className="flex flex-col gap-6">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                to={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="text-2xl font-serif text-white hover:text-amber-300 transition-colors flex items-center justify-between border-b border-white/10 pb-4"
              >
                <span>{link.label}</span>
                <ArrowUpRight className="w-5 h-5 text-white/40" />
              </Link>
            ))}
          </nav>

          <div className="flex flex-col gap-4">
            <Link
              to="/reservation"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full text-center py-4 rounded-full bg-amber-400 text-stone-950 font-semibold tracking-wide uppercase text-sm shadow-lg"
            >
              Réserver un séjour
            </Link>
            <p className="text-center text-xs font-mono text-stone-400">
              Ouagadougou • Résidence & Galerie d’Art Lwili
            </p>
          </div>
        </div>
      )}
    </>
  )
}
