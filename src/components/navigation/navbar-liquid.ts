import gsap from "gsap"

/**
 * Fond « liquide » de la navbar Lwili.
 *
 * Un seul calque d'encre (#0c0a09) remplit la navbar puis le menu déroulant
 * comme de l'eau qui coule : son bord inférieur est une vague (polygon clip-path)
 * dont l'amplitude naît avec le mouvement et s'éteint à l'arrêt.
 * Une crête translucide précède légèrement l'encre pendant la coulée et
 * devient, au repos, le filet de 1px qui borde la navbar.
 *
 * Coût : zéro au repos (aucun ticker). Pendant une coulée, seules deux
 * propriétés `clip-path` sont réécrites par frame (paint isolé, aucun layout).
 */

const WAVE_POINTS = 36
const BAR_PHASE_DURATION = 0.95
const PANEL_PHASE_DURATION = 1.45
const ITEM_REVEAL_DURATION = 1.05
const ITEM_HIDE_DURATION = 0.38
const ITEM_START_Y = -16

type LiquidItem = {
  el: HTMLElement
  /** Position verticale (px depuis le haut de la navbar) que l'eau doit atteindre */
  threshold: number
  shown: boolean
}

type FlowSegment = {
  to: number
  duration: number
  ease: string
  maxAmp: number
  lead: number
}

export type FlowOptions = {
  barLevel: number
  reduced: boolean
  onComplete?: () => void
}

export class LiquidBackdrop {
  private readonly ink: HTMLElement
  private readonly crest: HTMLElement
  private level = 0
  private amp = 0
  private lead = 0
  private target = 0
  private reduced = false
  private timeline: gsap.core.Timeline | null = null
  private items: LiquidItem[] = []
  private pendingComplete: (() => void) | undefined
  private mask: HTMLElement | null = null
  private maskOffset = 0

  constructor(ink: HTMLElement, crest: HTMLElement) {
    this.ink = ink
    this.crest = crest
    this.paint()
  }

  getLevel(): number {
    return this.level
  }

  /**
   * Le contenu du menu est littéralement « dans l'eau » : il est découpé par la même
   * vague que le fond, donc il n'existe jamais au-dessus de l'image du hero.
   */
  setMask(el: HTMLElement | null, offsetTop: number) {
    if (this.mask && this.mask !== el) {
      this.mask.style.clipPath = ""
    }
    this.mask = el
    this.maskOffset = offsetTop
    this.paint()
  }

  /**
   * Enregistre les éléments du menu qui « flottent » dans l'eau : chacun apparaît
   * exactement quand le front de la vague passe sous lui, et disparaît quand l'eau
   * redescend au-dessus de lui.
   */
  setItems(elements: HTMLElement[], headerTop: number, reduced: boolean) {
    this.reduced = reduced
    const previous = new Map(this.items.map((item) => [item.el, item]))
    const next: LiquidItem[] = []
    let staggerIndex = 0

    for (const el of elements) {
      const known = previous.get(el)
      if (known) {
        next.push(known)
        continue
      }
      const rect = el.getBoundingClientRect()
      const threshold = rect.top - headerTop + Math.min(rect.height * 0.4, 28)
      const item: LiquidItem = { el, threshold, shown: false }
      gsap.killTweensOf(el)
      gsap.set(el, { opacity: 0, y: reduced ? 0 : ITEM_START_Y, force3D: true })
      next.push(item)

      // Bascule d'un menu à l'autre alors que l'eau est déjà là : légère houle d'entrée
      if (this.level >= threshold) {
        this.reveal(item, staggerIndex * 0.06)
        staggerIndex += 1
      }
    }

    this.items = next
  }

  /**
   * Fait couler (ou redescendre) l'eau jusqu'au niveau `target` (px).
   * Depuis une navbar transparente vers un menu ouvert, la coulée se fait en deux temps
   * enchaînés sans arrêt : la barre se remplit, puis l'eau déborde dans le menu.
   */
  flowTo(target: number, { barLevel, reduced, onComplete }: FlowOptions) {
    this.reduced = reduced
    const sameTarget = Math.abs(target - this.target) < 0.5
    if (sameTarget && (this.timeline?.isActive() || Math.abs(this.level - target) < 0.5)) {
      if (onComplete) {
        if (this.timeline?.isActive()) this.pendingComplete = onComplete
        else onComplete()
      }
      return
    }

    this.target = target
    this.pendingComplete = onComplete
    this.timeline?.kill()
    this.timeline = null

    if (reduced) {
      this.level = target
      this.amp = 0
      this.lead = 0
      this.paint()
      this.finish()
      return
    }

    const segments = this.planSegments(this.level, target, barLevel)
    const tl = gsap.timeline({
      onComplete: () => {
        this.amp = 0
        this.lead = 0
        this.paint()
        this.timeline = null
        this.finish()
      },
    })

    for (const segment of segments) {
      const proxy = { t: 0 }
      const easeFn = gsap.parseEase(segment.ease)
      let start = 0
      tl.to(proxy, {
        t: 1,
        duration: segment.duration,
        ease: "none",
        onStart: () => {
          start = this.level
        },
        onUpdate: () => {
          const t = proxy.t
          // Enveloppe de houle : naît, culmine tôt (~40%), puis s'apaise jusqu'à zéro
          const envelope = Math.sin(Math.PI * Math.pow(t, 0.72))
          this.level = start + (segment.to - start) * easeFn(t)
          this.amp = segment.maxAmp * envelope
          this.lead = segment.lead * envelope
          this.paint()
        },
      })
    }

    this.timeline = tl
  }

