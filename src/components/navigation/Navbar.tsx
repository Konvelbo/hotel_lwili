import { useState, useRef, useEffect, forwardRef } from "react"
import { Link, useRouterState } from "@tanstack/react-router"
import { ArrowUpRight } from "lucide-react"
import gsap from "gsap"

interface NavbarProps {
  isVisible?: boolean
  isAnimated?: boolean
}

type DropdownKey = "hotel" | "chambres" | null

interface MenuItem {
  title: string
  href: string
  desc?: string
}

interface DropdownSection {
  title: string
  links: MenuItem[]
  card: {
    category: string
    title: string
    image: string
    linkText: string
    href: string
  }
}

const DROPDOWNS: Record<"hotel" | "chambres", DropdownSection> = {
  hotel: {
    title: "L'Hôtel",
    links: [
      { title: "L'Histoire & L'Héritage", href: "/", desc: "Un sanctuaire au cœur d’Ouagadougou" },
      { title: "Architecture Bioclimatique", href: "/", desc: "Briques de terre cuite et toits de chaume" },
      { title: "Jardins & Patios", href: "/", desc: "Oasis de verdure et bougainvilliers" },
      { title: "Restaurant & Bar sous Paillote", href: "/", desc: "Gastronomie locale et cocktails" },
      { title: "Galerie d’Art & Bronzes", href: "/", desc: "Sculptures et artisanat burkinabé" },
      { title: "Rooftop & Coucher de Soleil", href: "/", desc: "Vue panoramique sur la ville" },
    ],
    card: {
      category: "Architecture & Sérénité",
      title: "L'esprit Lwili au cœur d'Ouagadougou",
      image: "/images/hero_slide_01.webp",
      linkText: "Explorer le sanctuaire",
      href: "/",
    },
  },
  chambres: {
    title: "Chambres & Suites",
    links: [
      { title: "Suite Prestige Parentale", href: "/chambres", desc: "Voilages et tête de lit sculptée" },
      { title: "Bungalow Confort Authentique", href: "/chambres", desc: "Fraîcheur des briques apparentes" },
      { title: "Chambre Charme Faso Dan Fani", href: "/chambres", desc: "Textiles traditionnels tissés main" },
      { title: "Chambre Double Twin", href: "/chambres", desc: "Deux lits séparés grand confort" },
      { title: "Disponibilités & Équipements", href: "/chambres", desc: "Clim, Wi-Fi Fibre, SDB privée" },
    ],
    card: {
      category: "Collection d'Hébergements",
      title: "Réservez directement votre chambre en 1 clic",
      image: "/images/hero_slide_02.webp",
      linkText: "Voir toutes les chambres",
      href: "/chambres",
    },
  },
}

