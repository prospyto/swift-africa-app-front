'use client'

import { useEffect, useState } from 'react'
import { ArrowLeft, Check, MapPin, Share2, Star, Store } from 'lucide-react'
import { GlassCard, Skeleton } from '@/components/glass'
import { Catalog } from '@/components/catalog'
import { apiFetch } from '@/lib/api'
import { signalerVisite } from '@/lib/visites'
import type { Boutique } from '@/lib/types'

/** Page publique d'une boutique : visible aussi sans connexion. */
/** `id` : identifiant numérique OU slug (adresse /boutique/<slug>). */
export function BoutiquePage({ id, onBack }: { id: number | string; onBack: () => void }) {
  const [boutique, setBoutique] = useState<Boutique | null>(null)
  const [alleeId, setAlleeId] = useState<number | null>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading')
  const [copie, setCopie] = useState(false)

  useEffect(() => {
    let annule = false
    setState('loading')
    setAlleeId(null)
    apiFetch<Boutique>(`boutiques/${encodeURIComponent(String(id))}/`, { auth: false })
      .then((b) => {
        if (annule) return
        setBoutique(b)
        setState('ok')
        signalerVisite(b.slug || b.id)
      })
      .catch(() => {
        if (!annule) setState('error')
      })
    return () => {
      annule = true
    }
  }, [id])

  return (
    <div>
      <div className="mx-auto max-w-7xl px-3 pt-6 md:px-6">
        <button
          onClick={onBack}
          className="mb-4 flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Retour
        </button>

        {state === 'loading' && (
          <GlassCard className="p-6">
            <Skeleton className="h-7 w-1/3" />
            <Skeleton className="mt-3 h-4 w-2/3" />
          </GlassCard>
        )}

        {state === 'error' && (
          <GlassCard className="p-8 text-center text-muted-foreground">
            Cette boutique est introuvable.
          </GlassCard>
        )}

        {state === 'ok' && boutique && (
          <div className="overflow-hidden rounded-2xl border border-black/[0.06] bg-white">
            {boutique.banniere_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={boutique.banniere_url} alt="" className="aspect-[16/6] max-h-48 w-full object-cover" />
            ) : (
              <div className="h-16 bg-accent" aria-hidden />
            )}
            <div className="flex items-start gap-4 p-4 md:p-5">
              <div className="-mt-10 flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-4 border-white bg-accent text-primary shadow-sm">
                {boutique.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={boutique.logo_url} alt={`Logo de ${boutique.nom}`} className="size-full object-cover" />
                ) : (
                  <Store className="size-7" />
                )}
              </div>
              <div className="min-w-0 flex-1">
              <h1 className="text-balance text-xl font-bold tracking-tight md:text-2xl">{boutique.nom}</h1>
              {boutique.description && (
                <p className="mt-1 text-sm text-muted-foreground">{boutique.description}</p>
              )}
              <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span>
                  {boutique.nb_produits} produit{boutique.nb_produits > 1 ? 's' : ''}
                </span>
                {boutique.note_moyenne != null && (
                  <span className="flex items-center gap-1 font-medium text-foreground">
                    <Star className="size-3.5 fill-amber-400 text-amber-400" />
                    {String(boutique.note_moyenne).replace('.', ',')}
                    <span className="font-normal text-muted-foreground">({boutique.nb_avis} avis)</span>
                  </span>
                )}
                {boutique.en_vacances && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-800">En vacances</span>
                )}
                {(boutique.adresse_point_vente || boutique.villes.length > 0) && (
                  <span className="flex items-center gap-1">
                    <MapPin className="size-3.5" />
                    {boutique.adresse_point_vente || boutique.villes.join(', ')}
                  </span>
                )}
              </p>
              </div>
              {boutique.slug && (
                <button
                  type="button"
                  onClick={async () => {
                    const lien = `${window.location.origin}/boutique/${boutique.slug}`
                    try {
                      if (navigator.share) await navigator.share({ title: boutique.nom, url: lien })
                      else {
                        await navigator.clipboard.writeText(lien)
                        setCopie(true)
                        setTimeout(() => setCopie(false), 2000)
                      }
                    } catch {
                      /* partage annulé */
                    }
                  }}
                  aria-label={copie ? 'Lien copié' : 'Partager cette boutique'}
                  title={copie ? 'Lien copié' : 'Partager'}
                  className="flex size-10 shrink-0 items-center justify-center rounded-full border border-black/10 text-foreground transition hover:bg-accent hover:text-primary"
                >
                  {copie ? <Check className="size-[18px] text-success" /> : <Share2 className="size-[18px]" />}
                </button>
              )}
            </div>
          </div>
        )}

        {state === 'ok' && boutique && (boutique.allees?.length ?? 0) > 0 && (
          <div className="-mx-3 mt-4 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden" role="group" aria-label="Allées de la boutique">
            {[{ id: null as number | null, nom: 'Toutes les allées' }, ...(boutique.allees ?? [])].map((a) => (
              <button
                key={a.id ?? 'toutes'}
                onClick={() => setAlleeId(a.id)}
                aria-pressed={alleeId === a.id}
                className={`shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                  alleeId === a.id
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-black/10 bg-white text-muted-foreground hover:text-foreground'
                }`}
              >
                {a.nom}
              </button>
            ))}
          </div>
        )}
      </div>
      {state === 'ok' && boutique && <Catalog boutiqueId={boutique.id} alleeId={alleeId} />}
    </div>
  )
}
