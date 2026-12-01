const decodedUrls = new Set<string>()
let queue: string[] = []
let isProcessing = false

function scheduleNext(fn: () => void) {
  if (typeof window === 'undefined') return
  const ric = (
    window as unknown as {
      requestIdleCallback?: (
        cb: () => void,
        opts?: { timeout: number },
      ) => number
    }
  ).requestIdleCallback
  if (ric) {
    ric(fn, { timeout: 600 })
  } else {
    window.setTimeout(fn, 32)
  }
}

async function processQueue() {
  if (isProcessing) return
  isProcessing = true

  while (queue.length > 0) {
    if (typeof document !== 'undefined' && document.hidden) {
      await new Promise<void>((r) => window.setTimeout(r, 300))
      continue
    }

    const url = queue.shift()
    if (!url || decodedUrls.has(url)) continue
    decodedUrls.add(url)

    try {
      const img = new Image()
      img.decoding = 'async'
      img.src = url
      if (typeof img.decode === 'function') {
        await img.decode()
      }
    } catch {
      // Ignore network/abort errors; <img> element will still render normally
    }

    // Laisse au navigateur au moins 1–2 frames libres entre chaque décodage pour 0 saccade
    await new Promise<void>((resolve) => {
      scheduleNext(resolve)
    })
  }

  isProcessing = false
}

/**
 * Pré-décode progressivement des images hors écran UNE PAR UNE pendant les temps morts
 * afin d'éliminer totalement les gels de 100–250 ms lors de leur arrivée dans le viewport.
 */
export function predecodeImagesIdle(urls: readonly string[], initialDelayMs = 450) {
  if (typeof window === 'undefined' || urls.length === 0) return

  const fresh = urls.filter((u) => u && !decodedUrls.has(u))
  if (fresh.length === 0) return

  window.setTimeout(() => {
    for (const url of fresh) {
      if (!decodedUrls.has(url) && !queue.includes(url)) {
        queue.push(url)
      }
    }
    scheduleNext(() => {
      void processQueue()
    })
  }, initialDelayMs)
}

/**
 * Pré-décode une image spécifique avant une transition (ex. diapositive suivante du Hero).
 */
export function predecodeImageNow(url: string): Promise<void> {
  if (typeof window === 'undefined' || !url || decodedUrls.has(url)) {
    return Promise.resolve()
  }
  decodedUrls.add(url)
  return new Promise((resolve) => {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    if (typeof img.decode === 'function') {
      img.decode().then(() => resolve()).catch(() => resolve())
    } else {
      img.onload = () => resolve()
      img.onerror = () => resolve()
    }
  })
}
