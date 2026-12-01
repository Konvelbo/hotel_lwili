import { describe, expect, it } from 'vitest'
import { ConvexError } from 'convex/values'
import { formatUserError } from '../src/lib/format-error'

describe('formatUserError', () => {
  it('extrait proprement le message d’une ConvexError', () => {
    const err = new ConvexError(
      'Code personnel refusé : inconnu, déjà utilisé ou annulé par la direction.',
    )
    expect(formatUserError(err, 'Erreur générique')).toBe(
      'Code personnel refusé : inconnu, déjà utilisé ou annulé par la direction.',
    )
  })

  it('nettoie une erreur brute Convex avec préfixe [CONVEX M(...)] et stack trace', () => {
    const rawErr = new Error(
      '[CONVEX M(team:redeemEmployeeInviteCode)] [Request ID: 7651d37dce996f28] Server Error Uncaught Error: Code refusé : inconnu, déjà utilisé ou annulé par le propriétaire. at handler (../convex/team.ts:385:8) Called by client',
    )
    expect(formatUserError(rawErr, 'Erreur générique')).toBe(
      'Code refusé : inconnu, déjà utilisé ou annulé par le propriétaire.',
    )
  })

  it('nettoie une Uncaught ConvexError sérialisée avec guillemets', () => {
    const rawErr = new Error(
      '[CONVEX M(team:removeBlockedTeamMember)] [Request ID: abc123] Server Error Uncaught ConvexError: "Vous devez d’abord bloquer ce membre avant de pouvoir le supprimer." at handler (../convex/team.ts:950:8) Called by client',
    )
    expect(formatUserError(rawErr, 'Erreur générique')).toBe(
      'Vous devez d’abord bloquer ce membre avant de pouvoir le supprimer.',
    )
  })

  it('renvoie un message français propre sur erreur réseau ou serveur opaque', () => {
    expect(formatUserError(new Error('Failed to fetch'), 'Fallback')).toContain(
      'Connexion au serveur interrompue',
    )
    expect(formatUserError(new Error('Server Error'), 'Fallback propre')).toBe(
      'Fallback propre',
    )
  })
})
