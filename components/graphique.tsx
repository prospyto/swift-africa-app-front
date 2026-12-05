'use client'

import { useState } from 'react'

export interface SerieCourbe {
  nom: string
  couleur: string
  valeurs: number[]
}

const L = 600
const H = 200
const MG = { g: 34, d: 8, h: 10, b: 22 }

const dateCourte = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })

/** Plus petit palier « rond » au-dessus de la valeur max, pour que l'échelle soit lisible. */
function maxPropre(v: number): number {
  if (v <= 4) return 4
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  return ([1, 2, 2.5, 5, 10].find((m) => m * p >= v) ?? 10) * p
}

/** Courbes jour par jour. Un doigt (ou la souris) sur le graphique affiche les valeurs de ce jour. */
export function Courbe({ dates, series }: { dates: string[]; series: SerieCourbe[] }) {
  const [actif, setActif] = useState<number | null>(null)
  const n = dates.length
  const max = maxPropre(Math.max(0, ...series.flatMap((s) => s.valeurs)))
  const largeur = L - MG.g - MG.d
  const x = (i: number) => MG.g + (n <= 1 ? largeur / 2 : (i * largeur) / (n - 1))
  const y = (v: number) => MG.h + (H - MG.h - MG.b) * (1 - v / max)
  const chemin = (vals: number[]) => vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')

  function surPointeur(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - r.left) / r.width) * L
    const i = Math.round((px - MG.g) / (largeur / Math.max(1, n - 1)))
    setActif(Math.min(n - 1, Math.max(0, i)))
  }

  const repères = [0, 0.5, 1].map((f) => Math.round(f * (n - 1)))

  return (
    <div>
      <p className="text-xs font-medium text-gray-500">
        {actif != null ? dateCourte(dates[actif]) : `Total sur ${n} jours`}
      </p>
      <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
        {series.map((s) => (
          <li key={s.nom} className="flex items-center gap-1.5 text-sm">
            <span aria-hidden className="size-2.5 rounded-full" style={{ background: s.couleur }} />
            <span className="text-gray-600">{s.nom}</span>
            <strong className="tabular-nums">
              {actif != null ? s.valeurs[actif] : s.valeurs.reduce((a, b) => a + b, 0)}
            </strong>
          </li>
        ))}
      </ul>
      <svg
        viewBox={`0 0 ${L} ${H}`}
        role="img"
        aria-label={`Courbes : ${series.map((s) => s.nom).join(', ')}`}
        className="mt-2 w-full touch-pan-y select-none"
        onPointerMove={surPointeur}
        onPointerDown={surPointeur}
        onPointerLeave={() => setActif(null)}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}>
            <line x1={MG.g} x2={L - MG.d} y1={y(max * f)} y2={y(max * f)} stroke="#e5e7eb" strokeWidth="1" />
            <text x={MG.g - 6} y={y(max * f) + 4} textAnchor="end" fontSize="11" fill="#9ca3af">
              {Number.isInteger(max * f) ? max * f : (max * f).toFixed(1)}
            </text>
          </g>
        ))}
        {repères.map((i, k) => (
          <text
            key={i}
            x={x(i)}
            y={H - 6}
            textAnchor={k === 0 ? 'start' : k === repères.length - 1 ? 'end' : 'middle'}
            fontSize="11"
            fill="#9ca3af"
          >
            {dateCourte(dates[i])}
          </text>
        ))}
        {series.map((s) => (
          <path key={s.nom} d={chemin(s.valeurs)} fill="none" stroke={s.couleur} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {actif != null && (
          <>
            <line x1={x(actif)} x2={x(actif)} y1={MG.h} y2={H - MG.b} stroke="#9ca3af" strokeDasharray="3 3" />
            {series.map((s) => (
              <circle key={s.nom} cx={x(actif)} cy={y(s.valeurs[actif])} r="4" fill="#fff" stroke={s.couleur} strokeWidth="2.5" />
            ))}
          </>
        )}
      </svg>
    </div>
  )
}

/** Barres horizontales : un total par ligne. */
export function Barres({ lignes }: { lignes: { libelle: string; valeur: number }[] }) {
  const max = Math.max(1, ...lignes.map((l) => l.valeur))
  return (
    <ul className="space-y-3">
      {lignes.map((l) => (
        <li key={l.libelle}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate text-gray-700">{l.libelle}</span>
            <strong className="tabular-nums">{l.valeur}</strong>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-gray-100">
            <div className="h-full rounded-full bg-primary" style={{ width: `${(l.valeur / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}
