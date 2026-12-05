'use client'

import { repeterSiVisible } from '@/lib/repeter'
import { useEffect, useState } from 'react'
import { armerSon, sonnerieMessage } from '@/lib/alerte-son'
import { apiFetch } from '@/lib/api'
import { EVENEMENT_INVITE, lireInvite } from '@/lib/invite'

/**
 * Nombre de messages non lus, actualisé régulièrement.
 * Connecté : commandes + questions. Visiteur : ses questions, s'il en a posé.
 */
export function useMessagesNonLus(actif: boolean, connecte: boolean, sonner = false): number {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!actif) { setN(0); return }
    let vivant = true
    let precedent: number | null = null // pas de son pour les messages déjà là à l'ouverture
    // le navigateur n'autorise le son qu'après un premier toucher
    if (sonner) window.addEventListener('pointerdown', armerSon)
    async function charger() {
      if (!connecte && !lireInvite()) { precedent = 0; setN(0); return }
      try {
        const [a, b] = await Promise.all([
          connecte ? apiFetch<{ non_lus: number }>('chat/non-lus/') : { non_lus: 0 },
          apiFetch<{ non_lus: number }>('questions/'),
        ])
        const total = (a.non_lus || 0) + (b.non_lus || 0)
        if (!vivant) return
        if (sonner && precedent !== null && total > precedent) sonnerieMessage()
        precedent = total
        setN(total)
      } catch {
        // silencieux
      }
    }
    charger()
    window.addEventListener(EVENEMENT_INVITE, charger)
    const arreter = repeterSiVisible(charger, 20_000)
    return () => {
      vivant = false
      window.removeEventListener('pointerdown', armerSon)
      window.removeEventListener(EVENEMENT_INVITE, charger)
      arreter()
    }
  }, [actif, connecte, sonner])
  return n
}
