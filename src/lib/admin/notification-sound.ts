/**
 * Lecteur audio de notification pour les nouveaux messages clients en Administration.
 * Utilise le fichier sonore fourni (`/sounds/message-notification.mp3`) et déverrouille
 * proprement la politique autoplay du navigateur dès la première interaction dans l'Admin.
 */

export const MESSAGE_NOTIFICATION_SOUND_URL = '/sounds/message-notification.mp3'

let sharedAudio: HTMLAudioElement | null = null
let audioUnlocked = false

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

/**
 * Installe un écouteur discret unique sur le premier clic ou touche dans l'Admin
 * afin d'autoriser la lecture automatique du son dès qu'un nouveau message arrive.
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
 * Retourne `true` si la lecture a démarré, `false` si le navigateur l'a bloquée.
 */
export async function playMessageNotificationSound(): Promise<boolean> {
  const base = getAudioElement()
  if (!base) return false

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
