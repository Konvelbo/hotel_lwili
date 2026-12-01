import { useEffect, useRef, useState } from 'react'
import { useClerk, useUser } from '@clerk/tanstack-react-start'
import { useConvexAuth, useMutation, useQuery } from 'convex/react'
import {
  AlertTriangle,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
} from 'lucide-react'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import { AdminPortalNotFound } from '@/components/admin/AdminPortalNotFound'
import {
  registerConvexAdminHandlers,
  syncAdminStoreFromConvex,
} from './admin-store'

interface AdminConvexBridgeProps {
  hotelId: Id<'hotels'>
  portalSlug: string
  children: React.ReactNode
}

/**
 * Pont temps réel entre l'administration et le backend Convex authentifié via Clerk.
 * - URL secrète invalide ou expirée (rotation 7 jours) → 404 neutre (`AdminPortalNotFound`).
 * - Propriétaire et employés actifs ayant la bonne URL → accès DIRECT immédiat.
 * - Tout premier compte → initialisation automatique Propriétaire (`bootstrapFirstOwner`).
 * - Nouvel employé → saisie rapide Nom + Téléphone (`completeNewStaffProfile`) pour la fiche Équipe.
 * - Employé bloqué par le propriétaire → coupure instantanée multi-appareils (`revoked`).
 */
