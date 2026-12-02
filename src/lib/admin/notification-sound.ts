/**
 * Lecteur audio de notification pour tous les événements importants en Administration
 * (réservations, annulations, arrivées tardives, messages, paiements, sécurité).
 * Utilise le fichier sonore fourni (`/sounds/message-notification.mp3`), déverrouille
 * la politique autoplay dès la première interaction et évite les chevauchements sonores.
 */

export const MESSAGE_NOTIFICATION_SOUND_URL = '/sounds/message-notification.mp3'

const SOUND_MUTE_STORAGE_KEY = 'lwili_admin_notification_sound_muted'
const SOUND_DEBOUNCE_MS = 650

let sharedAudio: HTMLAudioElement | null = null
let audioUnlocked = false
let lastPlayedAt = 0

function getAudioElement(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    return null
  }
  if (!sharedAudio) {
    sharedAudio = new Audio(MESSAGE_NOTIFICATION_SOUND_URL)
    sharedAudio.preload = 'auto'
    sharedAudio.volume = 0.92
  }
  return sharedAudio
}

/** Indique si l'utilisateur a mis en sourdine les notifications sonores dans cet onglet/navigateur. */
export function isAdminSoundMuted(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.localStorage.getItem(SOUND_MUTE_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

/** Active ou coupe les notifications sonores de l'administration. */
export function setAdminSoundMuted(muted: boolean): void {
  if (typeof window === 'undefined') return
  try {
    if (muted) {
      window.localStorage.setItem(SOUND_MUTE_STORAGE_KEY, '1')
    } else {
      window.localStorage.removeItem(SOUND_MUTE_STORAGE_KEY)
    }
  } catch {
    // ignore storage errors
  }
}

/**
 * Installe un écouteur discret unique sur le premier clic ou touche dans l'Admin
 * afin d'autoriser la lecture automatique du son dès qu'un événement arrive.
 */
export function installAdminAudioUnlock(): () => void {
  if (typeof window === 'undefined' || audioUnlocked) {
    return () => {}
  }

  const unlock = () => {
    const audio = getAudioElement()
    if (!audio || audioUnlocked) return
    audioUnlocked = true

    const prevVolume = audio.volume
    audio.volume = 0
    const playPromise = audio.play()
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          audio.pause()
          audio.currentTime = 0
          audio.volume = prevVolume
        })
        .catch(() => {
          audio.volume = prevVolume
          audioUnlocked = false
        })
    } else {
      audio.volume = prevVolume
    }

    window.removeEventListener('pointerdown', unlock, true)
    window.removeEventListener('keydown', unlock, true)
  }

  window.addEventListener('pointerdown', unlock, true)
  window.addEventListener('keydown', unlock, true)

  return () => {
    window.removeEventListener('pointerdown', unlock, true)
    window.removeEventListener('keydown', unlock, true)
  }
}

/**
 * Joue immédiatement le son de notification `/sounds/message-notification.mp3`.
 * Respecte le mode sourdine (sauf si `force: true`, utilisé par le bouton « Tester »)
 * et évite de superposer deux lectures dans la même seconde.
 */
export async function playMessageNotificationSound(options?: {
  force?: boolean
}): Promise<boolean> {
  const force = Boolean(options?.force)
  if (!force && isAdminSoundMuted()) return false

  const now = Date.now()
  if (!force && now - lastPlayedAt < SOUND_DEBOUNCE_MS) {
    return true
  }

  const base = getAudioElement()
  if (!base) return false

  lastPlayedAt = now
  try {
    base.volume = 0.92
    base.currentTime = 0
    await base.play()
    audioUnlocked = true
    return true
  } catch {
    try {
      const fresh = new Audio(MESSAGE_NOTIFICATION_SOUND_URL)
      fresh.volume = 0.92
      await fresh.play()
      audioUnlocked = true
      return true
    } catch {
      return false
    }
  }
}
