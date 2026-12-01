'use client'

import { useEffect, useState } from 'react'
import { Truck } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { formatXOF } from '@/lib/store'
import { VILLES } from '@/lib/villes'

const CLE = 'sa_ville_livraison'

/** Prix indicatif de la livraison, avant de commander. La ville choisie est retenue sur l'appareil. */
export function DeliveryEstimate({ productId }: { productId: number }) {
  const [ville, setVille] = useState('')
  const [frais, setFrais] = useState<number | null>(null)
  const [indispo, setIndispo] = useState(false)

  useEffect(() => {
    try {
      setVille(localStorage.getItem(CLE) || '')
    } catch {
      // stockage indisponible : aucune ville retenue
    }
  }, [])

  useEffect(() => {
    setFrais(null)
    setIndispo(false)
    if (!ville) return
    let actif = true
    apiFetch<{ frais_livraison: string | number }>(
      `livraison/estimation/?produit=${productId}&ville=${encodeURIComponent(ville)}`,
      { auth: false },
    )
      .then((r) => actif && setFrais(Number(r.frais_livraison)))
      .catch(() => actif && setIndispo(true))
    return () => { actif = false }
  }, [productId, ville])

  function choisir(v: string) {
    setVille(v)
    try {
      localStorage.setItem(CLE, v)
    } catch {
      // ignoré
    }
  }

  return (
    <div className="mb-5 rounded-2xl border border-gray-100 bg-gray-50 p-4">
      <label htmlFor="estim-ville" className="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-800">
        <Truck className="size-4 text-primary" /> Livraison estimée
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <select
          id="estim-ville"
          value={ville}
          onChange={(e) => choisir(e.target.value)}
          className="rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
        >
          <option value="">Ma ville</option>
          {VILLES.map((v) => (
            <option key={v} value={v}>{v}</option>
          ))}
        </select>
        {frais != null && <span className="text-sm font-bold text-gray-900">{formatXOF(frais)}</span>}
        {indispo && <span className="text-xs text-gray-500">Estimation indisponible pour cette ville.</span>}
      </div>
      <p className="mt-2 text-xs text-gray-400">Prix indicatif. Le montant exact est confirmé à la commande.</p>
    </div>
  )
}
