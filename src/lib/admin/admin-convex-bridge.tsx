import { useEffect, useRef, useState } from 'react'
import { useConvexAuth, useMutation, useQuery } from 'convex/react'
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

/**
 * Pont temps réel entre l'interface d'administration et le backend Convex authentifié via Clerk.
 * 1) Associe automatiquement le premier gérant Clerk à l'hôtel lors du tout premier accès.
 * 2) Hydrate `admin-store` en direct à chaque nouvelle réservation publique ou action réception.
 * 3) Route toutes les actions admin (création manuelle, statuts, blocages, paiements, ménage, tarifs)
 *    vers les mutations ACID Convex.
 */
export function AdminConvexBridge({
  hotelId,
  portalSlug,
  children,
}: AdminConvexBridgeProps) {
  const { isAuthenticated, isLoading: authLoading } = useConvexAuth()
  const ensureFirstManager = useMutation(api.settings.ensureFirstHotelManager)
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

  const [membershipReady, setMembershipReady] = useState(false)
  const [storeSynced, setStoreSynced] = useState(false)
  const [accessError, setAccessError] = useState<string | null>(null)
  const bootstrappedRef = useRef(false)

  useEffect(() => {
    if (!isAuthenticated) {
      bootstrappedRef.current = false
      setMembershipReady(false)
      setStoreSynced(false)
      return
    }
    if (authLoading || bootstrappedRef.current) return
    bootstrappedRef.current = true

    ensureFirstManager({ portalSlug })
      .then(() => {
        setMembershipReady(true)
        setAccessError(null)
      })
      .catch((err) => {
        bootstrappedRef.current = false
        setAccessError(
          err instanceof Error
            ? err.message
            : 'Accès refusé à cet établissement.',
        )
      })
  }, [authLoading, isAuthenticated, portalSlug, ensureFirstManager])

  const snapshot = useQuery(
    api.settings.getAdminPortalSnapshot,
    membershipReady ? { hotelId } : 'skip',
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
    if (!membershipReady) return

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
    membershipReady,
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

  if (accessError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf8f5] p-6 font-sans text-[#181513]">
        <div className="max-w-md border border-rose-300 bg-white p-6">
          <h1 className="font-serif text-2xl font-normal text-[#181513]">
            Accès non autorisé
          </h1>
          <p className="mt-2 text-sm text-rose-800">{accessError}</p>
        </div>
      </div>
    )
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
        <div className="max-w-lg border border-amber-400 bg-white p-6 space-y-3">
          <h1 className="font-serif text-2xl font-normal text-[#181513]">
            Connexion à la base Convex non établie
          </h1>
          <p className="text-sm text-stone-700 leading-relaxed">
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

  if (!membershipReady || snapshot === undefined || !storeSynced) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#141210] font-sans text-xs uppercase tracking-[0.16em] text-stone-300">
        Synchronisation Convex en cours...
      </div>
    )
  }

  return <>{children}</>
}
