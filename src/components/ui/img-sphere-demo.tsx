import SphereImageGrid from '@/components/ui/img-sphere'
import {
  GOOGLE_CLIENT_REVIEWS,
  GOOGLE_SPHERE_REVIEWS,
} from '@/lib/reviews/google-maps-reviews'

export const CLIENT_REVIEWS = GOOGLE_CLIENT_REVIEWS
export const SPHERE_REVIEWS = GOOGLE_SPHERE_REVIEWS

export default function SphereDemo() {
  return (
    <main className="w-full p-6 flex justify-center items-center min-h-screen bg-[#181513]">
      <SphereImageGrid
        images={SPHERE_REVIEWS}
        containerSize={580}
        sphereRadius={220}
        autoRotate={true}
        autoRotateSpeed={0.25}
      />
    </main>
  )
}
