'use client'

import { repeterSiVisible } from '@/lib/repeter'
import { useEffect, useState } from 'react'
import { apiFetch } from '@/lib/api'
import { EVENEMENT_INVITE, lireInvite } from '@/lib/invite'

/**
 * Nombre de messages non lus, actualisé régulièrement.
 * Connecté : commandes + questions. Visiteur : ses questions, s'il en a posé.
 */
export function useMessagesNonLus(actif: boolean, connecte: boolean): number {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!actif) { setN(0); return }
    let vivant = true
    async function charger() {
      if (!connecte && !lireInvite()) { setN(0); return }
      try {
        const [a, b] = await Promise.all([
          connecte ? apiFetch<{ non_lus: number }>('chat/non-lus/') : { non_lus: 0 },
          apiFetch<{ non_lus: number }>('questions/'),
        ])
        if (vivant) setN((a.non_lus || 0) + (b.non_lus || 0))
      } catch {
        // silencieux
      }
    }
    charger()
    window.addEventListener(EVENEMENT_INVITE, charger)
    const arreter = repeterSiVisible(charger, 45_000)
    return () => { vivant = false; window.removeEventListener(EVENEMENT_INVITE, charger); arreter() }
  }, [actif, connecte])
  return n
}