  destroy() {
    this.timeline?.kill()
    this.timeline = null
    for (const item of this.items) gsap.killTweensOf(item.el)
    this.items = []
  }

  private finish() {
    const cb = this.pendingComplete
    this.pendingComplete = undefined
    cb?.()
  }

  private planSegments(from: number, to: number, barLevel: number): FlowSegment[] {
    const goingDown = to > from
    const distance = Math.abs(to - from)

    // 1) Navbar transparente → menu ouvert : la barre se remplit, puis l'eau déborde
    if (goingDown && from < barLevel - 2 && to > barLevel + 2) {
      const barShare = Math.max(0.35, (barLevel - from) / Math.max(1, barLevel))
      return [
        {
          to: barLevel,
          duration: BAR_PHASE_DURATION * barShare,
          ease: "sine.inOut",
          maxAmp: 7,
          lead: 5,
        },
        {
          to,
          duration: PANEL_PHASE_DURATION,
          ease: "power3.out",
          maxAmp: Math.min(24, 10 + (to - barLevel) * 0.035),
          lead: 9,
        },
      ]
    }

    // 2) Descente simple (fond de barre seul, ou menu depuis une barre déjà pleine)
    if (goingDown) {
      const isBarOnly = to <= barLevel + 2
      return [
        {
          to,
          duration: isBarOnly
            ? BAR_PHASE_DURATION
            : Math.min(PANEL_PHASE_DURATION, 0.75 + distance / 650),
          ease: isBarOnly ? "sine.inOut" : "power3.out",
          maxAmp: isBarOnly ? 7 : Math.min(24, 8 + distance * 0.035),
          lead: isBarOnly ? 5 : 9,
        },
      ]
    }

    // 3) Reflux : plus rapide que l'arrivée, vague plus calme
    return [
      {
        to,
        duration: Math.min(0.85, 0.42 + distance / 900),
        ease: "power2.inOut",
        maxAmp: Math.min(14, 4 + distance * 0.025),
        lead: -3,
      },
    ]
  }

  private paint() {
    const time = performance.now() / 1000
    const hasWater = this.level > 0.5
    this.ink.style.clipPath = this.buildWave(this.level, this.amp, time, 0)
    this.crest.style.clipPath = this.buildWave(
      hasWater ? this.level + 1 + Math.max(0, this.lead) : 0,
      hasWater ? this.amp * 1.18 : 0,
      time,
      1.85,
    )
    if (this.mask) {
      const maskLevel = this.level - this.maskOffset
      this.mask.style.clipPath = this.buildWave(
        Math.max(0, maskLevel),
        maskLevel > 0 ? this.amp : 0,
        time,
        0,
      )
    }
    this.syncItems()
  }

  /** Bord inférieur ondulé : deux harmoniques qui voyagent latéralement (eau qui coule) */
  private buildWave(
    level: number,
    amp: number,
    time: number,
    phase: number,
  ): string {
    if (level <= 0.5 && amp < 0.5) {
      return "polygon(0% 0px, 100% 0px, 100% 0px, 0% 0px)"
    }
    if (amp < 0.25) {
      const y = Math.max(0, level).toFixed(1)
      return `polygon(0% 0px, 100% 0px, 100% ${y}px, 0% ${y}px)`
    }

    const points: string[] = ["0% 0px", "100% 0px"]
    for (let i = WAVE_POINTS; i >= 0; i--) {
      const x = i / WAVE_POINTS
      const wave =
        Math.sin(x * Math.PI * 2.6 + time * 2.3 + phase) * 0.64 +
        Math.sin(x * Math.PI * 5.4 - time * 1.6 + phase * 1.4) * 0.36
      const y = Math.max(0, level + amp * wave)
      points.push(`${(x * 100).toFixed(2)}% ${y.toFixed(1)}px`)
    }
    return `polygon(${points.join(",")})`
  }

  private syncItems() {
    for (const item of this.items) {
      if (!item.shown && this.level >= item.threshold) {
        this.reveal(item, 0)
      } else if (item.shown && this.level < item.threshold - 6) {
        item.shown = false
        gsap.to(item.el, {
          opacity: 0,
          y: this.reduced ? 0 : ITEM_START_Y * 0.6,
          duration: this.reduced ? 0.12 : ITEM_HIDE_DURATION,
          ease: "power2.in",
          overwrite: "auto",
          force3D: true,
        })
      }
    }
  }

  private reveal(item: LiquidItem, delay: number) {
    item.shown = true
    gsap.to(item.el, {
      opacity: 1,
      y: 0,
      delay,
      duration: this.reduced ? 0.16 : ITEM_REVEAL_DURATION,
      ease: "expo.out",
      overwrite: "auto",
      force3D: true,
    })
  }
}