export function AdminConvexBridge({
  hotelId,
  portalSlug,
  children,
}: AdminConvexBridgeProps) {
  const { signOut } = useClerk()
  const { user: clerkUser } = useUser()
  const { isAuthenticated, isLoading: authLoading } = useConvexAuth()

  const bootstrapOwnerMut = useMutation(api.team.bootstrapFirstOwner)
  const completeProfileMut = useMutation(api.team.completeNewStaffProfile)
  const syncProfileMut = useMutation(api.team.syncCurrentUserProfile)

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
  const bootstrappedRef = useRef(false)
  const syncedEmailRef = useRef(false)

  // Profil rapide d'un nouvel employé arrivant via le lien actif de la semaine
  const [fullNameInput, setFullNameInput] = useState('')
  const [phoneInput, setPhoneInput] = useState('')
  const [profileSubmitting, setProfileSubmitting] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)

  const clerkEmail = clerkUser?.primaryEmailAddress?.emailAddress ?? undefined
  const clerkFullName =
    clerkUser?.fullName ||
    [clerkUser?.firstName, clerkUser?.lastName].filter(Boolean).join(' ') ||
    undefined

  const accessState = useQuery(
    api.team.getAdminAccessState,
    isAuthenticated ? { portalSlug } : 'skip',
  )

  const isAuthorized = accessState?.status === 'authorized'

  // Pré-remplissage Nom / Téléphone pour un nouvel employé
  useEffect(() => {
    if (accessState?.status === 'needs_profile') {
      const candidateName = accessState.prefillName || clerkFullName || ''
      if (candidateName && !fullNameInput) {
        setFullNameInput(candidateName)
      }
      if (accessState.prefillPhone && !phoneInput) {
        setPhoneInput(accessState.prefillPhone)
      }
    }
  }, [accessState, clerkFullName, fullNameInput, phoneInput])

  // Initialisation automatique du tout premier compte Propriétaire
  useEffect(() => {
    if (!isAuthenticated) {
      bootstrappedRef.current = false
      syncedEmailRef.current = false
      setStoreSynced(false)
      setBootstrapError(null)
      return
    }
    if (!accessState || bootstrappedRef.current) return
    if (accessState.status !== 'needs_bootstrap') return

    bootstrappedRef.current = true
    bootstrapOwnerMut({
      portalSlug,
      ownerEmail: clerkEmail,
      ownerFullName: clerkFullName,
    })
      .then(() => {
        setBootstrapError(null)
      })
      .catch((err) => {
        bootstrappedRef.current = false
        setBootstrapError(
          err instanceof Error
            ? err.message
            : 'Impossible d’initialiser le compte propriétaire.',
        )
      })
  }, [
    isAuthenticated,
    accessState,
    portalSlug,
    clerkEmail,
    clerkFullName,
    bootstrapOwnerMut,
  ])

  // Auto-guérison silencieuse si le profil Convex avait un email technique @clerk.local
  useEffect(() => {
    if (
      !isAuthorized ||
      !accessState?.needsEmailSync ||
      !clerkEmail ||
      syncedEmailRef.current
    ) {
      return
    }
    syncedEmailRef.current = true
    syncProfileMut({
      hotelId,
      email: clerkEmail,
      fullName: clerkFullName,
    }).catch(() => {
      syncedEmailRef.current = false
    })
  }, [
    isAuthorized,
    accessState,
    hotelId,
    clerkEmail,
    clerkFullName,
    syncProfileMut,
  ])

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

  const handleCompleteProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setProfileError(null)
    setProfileSubmitting(true)
    try {
      await completeProfileMut({
        portalSlug,
        fullName: fullNameInput,
        phone: phoneInput,
        email: clerkEmail,
      })
    } catch (err) {
      setProfileError(
        err instanceof Error
          ? err.message
          : 'Impossible d’enregistrer votre profil employé.',
      )
    } finally {
      setProfileSubmitting(false)
    }
  }

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#141210] font-sans text-xs uppercase tracking-[0.16em] text-stone-300">
        Vérification de la session Convex...
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf8f5] p-6 font-sans text-[#181513]">
        <div className="max-w-lg space-y-4 border border-stone-200 bg-white p-7">
          <h1 className="font-serif text-2xl font-normal text-[#181513]">
            Connexion à la base Convex non établie
          </h1>
          <p className="text-sm leading-relaxed text-[#57534e]">
            Votre compte est bien connecté, mais Convex n’a pas encore validé le
            jeton d’authentification. Rechargez la page ou vérifiez la variable{' '}
            <code>CLERK_JWT_ISSUER_DOMAIN</code>.
          </p>
          <button
            className="inline-flex h-11 cursor-pointer items-center border border-[#181513] bg-[#181513] px-5 text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-stone-800"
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

  // Si l'URL vient d'expirer ou d'être renouvelée en direct → 404 neutre immédiate
  if (accessState.status === 'invalid_portal') {
    return <AdminPortalNotFound />
  }

  if (bootstrapError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#141210] p-6 font-sans">
        <div className="w-full max-w-md border border-rose-300 bg-white p-7 text-[#181513]">
          <div className="flex items-center gap-2.5 text-[#9f1239]">
            <AlertTriangle className="h-5 w-5" />
            <h1 className="font-serif text-2xl font-normal text-[#181513]">
              Erreur d’initialisation
            </h1>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[#57534e]">
            {bootstrapError}
          </p>
          <button
            className="mt-6 inline-flex h-11 cursor-pointer items-center gap-2 border border-stone-300 px-5 text-xs font-medium uppercase tracking-[0.1em] text-[#181513] hover:bg-[#faf8f5]"
            onClick={() => void signOut()}
            type="button"
          >
            <LogOut className="h-4 w-4" />
            <span>Se déconnecter</span>
          </button>
        </div>
      </div>
    )
  }

  // Employé bloqué par le propriétaire → éjection temps réel immédiate sur tous ses appareils
  if (accessState.status === 'revoked') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#141210] p-6 font-sans">
        <div className="w-full max-w-md border border-rose-300 bg-white p-8 text-[#181513]">
          <div className="mb-5 flex h-11 w-11 items-center justify-center border border-rose-300 bg-rose-50 text-[#9f1239]">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h1 className="font-serif text-2xl font-normal text-[#181513] text-balance">
            Votre accès à {accessState.hotelName} a été désactivé
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#57534e]">
            Bonjour {accessState.memberName}, votre compte employé a été bloqué
            par la direction. Contactez le propriétaire de l’établissement si
            vous pensez qu’il s’agit d’une erreur.
          </p>
          <button
            className="mt-7 inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 border border-[#181513] bg-[#181513] px-4 text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-stone-800"
            onClick={() => void signOut()}
            type="button"
          >
            <LogOut className="h-4 w-4" />
            <span>Se déconnecter</span>
          </button>
        </div>
      </div>
    )
  }

  // Nouvel employé arrivant via la bonne URL active : saisie rapide Nom + Téléphone uniquement
  if (accessState.status === 'needs_profile') {
    const displayedEmail = clerkEmail || accessState.prefillEmail
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#141210] p-4 font-sans">
        <div className="w-full max-w-md border border-white/15 bg-white text-[#181513] shadow-[0_20px_25px_-5px_rgba(0,0,0,0.35)]">
          <div className="border-b border-stone-200 bg-[#1a1715] px-6 py-6 text-white">
            <div className="mb-3 flex h-10 w-10 items-center justify-center border border-[#fcd34d]/35 bg-[#fcd34d]/10 text-[#fcd34d]">
              <UserPlus className="h-4 w-4" />
            </div>
            <h1 className="font-serif text-2xl font-normal text-white text-balance">
              Complétez votre profil employé
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-stone-300">
              Ces informations permettent à la direction de vous identifier dans
              l’espace Équipe de {accessState.hotelName}.
            </p>
          </div>

          <form className="space-y-4 p-6" onSubmit={handleCompleteProfile}>
            <div>
              <label
                className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-[#57534e]"
                htmlFor="staff-fullname"
              >
                Nom et prénom complets *
              </label>
              <input
                className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3.5 text-sm text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:bg-white focus:outline-none"
                id="staff-fullname"
                onChange={(e) => setFullNameInput(e.target.value)}
                placeholder="Ex : Aminata Ouédraogo"
                required
                type="text"
                value={fullNameInput}
              />
            </div>

            <div>
              <label
                className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-[#57534e]"
                htmlFor="staff-phone"
              >
                Numéro de téléphone *
              </label>
              <input
                className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3.5 text-sm tabular-nums text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:bg-white focus:outline-none"
                id="staff-phone"
                onChange={(e) => setPhoneInput(e.target.value)}
                placeholder="Ex : +226 70 00 00 00"
                required
                type="tel"
                value={phoneInput}
              />
            </div>

            {displayedEmail && (
              <p className="border border-stone-200 bg-[#faf8f5] px-3.5 py-2.5 text-xs text-[#57534e]">
                Compte connecté :{' '}
                <strong className="text-[#181513]">{displayedEmail}</strong>
              </p>
            )}

            {profileError && (
              <p
                className="border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs text-[#9f1239]"
                role="alert"
              >
                {profileError}
              </p>
            )}

            <button
              className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 bg-[#b45309] px-4 text-xs font-medium uppercase tracking-[0.12em] text-white transition-colors hover:bg-[#92400e] disabled:opacity-60"
              disabled={profileSubmitting}
              type="submit"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>
                {profileSubmitting
                  ? 'Enregistrement...'
                  : 'Accéder à l’espace admin'}
              </span>
            </button>

            <button
              className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 border border-stone-300 px-4 text-xs font-medium uppercase tracking-[0.1em] text-[#57534e] transition-colors hover:border-[#181513] hover:text-[#181513]"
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

  return <>{children}</>
}
