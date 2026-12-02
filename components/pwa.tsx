'use client'

import { useEffect, useState } from 'react'
import { Download, Share, X } from 'lucide-react'

interface EvenementInstallation extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

/** Enregistre le service worker (production uniquement) : c'est ce qui rend l'application installable. */
export function EnregistrerServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  }, [])
  return null
}

/** État de l'installation : possibilité d'installer en un geste (Android/Chrome) ou explication (iPhone). */
export function useInstallation() {
  const [evenement, setEvenement] = useState<EvenementInstallation | null>(null)
  const [installee, setInstallee] = useState(false)
  const [ios, setIos] = useState(false)

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true
    setInstallee(standalone)
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone)

    const avant = (e: Event) => {
      e.preventDefault()
      setEvenement(e as EvenementInstallation)
    }
    const apres = () => {
      setInstallee(true)
      setEvenement(null)
    }
    window.addEventListener('beforeinstallprompt', avant)
    window.addEventListener('appinstalled', apres)
    return () => {
      window.removeEventListener('beforeinstallprompt', avant)
      window.removeEventListener('appinstalled', apres)
    }
  }, [])

  async function installer() {
    if (!evenement) return
    await evenement.prompt()
    await evenement.userChoice.catch(() => {})
    setEvenement(null)
  }

  return { installee, peutInstaller: !!evenement, ios, installer }
}

const CLE_BANDEAU = 'sa_bandeau_install_ferme'

/** Bandeau discret proposant d'installer l'application ; fermé, il ne revient pas. */
export function BandeauInstallation() {
  const { installee, peutInstaller, installer } = useInstallation()
  const [ferme, setFerme] = useState(true)

  useEffect(() => {
    try {
      setFerme(localStorage.getItem(CLE_BANDEAU) === '1')
    } catch {
      setFerme(false)
    }
  }, [])

  if (installee || !peutInstaller || ferme) return null

  function fermer() {
    setFerme(true)
    try {
      localStorage.setItem(CLE_BANDEAU, '1')
    } catch {
      // ignoré
    }
  }

  return (
    <div className="fixed inset-x-3 bottom-24 z-40 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-[#111827] p-3 pl-4 text-white shadow-2xl md:bottom-28">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary">
        <Download className="size-5" />
      </span>
      <p className="min-w-0 flex-1 text-sm leading-snug">
        <span className="font-semibold">Installer Swift Africa</span>
        <span className="block text-xs text-white/65">Un accès direct depuis votre écran d'accueil.</span>
      </p>
      <button type="button" onClick={installer} className="rounded-xl bg-primary px-3.5 py-2 text-sm font-bold">
        Installer
      </button>
      <button type="button" onClick={fermer} aria-label="Fermer" className="p-1 text-white/60 hover:text-white">
        <X className="size-4" />
      </button>
    </div>
  )
}

/** Carte des Paramètres : installer l'application, ou comment le faire sur iPhone. */
export function CarteInstallation() {
  const { installee, peutInstaller, ios, installer } = useInstallation()
  if (installee) return null
  if (!peutInstaller && !ios) return null

  return (
    <div className="glass rounded-2xl p-5">
      <h2 className="mb-1 flex items-center gap-2 font-bold">
        <Download className="size-5 text-primary" /> Installer l'application
      </h2>
      {peutInstaller ? (
        <>
          <p className="mb-3 text-sm text-muted-foreground">Ouvrez Swift Africa depuis votre écran d'accueil, comme une application.</p>
          <button type="button" onClick={installer} className="h-10 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground">
            Installer
          </button>
        </>
      ) : (
        <p className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
          Dans Safari, touchez <Share className="inline size-4" aria-label="Partager" /> puis « Sur l'écran d'accueil ».
        </p>
      )}
    </div>
  )
}