export const Navbar = forwardRef<HTMLElement, NavbarProps>(function Navbar(
  { isVisible = true, isAnimated = false },
  forwardedRef
) {
  const localRef = useRef<HTMLElement>(null)
  const navRef = (forwardedRef as React.RefObject<HTMLElement>) || localRef
  const [activeDropdown, setActiveDropdown] = useState<DropdownKey>(null)
  const [isScrolled, setIsScrolled] = useState(false)
  const [isNavHidden, setIsNavHidden] = useState(false)
  const lastScrollY = useRef(0)
  const closeTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const routerState = useRouterState()
  const currentPath = routerState.location.pathname

  // Gestion intelligente de la navbar (style Stellar Management) :
  // 1. Transparente au sommet de la page (< 20px), fond sombre au scroll
  // 2. Disparaît au scroll vers le bas (> 80px), réapparaît dès qu'on remonte un peu vers le haut
  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY
      setIsScrolled(currentScrollY > 20)

      // Toujours visible tout en haut ou si un menu déroulant est ouvert
      if (currentScrollY <= 40 || activeDropdown) {
        setIsNavHidden(false)
        lastScrollY.current = currentScrollY
        return
      }

      const diff = currentScrollY - lastScrollY.current

      // Scroll vers le bas de plus de 8px -> masquer
      if (diff > 8 && currentScrollY > 80) {
        setIsNavHidden(true)
      }
      // Scroll vers le haut même léger (< -6px) -> réapparaître immédiatement
      else if (diff < -6) {
        setIsNavHidden(false)
      }

      lastScrollY.current = currentScrollY
    }

    window.addEventListener("scroll", handleScroll, { passive: true })

    return () => {
      window.removeEventListener("scroll", handleScroll)
    }
  }, [activeDropdown])

  // Animation fluide de masquage / réapparition via GSAP (yPercent)
  useEffect(() => {
    if (!navRef.current) return
    gsap.to(navRef.current, {
      yPercent: isNavHidden ? -105 : 0,
      duration: 0.35,
      ease: "power2.out",
      force3D: true,
    })
  }, [isNavHidden, navRef])

  const handleMouseEnter = (key: DropdownKey) => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current)
      closeTimeoutRef.current = null
    }
    setActiveDropdown(key)
  }

  const handleMouseLeave = () => {
    closeTimeoutRef.current = setTimeout(() => {
      setActiveDropdown(null)
    }, 140)
  }

  const dropdownData = activeDropdown ? DROPDOWNS[activeDropdown] : null

  return (
    <header
      ref={navRef}
      onMouseLeave={handleMouseLeave}
      className={`fixed top-0 inset-x-0 z-40 transition-colors duration-200 font-sans ${
        activeDropdown
          ? "bg-stone-950/98 border-b border-white/10"
          : isScrolled
          ? "bg-stone-950/95 border-b border-white/10 shadow-xl"
          : "bg-transparent border-b border-transparent shadow-none"
      }`}
      style={
        isAnimated
          ? {
              opacity: 0,
              transform: "translate3d(0, -70px, 0)",
              pointerEvents: "none",
            }
          : {
              opacity: isVisible ? 1 : 0,
              transform: isVisible ? "translate3d(0, 0, 0)" : "translate3d(0, -70px, 0)",
            }
      }
    >
      {/* Barre Principale de Navigation (Exact Layout Stellar) */}
      <div className="w-full px-8 sm:px-14 py-6 flex items-center justify-between">
        {/* Gauche : Logo Lwili (Épuré & Typographique Stellar style) */}
        <Link
          to="/"
          className="text-white font-serif text-2xl tracking-[-0.03em] font-normal hover:opacity-80 transition-opacity"
        >
          Lwili
        </Link>

        {/* Centre : Boutons de navigation avec flèche ↓ et hover interactif */}
        <nav className="hidden md:flex items-center gap-10">
          <button
            type="button"
            onMouseEnter={() => handleMouseEnter("hotel")}
            onClick={() => setActiveDropdown(activeDropdown === "hotel" ? null : "hotel")}
            className={`group inline-flex items-center gap-1 text-[15px] font-medium transition-colors cursor-pointer py-1 ${
              activeDropdown === "hotel" || currentPath === "/"
                ? "text-white"
                : "text-white/80 hover:text-white"
            }`}
          >
            <span>L'Hôtel</span>
            <span
              className={`text-xs ml-0.5 inline-block transition-transform duration-300 ${
                activeDropdown === "hotel" ? "rotate-180" : ""
              }`}
            >
              ↓
            </span>
          </button>

          <button
            type="button"
            onMouseEnter={() => handleMouseEnter("chambres")}
            onClick={() => setActiveDropdown(activeDropdown === "chambres" ? null : "chambres")}
            className={`group inline-flex items-center gap-1 text-[15px] font-medium transition-colors cursor-pointer py-1 ${
              activeDropdown === "chambres" || currentPath === "/chambres"
                ? "text-white"
                : "text-white/80 hover:text-white"
            }`}
          >
            <span>Chambres & Suites</span>
            <span
              className={`text-xs ml-0.5 inline-block transition-transform duration-300 ${
                activeDropdown === "chambres" ? "rotate-180" : ""
              }`}
            >
              ↓
            </span>
          </button>

          <Link
            to="/reservation"
            onMouseEnter={() => handleMouseEnter(null)}
            className={`text-[15px] font-medium transition-colors py-1 ${
              currentPath === "/reservation" ? "text-white font-semibold" : "text-white/80 hover:text-white"
            }`}
          >
            Réservation
          </Link>
        </nav>

        {/* Droite : Bouton d'action direct (Style Stellar "Portal" / CTA) */}
        <div className="flex items-center gap-6">
          <Link
            to="/reservation"
            className="text-[15px] text-white hover:opacity-75 transition-opacity font-medium hidden sm:block"
          >
            Réserver
          </Link>
        </div>
      </div>

      {/* MEGA-MENU DEROULANT AU HOVER (GPU-léger, rapide et fluide) */}
      <div
        className={`overflow-hidden transition-all duration-250 ease-out border-t border-white/10 ${
          activeDropdown && dropdownData
            ? "max-h-[460px] opacity-100 py-10 bg-stone-950/98 shadow-2xl"
            : "max-h-0 opacity-0 py-0 pointer-events-none"
        }`}
        onMouseEnter={() => {
          if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current)
        }}
        onMouseLeave={handleMouseLeave}
      >
        <div className="max-w-7xl mx-auto px-8 sm:px-14 grid grid-cols-1 md:grid-cols-12 gap-12 items-start">
          {/* Colonne Gauche : Liste des liens */}
          <div className="md:col-span-7">
            <span className="text-xs font-mono uppercase tracking-[0.2em] text-white/40 block mb-6">
              Navigation • {dropdownData?.title}
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-8">
              {dropdownData?.links.map((item, idx) => (
                <Link
                  key={idx}
                  to={item.href}
                  onClick={() => setActiveDropdown(null)}
                  className="group block py-2 border-b border-white/5 hover:border-white/20 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-base text-white/90 group-hover:text-white font-serif transition-colors">
                      {item.title}
                    </span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-white/30 group-hover:text-white group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                  </div>
                  {item.desc && (
                    <span className="text-xs text-white/50 group-hover:text-white/70 block mt-0.5 transition-colors font-sans">
                      {item.desc}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          </div>

          {/* Colonne Droite : Featured Card de mise en avant (Stellar Style) */}
          {dropdownData?.card && (
            <div className="md:col-span-5 flex justify-end">
              <Link
                to={dropdownData.card.href}
                onClick={() => setActiveDropdown(null)}
                className="group block w-full max-w-sm rounded-none overflow-hidden bg-stone-900/60 border border-white/10 hover:border-white/25 transition-all p-4"
              >
                <div className="relative w-full h-44 rounded-none overflow-hidden mb-3.5">
                  <img
                    src={dropdownData.card.image}
                    alt={dropdownData.card.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                  <span className="absolute bottom-2.5 left-3 text-[11px] font-mono uppercase tracking-wider text-white/90 bg-stone-950/85 px-2 py-0.5 rounded-none border border-white/10">
                    {dropdownData.card.category}
                  </span>
                </div>
                <h4 className="text-base font-serif text-white group-hover:text-amber-200 transition-colors leading-snug mb-2">
                  {dropdownData.card.title}
                </h4>
                <div className="inline-flex items-center gap-1.5 text-xs font-sans text-white/70 group-hover:text-white">
                  <span>{dropdownData.card.linkText}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </div>
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  )
})
