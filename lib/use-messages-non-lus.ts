'use client'

import { repeterSiVisible } from '@/lib/repeter'
import { useEffect, useState } from 'react'
import { apiFetch } from '@/lib/api'

/** Nombre de messages non lus (commandes + questions), actualisé toutes les 30 s. */
export function useMessagesNonLus(actif: boolean): number {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!actif) { setN(0); return }
    let vivant = true
    async function charger() {
      try {
        const [a, b] = await Promise.all([
          apiFetch<{ non_lus: number }>('chat/non-lus/'),
          apiFetch<{ non_lus: number }>('questions/'),
        ])
        if (vivant) setN((a.non_lus || 0) + (b.non_lus || 0))
      } catch {
        // silencieux
      }
    }
    charger()
    const arreter = repeterSiVisible(charger, 45_000)
    return () => { vivant = false; arreter() }
  }, [actif])
  return n
}
