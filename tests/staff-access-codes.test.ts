import { describe, expect, it } from 'vitest'
import {
  formatStaffAccessCodeHint,
  generateStaffAccessCode,
  hashStaffAccessCode,
  maskEmailAddress,
  normalizeStaffAccessCode,
} from '../convex/lib/booking/bookingCode'

describe('Codes de sécurité hebdomadaires et nominatifs admin', () => {
  it('génère un code lisible sans caractères ambigus (0/O, 1/I/L)', () => {
    const code = generateStaffAccessCode('LWL')
    expect(code).toMatch(/^LWL-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/)
    const suffix = code.slice(4)
    expect(suffix).not.toMatch(/[01OIL]/)
  })

  it('normalise et produit le même hash SHA-256 quelles que soient la casse et les tirets', async () => {
    const canonical = 'LWL-8K4P-92XQ'
    expect(normalizeStaffAccessCode(' lwl 8k4p-92xq ')).toBe('LWL8K4P92XQ')

    const hashA = await hashStaffAccessCode(canonical)
    const hashB = await hashStaffAccessCode('lwl 8k4p 92xq')
    const hashOther = await hashStaffAccessCode('LWL-8K4P-92XR')

    expect(hashA).toHaveLength(64)
    expect(hashA).toBe(hashB)
    expect(hashA).not.toBe(hashOther)
  })

  it('masque la fin du code pour l’affichage dans Équipe & Accès', () => {
    expect(formatStaffAccessCodeHint('LWL-8K4P-92XQ')).toBe('LWL-8K4P-••••')
  })

  it('masque partiellement l’adresse email du propriétaire sur l’écran de verrouillage', () => {
    expect(maskEmailAddress('direction@hotellwili.bf')).toBe('di***@hotellwili.bf')
    expect(maskEmailAddress('a@b.bf')).toBe('***')
  })
})
