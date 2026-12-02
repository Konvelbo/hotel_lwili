import { useEffect, useRef, useState } from 'react'
import { useClerk, useUser } from '@clerk/tanstack-react-start'
import { useConvexAuth, useMutation, useQuery } from 'convex/react'
import {
  AlertTriangle,
  Clock,
  KeyRound,
  LogOut,
  Mail,
  Phone,
  ShieldAlert,
  ShieldCheck,
  User,
} from 'lucide-react'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import {
  clearPendingStaffDraft,
  readPendingStaffDraft,
} from '@/components/admin/AdminCustomSignUpForm'
import { AdminPortalNotFound } from '@/components/admin/AdminPortalNotFound'
import { formatUserError } from '@/lib/format-error'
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
  const registerPendingMut = useMutation(api.team.registerPendingStaffAccount)
  const redeemInviteMut = useMutation(api.team.redeemEmployeeInviteCode)
  const syncProfileMut = useMutation(api.team.syncCurrentUserProfile)

  const createManualBookingMut = useMutation(api.adminBookings.createManualBooking)
  const transitionStatusMut = useMutation(api.adminBookings.transitionBookingStatus)
  const updateBookingDetailsMut = useMutation(
    api.adminBookings.updateBookingDetails,
  )
  const confirmLateArrivalByStaffMut = useMutation(
    api.adminBookings.confirmLateArrivalByStaff,
  )
  const sendManualNoShowReminderMut = useMutation(
    api.adminBookings.sendManualNoShowReminder,
  )
  const createBlockMut = useMutation(api.adminBookings.createBlock)
  const deleteBlockMut = useMutation(api.adminBookings.deleteBlock)
  const recordPaymentMut = useMutation(api.payments.recordManualPayment)
  const sendPaymentInvoiceMut = useMutation(
    api.payments.sendPaymentInvoiceByEmail,
  )
  const updateInvoiceMetadataMut = useMutation(
    api.payments.updatePaymentInvoiceMetadata,
  )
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
  const deleteSeasonMut = useMutation(api.rates.deleteSeason)
  const updateSettingsMut = useMutation(api.settings.updateHotelSettings)
  const rotateSlugMut = useMutation(api.settings.rotateAdminPortalSlug)

  const [storeSynced, setStoreSynced] = useState(false)
  const [bootstrapError, setBootstrapError] = useState<string | null>(null)
  const bootstrappedRef = useRef(false)
  const pendingRegisteredRef = useRef(false)
  const syncedEmailRef = useRef(false)

  // Saisie du code personnel (pour un compte déjà en statut « En attente ») + fallback Nom/Tél si ancien compte Clerk
  const [inviteCodeInput, setInviteCodeInput] = useState('')
  const [fullNameInput, setFullNameInput] = useState('')
  const [phoneInput, setPhoneInput] = useState('')
  const [autoRegistering, setAutoRegistering] = useState(false)
  const [profileSubmitting, setProfileSubmitting] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)

  const clerkEmail = clerkUser?.primaryEmailAddress?.emailAddress ?? undefined
  const clerkUnsafeMeta = (clerkUser?.unsafeMetadata ?? {}) as {
    fullName?: string
    phone?: string
  }
  const clerkFullName =
    clerkUnsafeMeta.fullName ||
    clerkUser?.fullName ||
    [clerkUser?.firstName, clerkUser?.lastName].filter(Boolean).join(' ') ||
    undefined
  const clerkPhone =
    clerkUnsafeMeta.phone ||
    clerkUser?.primaryPhoneNumber?.phoneNumber ||
    undefined

  const accessState = useQuery(
    api.team.getAdminAccessState,
    isAuthenticated ? { portalSlug } : 'skip',
  )

  const isAuthorized = accessState?.status === 'authorized'

  // Auto-enregistrement immédiat en statut « En attente » dès la création de compte Clerk
  // lorsque le nom complet et le téléphone ont été renseignés dans le formulaire d'inscription.
  useEffect(() => {
    if (!isAuthenticated) {
      pendingRegisteredRef.current = false
      setAutoRegistering(false)
      return
    }
    if (
      !accessState ||
      accessState.status !== 'needs_pending_registration' ||
      pendingRegisteredRef.current
    ) {
      return
    }

    const draft = readPendingStaffDraft()
    const resolvedName = (
      draft?.fullName ||
      clerkFullName ||
      accessState.prefillName ||
      ''
    ).trim()
    const resolvedPhone = (
      draft?.phone ||
      clerkPhone ||
      accessState.prefillPhone ||
      ''
    ).trim()
    const resolvedEmail = clerkEmail || draft?.email || accessState.prefillEmail

    if (resolvedName && !fullNameInput) setFullNameInput(resolvedName)
    if (resolvedPhone && !phoneInput) setPhoneInput(resolvedPhone)

    if (
      resolvedName.length >= 2 &&
      resolvedPhone.replace(/[^\d]/g, '').length >= 8
    ) {
      pendingRegisteredRef.current = true
      setAutoRegistering(true)
      setProfileError(null)
      registerPendingMut({
        portalSlug,
        fullName: resolvedName,
        phone: resolvedPhone,
        email: resolvedEmail || undefined,
      })
        .then(() => {
          clearPendingStaffDraft()
        })
        .catch((err) => {
          pendingRegisteredRef.current = false
          setProfileError(
            formatUserError(
              err,
              'Impossible d’enregistrer votre demande en attente.',
            ),
          )
        })
        .finally(() => {
          setAutoRegistering(false)
        })
    }
  }, [
    isAuthenticated,
    accessState,
    portalSlug,
    clerkEmail,
    clerkFullName,
    clerkPhone,
    fullNameInput,
    phoneInput,
    registerPendingMut,
  ])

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
          formatUserError(
            err,
            'Impossible d’initialiser le compte propriétaire.',
          ),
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
      autoCancelNoShowEnabled: snapshot.autoCancelNoShowEnabled,
      noShowGraceDays: snapshot.noShowGraceDays,
      noShowReminderHour: snapshot.noShowReminderHour,
      noShowCutoffHour: snapshot.noShowCutoffHour,
      autoCancelPaidBookings: snapshot.autoCancelPaidBookings,
      ctaConfigJson: snapshot.ctaConfigJson,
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
      async updateBookingDetails(input) {
        const res = await updateBookingDetailsMut({
          hotelId,
          bookingId: input.bookingId as Id<'bookings'>,
          roomId: input.roomId as Id<'rooms'>,
          checkIn: input.checkIn,
          checkOut: input.checkOut,
          adults: input.adults,
          children: input.children,
          guestFullName: input.guestFullName,
          guestPhone: input.guestPhone,
          guestEmail: input.guestEmail || undefined,
          estimatedArrivalTime: input.estimatedArrivalTime || undefined,
          specialRequests: input.specialRequests || undefined,
          internalNotes: input.internalNotes || undefined,
          source: input.source,
          totalXof: input.totalXof,
          notifyGuestByEmail: input.notifyGuestByEmail,
          portalBaseUrl:
            typeof window !== 'undefined' ? window.location.origin : undefined,
        })
        return {
          emailQueued: res.emailQueued,
          changeSummary: res.changeSummary,
        }
      },
      async confirmLateArrivalByStaff(bookingId, note) {
        await confirmLateArrivalByStaffMut({
          hotelId,
          bookingId: bookingId as Id<'bookings'>,
          note,
        })
      },
      async sendManualNoShowReminder(bookingId) {
        const res = await sendManualNoShowReminderMut({
          hotelId,
          bookingId: bookingId as Id<'bookings'>,
          portalBaseUrl:
            typeof window !== 'undefined' ? window.location.origin : undefined,
        })
        return { sentTo: res.sentTo }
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
          sendInvoiceEmail: input.sendInvoiceEmail,
          overrideRecipientEmail: input.overrideRecipientEmail || undefined,
          stickerNumber: input.stickerNumber || undefined,
          customerCompany: input.customerCompany || undefined,
          customerIfu: input.customerIfu || undefined,
          customerRccm: input.customerRccm || undefined,
          customerAddress: input.customerAddress || undefined,
        })
        return {
          paymentId: res.paymentId,
          receiptNumber: res.receiptNumber,
          invoiceNumber: res.invoiceNumber,
          amountXof: input.amountXof,
          emailQueued: res.emailQueued,
        }
      },
      async sendPaymentInvoiceByEmail(input) {
        await sendPaymentInvoiceMut({
          hotelId,
          paymentId: input.paymentId as Id<'payments'>,
          recipientEmail: input.recipientEmail || undefined,
        })
      },
      async updatePaymentInvoiceMetadata(input) {
        await updateInvoiceMetadataMut({
          hotelId,
          paymentId: input.paymentId as Id<'payments'>,
          stickerNumber: input.stickerNumber || undefined,
          customerCompany: input.customerCompany || undefined,
          customerIfu: input.customerIfu || undefined,
          customerRccm: input.customerRccm || undefined,
          customerAddress: input.customerAddress || undefined,
        })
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
          floor: input.floor,
          roomNumber: input.roomNumber,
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
          throw new Error('Fiche chambre introuvable.')
        }
        await updateRoomTypeDetailsMut({
          hotelId,
          roomTypeId,
          roomId: input.roomId ? (input.roomId as Id<'rooms'>) : undefined,
          floor: input.floor,
          roomNumber: input.roomNumber,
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
      async deleteSeason(seasonId) {
        await deleteSeasonMut({
          hotelId,
          seasonId: seasonId as Id<'seasons'>,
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
          autoCancelNoShowEnabled: patch.autoCancelNoShowEnabled,
          noShowGraceDays: patch.noShowGraceDays,
          noShowReminderHour: patch.noShowReminderHour,
          noShowCutoffHour: patch.noShowCutoffHour,
          autoCancelPaidBookings: patch.autoCancelPaidBookings,
          ctaConfigJson: patch.ctaConfigJson,
        })
      },
      async rotateAdminPortalSlug() {
        const res = await rotateSlugMut({
          hotelId,
          portalBaseUrl:
            typeof window !== 'undefined' ? window.location.origin : undefined,
        })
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
    updateBookingDetailsMut,
    confirmLateArrivalByStaffMut,
    sendManualNoShowReminderMut,
    createBlockMut,
    deleteBlockMut,
    recordPaymentMut,
    sendPaymentInvoiceMut,
    updateInvoiceMetadataMut,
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
    deleteSeasonMut,
    updateSettingsMut,
    rotateSlugMut,
  ])

  const handleSubmitPendingProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setProfileError(null)
    setProfileSubmitting(true)
    try {
      await registerPendingMut({
        portalSlug,
        fullName: fullNameInput,
        phone: phoneInput,
        email: clerkEmail,
      })
      clearPendingStaffDraft()
    } catch (err) {
      setProfileError(
        formatUserError(
          err,
          'Impossible d’enregistrer votre demande en attente.',
        ),
      )
    } finally {
      setProfileSubmitting(false)
    }
  }

  const handleRedeemInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    setProfileError(null)
    setProfileSubmitting(true)
    try {
      await redeemInviteMut({
        portalSlug,
        code: inviteCodeInput,
        email: clerkEmail,
      })
      setInviteCodeInput('')
    } catch (err) {
      setProfileError(
        formatUserError(
          err,
          'Code invalide ou expiré. Contactez la direction.',
        ),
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
            onClick={() => void signOut({ redirectUrl: `/${portalSlug}/admin` })}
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
            onClick={() => void signOut({ redirectUrl: `/${portalSlug}/admin` })}
            type="button"
          >
            <LogOut className="h-4 w-4" />
            <span>Se déconnecter</span>
          </button>
        </div>
      </div>
    )
  }

  // Cas transitoire (ou ancien compte Clerk sans nom/téléphone) : finalise l'inscription en statut « En attente »
  if (accessState.status === 'needs_pending_registration') {
    if (autoRegistering) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#141210] font-sans text-xs uppercase tracking-[0.16em] text-stone-300">
          Transmission de votre demande à la direction...
        </div>
      )
    }

    const displayedEmail = clerkEmail || accessState.prefillEmail
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#141210] p-4 font-sans">
        <div className="w-full max-w-md border border-white/15 bg-white text-[#181513] shadow-[0_20px_25px_-5px_rgba(0,0,0,0.35)]">
          <div className="border-b border-stone-200 bg-[#1a1715] px-6 py-6 text-white">
            <div className="mb-3 flex h-10 w-10 items-center justify-center border border-[#fcd34d]/35 bg-[#fcd34d]/10 text-[#fcd34d]">
              <User className="h-4 w-4" />
            </div>
            <h1 className="font-serif text-2xl font-normal text-white text-balance">
              Compléter votre demande d’accès
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-stone-300">
              Renseignez votre nom complet et votre numéro pour apparaître en
              attente chez le gérant de {accessState.hotelName} afin qu’il vous
              génère votre code personnel.
            </p>
          </div>

          <form className="space-y-4 p-6" onSubmit={handleSubmitPendingProfile}>
            <div>
              <label
                className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-[#57534e]"
                htmlFor="staff-fullname"
              >
                Nom et prénom au complet *
              </label>
              <input
                autoFocus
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
                  ? 'Envoi en cours...'
                  : 'Transmettre ma demande'}
              </span>
            </button>

            <button
              className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 border border-stone-300 px-4 text-xs font-medium uppercase tracking-[0.1em] text-[#57534e] transition-colors hover:border-[#181513] hover:text-[#181513]"
              onClick={() => void signOut({ redirectUrl: `/${portalSlug}/admin` })}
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

  // Sécurité couche 2 : compte enregistré EN ATTENTE côté gérant → attend & saisit son code personnel
  if (accessState.status === 'pending_approval') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#141210] p-4 font-sans">
        <div className="w-full max-w-md border border-white/15 bg-white text-[#181513] shadow-[0_20px_25px_-5px_rgba(0,0,0,0.35)]">
          <div className="border-b border-stone-200 bg-[#1a1715] px-6 py-6 text-white">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="flex h-10 w-10 items-center justify-center border border-[#fcd34d]/35 bg-[#fcd34d]/10 text-[#fcd34d]">
                {accessState.hasCodeIssued ? (
                  <KeyRound className="h-4 w-4" />
                ) : (
                  <Clock className="h-4 w-4" />
                )}
              </div>
              <span className="border border-amber-400/40 bg-amber-400/15 px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.1em] text-[#fcd34d]">
                {accessState.hasCodeIssued
                  ? 'Code prêt à saisir'
                  : 'En attente de validation'}
              </span>
            </div>
            <h1 className="font-serif text-2xl font-normal text-white text-balance">
              {accessState.hasCodeIssued
                ? 'Activez votre accès avec votre code'
                : 'Demande transmise à la direction'}
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-stone-300">
              {accessState.hasCodeIssued
                ? `Le gérant de ${accessState.hotelName} vient de générer votre code personnel (${accessState.codeIssuedHint}). Saisissez-le ci-dessous pour entrer directement.`
                : `Votre compte apparaît désormais en attente chez le gérant de ${accessState.hotelName}. Dès qu’il vous transmet votre code personnel (par email ou WhatsApp), saisissez-le ci-dessous.`}
            </p>
          </div>

          <form className="space-y-4 p-6" onSubmit={handleRedeemInvite}>
            {/* Fiche déjà transmise au gérant (lecture seule, rien à ressaisir) */}
            <div className="space-y-1.5 border border-stone-200 bg-[#faf8f5] px-4 py-3 text-xs text-[#57534e]">
              <p className="flex items-center gap-2 font-medium text-[#181513]">
                <User className="h-3.5 w-3.5 text-[#b45309]" />
                <span>{accessState.memberName}</span>
              </p>
              <p className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-[#57534e]" />
                <span>{accessState.memberEmail}</span>
              </p>
              {accessState.memberPhone && (
                <p className="flex items-center gap-2 tabular-nums">
                  <Phone className="h-3.5 w-3.5 text-[#57534e]" />
                  <span>{accessState.memberPhone}</span>
                </p>
              )}
            </div>

            <div>
              <label
                className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.12em] text-[#57534e]"
                htmlFor="staff-invite-code"
              >
                Code personnel remis par la direction *
              </label>
              <input
                autoComplete="one-time-code"
                autoFocus
                className="h-11 w-full rounded-none border border-stone-300 bg-[#faf8f5] px-3.5 font-mono text-sm uppercase tracking-[0.14em] text-[#181513] placeholder:text-[#57534e] focus:border-[#b45309] focus:bg-white focus:outline-none"
                id="staff-invite-code"
                onChange={(e) =>
                  setInviteCodeInput(e.target.value.toUpperCase())
                }
                placeholder="Ex : LWL-8K4P-92XQ"
                required
                type="text"
                value={inviteCodeInput}
              />
            </div>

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
                  ? 'Vérification du code...'
                  : 'Valider mon code et accéder'}
              </span>
            </button>

            <button
              className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 border border-stone-300 px-4 text-xs font-medium uppercase tracking-[0.1em] text-[#57534e] transition-colors hover:border-[#181513] hover:text-[#181513]"
              onClick={() => void signOut({ redirectUrl: `/${portalSlug}/admin` })}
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
