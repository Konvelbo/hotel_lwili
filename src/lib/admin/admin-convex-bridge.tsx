import { useEffect, useRef, useState } from 'react'
import { useClerk } from '@clerk/tanstack-react-start'
import { useConvexAuth, useMutation, useQuery } from 'convex/react'
import {
  AlertTriangle,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import {
  registerConvexAdminHandlers,
  syncAdminStoreFromConvex,
} from './admin-store'

interface AdminConvexBridgeProps {
  hotelId: Id<'hotels'>
  portalSlug: string
  children: React.ReactNode
}

function formatExpiryFr(ts: number | null): string {
  if (!ts) return 'Cycle en attente'
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts))
  } catch {
    return new Date(ts).toISOString().slice(0, 16)
  }
}

/**
 * Pont temps réel entre l'interface d'administration et le backend Convex authentifié via Clerk.
 * 1) Pilote en temps réel la porte de sécurité (`getAdminAccessState`) :
 *    - Bootstrap automatique du tout premier propriétaire (`needs_bootstrap`),
 *    - Activation d'un nouvel employé avec Code + Nom + Téléphone (`needs_activation`),
 *    - Double sécurité hebdomadaire 7 jours pour le Chef + l'Équipe (`needs_weekly_code`),
 *    - Coupure immédiate multi-appareils si un employé est bloqué (`revoked`),
 *    - Synchronisation live du portail si autorisé (`authorized`).
 */
