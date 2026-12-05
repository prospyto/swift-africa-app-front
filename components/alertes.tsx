'use client'

import { useEffect, useState } from 'react'
import { BellRing } from 'lucide-react'
import { abonner, alertesPossibles } from '@/lib/push'

/** Onglet Messages : proposer les alertes sur le téléphone tant qu'elles ne sont pas actives. */
export function CarteAlertes() {
  const [etat, setEtat] = useState<'cache' | 'proposer' | 'refuse' | 'iphone'>('cache')
  const [enCours, setEnCours] = useState(false)
  const [erreur, setErreur] = useState(false)

  useEffect(() => {
    if (!alertesPossibles()) {
      // Sur iPhone, les alertes n'existent qu'une fois le site ajouté à l'écran d'accueil.
      if (/iphone|ipad|ipod/i.test(navigator.userAgent)) setEtat('iphone')
      return
    }
    if (Notification.permission === 'default') setEtat('proposer')
    else if (Notification.permission === 'denied') setEtat('refuse')
    else abonner().catch(() => setEtat('proposer'))
  }, [])

  async function activer() {
    setEnCours(true)
    setErreur(false)
    try {
      const reponse = await Notification.requestPermission()
      if (reponse !== 'granted') {
        setEtat(reponse === 'denied' ? 'refuse' : 'proposer')
        return
      }
      await abonner()
      setEtat('cache')
    } catch {
      setErreur(true)
    } finally {
      setEnCours(false)
    }
  }

  if (etat === 'cache') return null

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-primary/30 bg-accent p-4">
      <BellRing className="size-6 shrink-0 text-primary" />
      <p className="min-w-0 flex-1 text-sm">
        <span className="block font-semibold">Soyez averti des messages</span>
        <span className="text-muted-foreground">
          {etat === 'proposer' && 'Une alerte sur ce téléphone, même application fermée.'}
          {etat === 'refuse' && 'Les notifications sont bloquées. Autorisez-les dans les réglages de votre navigateur.'}
          {etat === 'iphone' && "Sur iPhone, ajoutez d'abord Swift Africa à l'écran d'accueil (Partager, puis « Sur l'écran d'accueil »)."}
        </span>
        {erreur && <span className="mt-1 block text-red-600">Activation impossible pour le moment. Réessayez.</span>}
      </p>
      {etat === 'proposer' && (
        <button
          type="button"
          onClick={activer}
          disabled={enCours}
          className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-60"
        >
          {enCours ? 'Activation…' : 'Activer les alertes'}
        </button>
      )}
    </div>
  )
}
