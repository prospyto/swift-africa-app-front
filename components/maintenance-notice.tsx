'use client'

/** Avis « mode simulation ». Mettre NEXT_PUBLIC_MAINTENANCE=off (variable d'environnement du front) pour le masquer. */
export const MAINTENANCE_ACTIVE = process.env.NEXT_PUBLIC_MAINTENANCE !== 'off'

/** Chemin d'une roue dentée : `dents` dents, du rayon `creux` au rayon `sommet`, centrée en (0, 0). */
function cheminRoue(dents: number, creux: number, sommet: number) {
  const pas = (Math.PI * 2) / dents
  const points: string[] = []
  for (let i = 0; i < dents; i++) {
    const a = i * pas
    // chaque dent : montée, sommet plat, descente, creux plat
    const angles = [a - pas * 0.28, a - pas * 0.17, a + pas * 0.17, a + pas * 0.28]
    const rayons = [creux, sommet, sommet, creux]
    angles.forEach((ang, k) => points.push(`${(Math.cos(ang) * rayons[k]).toFixed(2)},${(Math.sin(ang) * rayons[k]).toFixed(2)}`))
  }
  return `M${points.join('L')}Z`
}

const GRANDE = cheminRoue(12, 26, 33)
const PETITE = cheminRoue(8, 16, 22)

/** Avis « mode simulation » avec deux engrenages qui tournent en sens contraire. */
export function MaintenanceNotice() {
  if (!MAINTENANCE_ACTIVE) return null
  return (
    <div
      role="status"
      className="mb-6 flex items-center gap-4 rounded-2xl border border-[#ff6b00]/30 bg-[#ff6b00]/10 p-4"
    >
      <svg viewBox="0 0 110 80" className="h-16 w-[88px] shrink-0" aria-hidden="true">
        {/* Décalages de départ calculés pour qu'une dent de la grande roue tombe dans un creux de la petite : */}
        <g transform="translate(36 42) rotate(-21.4)">
          <g className="sa-engrenage sa-engrenage-sens1">
            <path d={GRANDE} fill="#ff6b00" />
            <circle r="11" fill="#1a1a2e" />
            <circle r="4" fill="#ff6b00" />
          </g>
        </g>
        <g transform="translate(82 24) rotate(1.1)">
          <g className="sa-engrenage sa-engrenage-sens2">
            <path d={PETITE} fill="#ffa24d" />
            <circle r="7" fill="#1a1a2e" />
            <circle r="2.6" fill="#ffa24d" />
          </g>
        </g>
      </svg>
      <div className="min-w-0">
        <p className="text-sm font-bold text-white">Mode simulation</p>
        <p className="mt-0.5 text-xs leading-relaxed text-white/70">
          Swift Africa est en phase de test : les paiements sont simulés et aucun argent réel n'est débité. Vous pouvez tout essayer sans risque.
        </p>
      </div>
    </div>
  )
}