export function AdminConvexBridge({
  hotelId,
  portalSlug,
  children,
}: AdminConvexBridgeProps) {
  const { signOut } = useClerk()
  const { isAuthenticated, isLoading: authLoading } = useConvexAuth()

  const bootstrapOwnerMut = useMutation(api.team.bootstrapFirstOwner)
  const verifyCodeMut = useMutation(api.team.verifyAdminAccessCode)
  const resendOwnerCodeMut = useMutation(api.team.resendWeeklyCodeToOwnerFromLock)

  const createManualBookingMut = useMutation(api.adminBookings.createManualBooking)
  const transitionStatusMut = useMutation(api.adminBookings.transitionBookingStatus)
  const createBlockMut = useMutation(api.adminBookings.createBlock)
  const deleteBlockMut = useMutation(api.adminBookings.deleteBlock)
  const recordPaymentMut = useMutation(api.payments.recordManualPayment)
  const updateHousekeepingMut = useMutation(api.rooms.updateHousekeepingStatus)
  const updateRoomStatusMut = useMutation(api.rooms.updateRoomOperationalStatus)
  const setCategoryOccupancyMut = useMutation(api.rooms.setRoomTypeOccupancy)
  const setCategoryPublishedMut = useMutation(api.rooms.setRoomTypePublished)
  const generateRoomPhotoUploadUrlMut = useMutation(
    api.rooms.generateRoomPhotoUploadUrl,
  )
  const createRoomWithDetailsMut = useMutation(api.rooms.createRoomWithDetails)
  const updateRoomTypeDetailsMut = useMutation(api.rooms.updateRoomTypeDetails)
  const createPhysicalRoomMut = useMutation(api.rooms.createPhysicalRoom)
  const upsertRateMut = useMutation(api.rates.upsertRoomTypeRate)
  const createSeasonMut = useMutation(api.rates.createSeason)
  const updateSettingsMut = useMutation(api.settings.updateHotelSettings)
  const rotateSlugMut = useMutation(api.settings.rotateAdminPortalSlug)

  const [storeSynced, setStoreSynced] = useState(false)
  const [bootstrapError, setBootstrapError] = useState<string | null>(null)
  const [bootstrapNotice, setBootstrapNotice] = useState<string | null>(null)
  const bootstrappedRef = useRef(false)

  // États du formulaire Code d'accès (activation nouvel employé ou code hebdomadaire 7j)
  const [codeInput, setCodeInput] = useState('')
  const [fullNameInput, setFullNameInput] = useState('')
  const [phoneInput, setPhoneInput] = useState('')
  const [codeSubmitting, setCodeSubmitting] = useState(false)
  const [codeError, setCodeError] = useState<string | null>(null)

  // Renvoi anti-lockout du code au propriétaire
  const [resendingOwnerEmail, setResendingOwnerEmail] = useState(false)
  const [resendFeedback, setResendFeedback] = useState<string | null>(null)

  const accessState = useQuery(
    api.team.getAdminAccessState,
    isAuthenticated ? { portalSlug } : 'skip',
  )

  const isAuthorized = accessState?.status === 'authorized'

  // Pré-remplissage Nom / Téléphone pour un nouvel employé
  useEffect(() => {
    if (accessState?.status === 'needs_activation') {
      if (accessState.prefillName && !fullNameInput) {
        setFullNameInput(accessState.prefillName)
      }
      if (accessState.prefillPhone && !phoneInput) {
        setPhoneInput(accessState.prefillPhone)
      }
    }
  }, [accessState, fullNameInput, phoneInput])

  // Initialisation automatique du tout premier propriétaire OU du 1er cycle hebdomadaire
  useEffect(() => {
    if (!isAuthenticated) {
      bootstrappedRef.current = false
      setStoreSynced(false)
      setBootstrapError(null)
      return
    }
    if (!accessState || bootstrappedRef.current) return

    const shouldBootstrap =
      accessState.status === 'needs_bootstrap' ||
      (accessState.status === 'authorized' && accessState.needsInitialWeeklySetup)

    if (!shouldBootstrap) return

    bootstrappedRef.current = true
    bootstrapOwnerMut({ portalSlug })
      .then((res) => {
        setBootstrapError(null)
        if (res.bootstrapped) {
          setBootstrapNotice(
            `Compte Propriétaire initialisé. Le premier code hebdomadaire (${res.initialCodeHint}) a été envoyé par email à ${res.recipientEmail}.`,
          )
        }
      })
      .catch((err) => {
        bootstrappedRef.current = false
        setBootstrapError(
          err instanceof Error
            ? err.message
            : 'Impossible d’initialiser le compte propriétaire.',
        )
      })
  }, [isAuthenticated, accessState, portalSlug, bootstrapOwnerMut])

  const snapshot = useQuery(
    api.settings.getAdminPortalSnapshot,
    isAuthorized ? { hotelId } : 'skip',
  )

  const roomTypesMapRef = useRef<Record<string, Id<'roomTypes'>>>({})

  useEffect(() => {
    if (!snapshot) return
    const typeMap: Record<string, Id<'roomTypes'>> = {}
    for (const rt of snapshot.roomTypes) {
      typeMap[rt.slug] = rt.id
    }
    roomTypesMapRef.current = typeMap

    syncAdminStoreFromConvex({
      hotelId: snapshot.hotelId,
      currentUserRole: snapshot.currentUserRole,
      currentUserName: snapshot.currentUserName,
      currentUserEmail: snapshot.currentUserEmail,
      ownerSecurityEmail: snapshot.ownerSecurityEmail,
      hotelName: snapshot.hotelName,
      hotelPhone: snapshot.hotelPhone,
      hotelWhatsapp: snapshot.hotelWhatsapp,
      hotelEmail: snapshot.hotelEmail,
      freeCancelHours: snapshot.freeCancelHours,
      lateCancelPenaltyPct: snapshot.lateCancelPenaltyPct,
      depositPercent: snapshot.depositPercent,
      touristTaxPerNightXof: snapshot.touristTaxPerNightXof,
      adminPortalSlug: snapshot.adminPortalSlug,
      roomTypes: snapshot.roomTypes,
      rooms: snapshot.rooms,
      bookings: snapshot.bookings,
      blocks: snapshot.blocks,
      payments: snapshot.payments,
      seasons: snapshot.seasons,
      auditLogs: snapshot.auditLogs,
    })
    setStoreSynced(true)
  }, [snapshot])

  useEffect(() => {
    if (!isAuthorized) {
      registerConvexAdminHandlers(null)
      return
    }

    registerConvexAdminHandlers({
      async createManualBooking(input) {
        await createManualBookingMut({
          hotelId,
          roomId: input.roomId as Id<'rooms'>,
          checkIn: input.checkIn,
          checkOut: input.checkOut,
          adults: input.adults,
          children: input.children,
          guestFullName: input.guestName,
          guestPhone: input.guestPhone,
          guestEmail: input.guestEmail || undefined,
          totalXof: input.totalXof,
          source: input.source,
          status: input.status,
          internalNotes: input.internalNotes || undefined,
        })
      },
      async transitionBookingStatus(bookingId, nextStatus) {
        await transitionStatusMut({
          hotelId,
          bookingId: bookingId as Id<'bookings'>,
          nextStatus,
        })
      },
      async createBlock(input) {
        await createBlockMut({
          hotelId,
          roomId: input.roomId as Id<'rooms'>,
          startDate: input.startDate,
          endDate: input.endDate,
          reason: input.reason,
        })
      },
      async deleteBlock(blockId) {
        await deleteBlockMut({
          hotelId,
          blockId: blockId as Id<'blocks'>,
        })
      },
      async recordManualPayment(input) {
        const res = await recordPaymentMut({
          hotelId,
          bookingId: input.bookingId as Id<'bookings'>,
          amountXof: input.amountXof,
          method: input.method,
          note: input.note || undefined,
        })
        return { receiptNumber: res.receiptNumber, amountXof: input.amountXof }
      },
      async updateHousekeeping(roomId, housekeepingStatus) {
        await updateHousekeepingMut({
          hotelId,
          roomId: roomId as Id<'rooms'>,
          housekeepingStatus,
        })
      },
      async updateRoomStatus(roomId, status) {
        await updateRoomStatusMut({
          hotelId,
          roomId: roomId as Id<'rooms'>,
          status,
        })
      },
      async setCategoryOccupancy(roomTypeSlug, occupied) {
        const roomTypeId = roomTypesMapRef.current[roomTypeSlug]
        if (!roomTypeId) return
        await setCategoryOccupancyMut({
          hotelId,
          roomTypeId,
          occupied,
        })
      },
      async setCategoryPublished(roomTypeSlug, isPublished) {
        const roomTypeId = roomTypesMapRef.current[roomTypeSlug]
        if (!roomTypeId) return
        await setCategoryPublishedMut({
          hotelId,
          roomTypeId,
          isPublished,
        })
      },
      async updateCategoryPrice(roomTypeSlug, weekdayXof, weekendXof) {
        const roomTypeId = roomTypesMapRef.current[roomTypeSlug]
        if (!roomTypeId) return
        await upsertRateMut({
          hotelId,
          roomTypeId,
          weekdayPriceXof: weekdayXof,
          weekendPriceXof: weekendXof,
          minNights: 1,
        })
      },
      async uploadRoomPhoto(file) {
        const uploadUrl = await generateRoomPhotoUploadUrlMut({ hotelId })
        const res = await fetch(uploadUrl, {
          method: 'POST',
          headers: {
            'Content-Type': file.type || 'application/octet-stream',
          },
          body: file,
        })
        if (!res.ok) {
          throw new Error(
            `Échec de l’envoi de l’image (${res.status}). Vérifiez votre connexion.`,
          )
        }
        const json = (await res.json()) as { storageId?: string }
        if (!json.storageId) {
          throw new Error('Réponse Convex Storage invalide lors de l’upload.')
        }
        return { storageId: json.storageId }
      },
      async createRoomWithDetails(input) {
        const res = await createRoomWithDetailsMut({
          hotelId,
          nameFr: input.nameFr,
          category: input.category,
          descriptionFr: input.descriptionFr,
          rulesFr: input.rulesFr,
          bedConfigFr: input.bedConfigFr,
          areaSqm: input.areaSqm,
          maxAdults: input.maxAdults,
          maxChildren: input.maxChildren,
          maxOccupancy: input.maxOccupancy,
          weekdayPriceXof: input.weekdayPriceXof,
          weekendPriceXof: input.weekendPriceXof,
          breakfastIncluded: input.breakfastIncluded,
          amenityCodes: input.amenityCodes,
          isPublished: input.isPublished,
          initialRooms: input.initialRooms,
          photos: input.photos.map((p) => ({
            storageId: p.storageId
              ? (p.storageId as Id<'_storage'>)
              : undefined,
            url: p.url,
            altFr: p.altFr,
            isCover: p.isCover,
          })),
        })
        return { slug: res.slug }
      },
      async updateRoomTypeDetails(input) {
        const roomTypeId =
          (input.roomTypeId as Id<'roomTypes'>) ||
          roomTypesMapRef.current[input.roomTypeSlug]
        if (!roomTypeId) {
          throw new Error('Catégorie de chambre introuvable.')
        }
        await updateRoomTypeDetailsMut({
          hotelId,
          roomTypeId,
          nameFr: input.nameFr,
          category: input.category,
          descriptionFr: input.descriptionFr,
          rulesFr: input.rulesFr,
          bedConfigFr: input.bedConfigFr,
          areaSqm: input.areaSqm,
          maxAdults: input.maxAdults,
          maxChildren: input.maxChildren,
          maxOccupancy: input.maxOccupancy,
          weekdayPriceXof: input.weekdayPriceXof,
          weekendPriceXof: input.weekendPriceXof,
          breakfastIncluded: input.breakfastIncluded,
          amenityCodes: input.amenityCodes,
          isPublished: input.isPublished,
          photos: input.photos
            ? input.photos.map((p) => ({
                storageId: p.storageId
                  ? (p.storageId as Id<'_storage'>)
                  : undefined,
                url: p.url,
                altFr: p.altFr,
                isCover: p.isCover,
              }))
            : undefined,
        })
      },
      async createPhysicalRoom(input) {
        const roomTypeId = roomTypesMapRef.current[input.roomTypeSlug]
        if (!roomTypeId) {
          throw new Error('Catégorie de chambre introuvable.')
        }
        await createPhysicalRoomMut({
          hotelId,
          roomTypeId,
          roomNumber: input.roomNumber,
          floor: input.floor,
          notes: input.notes,
        })
      },
      async addSeason(season) {
        await createSeasonMut({
          hotelId,
          name: season.name,
          startDate: season.startDate,
          endDate: season.endDate,
          priority: Math.max(1, Math.round(season.weekdayDeltaPct / 5)),
        })
      },
      async updateHotelSettings(patch) {
        await updateSettingsMut({
          hotelId,
          name: patch.hotelName,
          phone: patch.hotelPhone,
          whatsappPhone: patch.hotelWhatsapp,
          email: patch.hotelEmail,
          freeCancelHours: patch.freeCancelHours,
          lateCancelPenaltyPct: patch.lateCancelPenaltyPct,
          depositPercent: patch.depositPercent,
          touristTaxPerNightXof: patch.touristTaxPerNightXof,
        })
      },
      async rotateAdminPortalSlug() {
        const res = await rotateSlugMut({ hotelId })
        return res.newAdminPortalSlug
      },
    })

    return () => {
      registerConvexAdminHandlers(null)
    }
  }, [
    isAuthorized,
    hotelId,
    createManualBookingMut,
    transitionStatusMut,
    createBlockMut,
    deleteBlockMut,
    recordPaymentMut,
    updateHousekeepingMut,
    updateRoomStatusMut,
    setCategoryOccupancyMut,
    setCategoryPublishedMut,
    generateRoomPhotoUploadUrlMut,
    createRoomWithDetailsMut,
    updateRoomTypeDetailsMut,
    createPhysicalRoomMut,
    upsertRateMut,
    createSeasonMut,
    updateSettingsMut,
    rotateSlugMut,
  ])

  const handleSubmitCode = async (e: React.FormEvent) => {
    e.preventDefault()
    setCodeError(null)
    setCodeSubmitting(true)
    try {
      await verifyCodeMut({
        portalSlug,
        code: codeInput,
        fullName:
          accessState?.status === 'needs_activation' ? fullNameInput : undefined,
        phone:
          accessState?.status === 'needs_activation' ? phoneInput : undefined,
      })
      setCodeInput('')
    } catch (err) {
      setCodeError(
        err instanceof Error
          ? err.message
          : 'Impossible de vérifier ce code d’accès.',
      )
    } finally {
      setCodeSubmitting(false)
    }
  }

  const handleOwnerResendWeekly = async () => {
    setResendFeedback(null)
    setCodeError(null)
    setResendingOwnerEmail(true)
    try {
      const res = await resendOwnerCodeMut({ portalSlug })
      setResendFeedback(
        `Un nouveau code hebdomadaire (${res.codeHint}) vient d’être envoyé par email à ${res.maskedEmail}.`,
      )
    } catch (err) {
      setCodeError(
        err instanceof Error
          ? err.message
          : 'Impossible d’envoyer le code par email pour le moment.',
      )
    } finally {
      setResendingOwnerEmail(false)
    }
  }

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#141210] font-sans text-xs uppercase tracking-[0.16em] text-stone-300">
        Vérification de la session Convex...
      </div>
    )
  }

  // Ne jamais basculer silencieusement sur un store local en mémoire qui s'efface au F5
  if (!isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf8f5] p-6 font-sans text-[#181513]">
        <div className="max-w-lg space-y-3 border border-amber-400 bg-white p-6">
          <h1 className="font-serif text-2xl font-normal text-[#181513]">
            Connexion à la base Convex non établie
          </h1>
          <p className="text-sm leading-relaxed text-stone-700">
            Votre compte Clerk est bien connecté, mais Convex n’a pas encore
            validé le jeton d’authentification. Vos modifications ne pourraient
            pas être sauvegardées tant que la liaison Clerk ↔ Convex n’est pas
            active.
          </p>
          <p className="text-xs text-stone-600">
            Vérifiez que <code>CLERK_JWT_ISSUER_DOMAIN</code> correspond bien à
            votre instance Clerk puis rechargez la page.
          </p>
          <button
            className="mt-2 inline-flex cursor-pointer items-center border border-[#181513] bg-[#181513] px-4 py-2 text-xs font-medium uppercase tracking-[0.1em] text-white hover:bg-stone-800"
            onClick={() => window.location.reload()}
            type="button"
          >
            Réessayer la synchronisation
          </button>
        </div>
      </div>
    )
  }

  if (accessState === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#141210] font-sans text-xs uppercase tracking-[0.16em] text-stone-300">
        Vérification des droits d’accès...
      </div>
    )
  }

  if (bootstrapError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#141210] p-6 font-sans">
        <div className="w-full max-w-md border border-rose-400/50 bg-white p-6 text-[#181513]">
          <div className="flex items-center gap-2 text-rose-700">
            <AlertTriangle className="h-5 w-5" />
            <h1 className="font-serif text-2xl font-normal">
              Erreur d’initialisation
            </h1>
          </div>
          <p className="mt-3 text-sm text-stone-700">{bootstrapError}</p>
          <button
            className="mt-5 inline-flex cursor-pointer items-center gap-2 border border-stone-300 px-4 py-2 text-xs uppercase tracking-[0.1em] text-stone-700 hover:bg-stone-100"
            onClick={() => void signOut()}
            type="button"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Se déconnecter</span>
          </button>
        </div>
      </div>
    )
  }

  // 1) Accès révoqué / employé bloqué → éjection temps réel immédiate sur tous ses appareils
  if (accessState.status === 'revoked') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#141210] p-6 font-sans">
        <div className="w-full max-w-md border border-rose-500/40 bg-white p-7 text-[#181513]">
          <div className="mb-4 flex h-11 w-11 items-center justify-center border border-rose-200 bg-rose-50 text-rose-700">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-rose-700">
            Accès bloqué par la direction
          </p>
          <h1 className="mt-1 font-serif text-2xl font-normal text-[#181513]">
            Votre accès à {accessState.hotelName} a été désactivé
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-stone-600">
            Bonjour {accessState.memberName}, votre compte employé n’est plus
            autorisé à consulter ou modifier l’espace d’administration. Si vous
            pensez qu’il s’agit d’une erreur, contactez le propriétaire de
            l’établissement.
          </p>
          <button
            className="mt-6 inline-flex w-full cursor-pointer items-center justify-center gap-2 border border-[#181513] bg-[#181513] px-4 py-3 text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-stone-800"
            onClick={() => void signOut()}
            type="button"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Se déconnecter</span>
          </button>
        </div>
      </div>
    )
  }

  // 2) Nouvel employé : activation avec Code + Nom complet + Téléphone
  if (accessState.status === 'needs_activation') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#141210] p-4 font-sans">
        <div className="w-full max-w-md border border-white/15 bg-white text-[#181513] shadow-2xl">
          <div className="border-b border-stone-200 bg-[#1a1715] px-6 py-5 text-white">
            <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-amber-300">
              <KeyRound className="h-3.5 w-3.5" />
              <span>Activation compte employé</span>
            </div>
            <h1 className="mt-1 font-serif text-2xl font-normal">
              {accessState.hotelName}
            </h1>
            <p className="mt-1 text-xs text-stone-300">
              Renseignez le code transmis par la direction ainsi que votre
              identité pour rejoindre l’espace d’administration.
            </p>
          </div>

          <form className="space-y-4 p-6" onSubmit={handleSubmitCode}>
            <div>
              <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.1em] text-stone-600">
                Code d’accès de la direction *
              </label>
              <input
                autoComplete="one-time-code"
                className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 font-mono text-sm uppercase tracking-[0.14em] text-[#181513] focus:border-[#b45309] focus:outline-none"
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder="Ex. LWL-8K4P-92XQ"
                required
                type="text"
                value={codeInput}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.1em] text-stone-600">
                Nom et prénom complets *
              </label>
              <input
                className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm text-[#181513] focus:border-[#b45309] focus:outline-none"
                onChange={(e) => setFullNameInput(e.target.value)}
                placeholder="Ex. Aminata Ouédraogo"
                required
                type="text"
                value={fullNameInput}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.1em] text-stone-600">
                Numéro de téléphone *
              </label>
              <input
                className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 text-sm tabular-nums text-[#181513] focus:border-[#b45309] focus:outline-none"
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="Ex. +226 70 00 00 00"
                required
                type="tel"
                value={phoneInput}
              />
            </div>

            {accessState.prefillEmail && (
              <p className="border border-stone-200 bg-[#faf8f5] px-3 py-2 text-[11px] text-stone-600">
                Compte connecté : <strong>{accessState.prefillEmail}</strong>
              </p>
            )}

            {codeError && (
              <p className="border border-rose-300 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">
                {codeError}
              </p>
            )}

            <button
              className="flex w-full cursor-pointer items-center justify-center gap-2 bg-[#b45309] px-4 py-3 text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#92400e] disabled:opacity-60"
              disabled={codeSubmitting}
              type="submit"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>
                {codeSubmitting ? 'Vérification...' : 'Valider et activer mon accès'}
              </span>
            </button>

            <button
              className="flex w-full cursor-pointer items-center justify-center gap-2 border border-stone-300 px-4 py-2.5 text-[11px] uppercase tracking-[0.1em] text-stone-600 hover:bg-stone-100"
              onClick={() => void signOut()}
              type="button"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Changer de compte / Se déconnecter</span>
            </button>
          </form>
        </div>
      </div>
    )
  }

  // 3) Double sécurité hebdomadaire (7 jours) : Chef d'entreprise ET employés déjà actifs
  if (accessState.status === 'needs_weekly_code') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#141210] p-4 font-sans">
        <div className="w-full max-w-md border border-white/15 bg-white text-[#181513] shadow-2xl">
          <div className="border-b border-stone-200 bg-[#1a1715] px-6 py-5 text-white">
            <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.16em] text-amber-300">
              <Lock className="h-3.5 w-3.5" />
              <span>Double sécurité · Cycle 7 jours</span>
            </div>
            <h1 className="mt-1 font-serif text-2xl font-normal">
              Code de la semaine requis
            </h1>
            <p className="mt-1 text-xs text-stone-300">
              Bonjour {accessState.memberName}. Un nouveau code d’accès est
              généré tous les 7 jours et envoyé uniquement par email à la
              direction.
            </p>
          </div>

          <form className="space-y-4 p-6" onSubmit={handleSubmitCode}>
            {accessState.activeCodeHint && (
              <div className="flex items-center justify-between border border-stone-200 bg-[#faf8f5] px-3 py-2 text-[11px] text-stone-600">
                <span>
                  Cycle actif :{' '}
                  <strong className="font-mono text-[#181513]">
                    {accessState.activeCodeHint}
                  </strong>
                </span>
                <span>Expire le {formatExpiryFr(accessState.activeCodeExpiresAt)}</span>
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.1em] text-stone-600">
                Saisissez le code hebdomadaire *
              </label>
              <input
                autoComplete="one-time-code"
                autoFocus
                className="h-12 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3 font-mono text-base uppercase tracking-[0.16em] text-[#181513] focus:border-[#b45309] focus:outline-none"
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder="LWL-XXXX-XXXX"
                required
                type="text"
                value={codeInput}
              />
            </div>

            {codeError && (
              <p className="border border-rose-300 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">
                {codeError}
              </p>
            )}

            {resendFeedback && (
              <p className="border border-emerald-700/25 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-900">
                {resendFeedback}
              </p>
            )}

            <button
              className="flex w-full cursor-pointer items-center justify-center gap-2 bg-[#b45309] px-4 py-3 text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#92400e] disabled:opacity-60"
              disabled={codeSubmitting}
              type="submit"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>
                {codeSubmitting ? 'Vérification...' : 'Déverrouiller l’espace admin'}
              </span>
            </button>

            {accessState.isManager ? (
              <div className="border border-amber-300/60 bg-amber-50/70 p-3.5 text-xs text-stone-700">
                <div className="flex items-start gap-2">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#b45309]" />
                  <div className="space-y-2">
                    <p>
                      <strong>Propriétaire / Gérant :</strong> le code de cette
                      semaine a été envoyé à{' '}
                      <code className="bg-white px-1 py-0.5 text-[#181513]">
                        {accessState.maskedOwnerEmail}
                      </code>
                      .
                    </p>
                    <button
                      className="inline-flex cursor-pointer items-center gap-1.5 border border-[#b45309] bg-white px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-[#b45309] transition-colors hover:bg-[#b45309] hover:text-white disabled:opacity-60"
                      disabled={resendingOwnerEmail}
                      onClick={() => void handleOwnerResendWeekly()}
                      type="button"
                    >
                      <RefreshCw
                        className={
                          resendingOwnerEmail
                            ? 'h-3 w-3 animate-spin'
                            : 'h-3 w-3'
                        }
                      />
                      <span>
                        {resendingOwnerEmail
                          ? 'Envoi en cours...'
                          : 'Renvoyer un nouveau code par email'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <p className="border border-stone-200 bg-[#faf8f5] px-3 py-2.5 text-[11px] text-stone-600">
                Le code hebdomadaire est envoyé uniquement au chef de
                l’établissement. Demandez-lui le code actif de cette semaine.
              </p>
            )}

            <button
              className="flex w-full cursor-pointer items-center justify-center gap-2 border border-stone-300 px-4 py-2.5 text-[11px] uppercase tracking-[0.1em] text-stone-600 hover:bg-stone-100"
              onClick={() => void signOut()}
              type="button"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Se déconnecter</span>
            </button>
          </form>
        </div>
      </div>
    )
  }

  if (
    accessState.status !== 'authorized' ||
    snapshot === undefined ||
    !storeSynced
  ) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#141210] font-sans text-xs uppercase tracking-[0.16em] text-stone-300">
        Synchronisation Convex en cours...
      </div>
    )
  }

  return (
    <>
      {bootstrapNotice && (
        <div className="border-b border-emerald-700/30 bg-emerald-950 px-4 py-2.5 text-center font-sans text-xs text-emerald-100">
          <span>{bootstrapNotice}</span>
          <button
            className="ml-4 cursor-pointer underline hover:text-white"
            onClick={() => setBootstrapNotice(null)}
            type="button"
          >
            Fermer
          </button>
        </div>
      )}
      {children}
    </>
  )
}
