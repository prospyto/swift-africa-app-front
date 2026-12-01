'use client'

import { useCallback, useEffect, useState } from 'react'
import { Star, Loader2, MessageSquareText } from 'lucide-react'
import { apiFetch } from '@/lib/api'

interface Avis {
  id: number
  note: number
  commentaire: string
  auteur: string
  cree_le: string
}

interface Reponse {
  count: number
  note_moyenne: number | null
  results: Avis[]
  /** id d'une commande livrée que l'acheteur peut encore noter pour ce produit */
  peut_noter: number | null
}

function Etoiles({ note, taille = 'size-4' }: { note: number; taille?: string }) {
  return (
    <span className="inline-flex" aria-label={`${note} sur 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={taille}
          fill={note >= n - 0.25 ? '#f59e0b' : 'none'}
          stroke={note >= n - 0.25 ? '#f59e0b' : '#d1d5db'}
          strokeWidth={1.5}
        />
      ))}
    </span>
  )
}

function dateCourte(iso: string) {
  try {
    return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
  } catch {
    return ''
  }
}

export function ProductReviews({ productId, connecte }: { productId: number; connecte: boolean }) {
  const [data, setData] = useState<Reponse | null>(null)
  const [erreur, setErreur] = useState(false)
  const [note, setNote] = useState(0)
  const [commentaire, setCommentaire] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  const charger = useCallback(async () => {
    try {
      setErreur(false)
      setData(await apiFetch<Reponse>(`produits/${productId}/avis/`, { auth: connecte }))
    } catch {
      setErreur(true)
    }
  }, [productId, connecte])

  useEffect(() => {
    setData(null)
    setNote(0)
    setCommentaire('')
    setMsg(null)
    charger()
  }, [charger])

  async function envoyer() {
    if (!note || !data?.peut_noter || envoi) return
    setEnvoi(true)
    setMsg(null)
    try {
      await apiFetch(`produits/${productId}/avis/`, {
        method: 'POST',
        body: { commande: data.peut_noter, note, commentaire },
      })
      setNote(0)
      setCommentaire('')
      await charger()
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : "L'avis n'a pas pu être envoyé.")
    } finally {
      setEnvoi(false)
    }
  }

  if (erreur) return null
  if (!data) {
    return (
      <div className="mb-5 flex items-center gap-2 text-sm text-gray-400">
        <Loader2 className="size-4 animate-spin" /> Chargement des avis
      </div>
    )
  }

  return (
    <section className="mb-5" aria-label="Avis sur le produit">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-gray-900">Avis des acheteurs</h3>
        {data.count > 0 && data.note_moyenne != null && (
          <span className="flex items-center gap-1.5 text-sm font-semibold text-gray-700">
            <Etoiles note={data.note_moyenne} />
            {data.note_moyenne.toFixed(1)}
            <span className="font-normal text-gray-400">({data.count})</span>
          </span>
        )}
      </div>

      {data.peut_noter != null && (
        <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
          <p className="mb-2 text-sm font-semibold text-gray-800">Vous avez reçu ce produit. Qu'en pensez-vous ?</p>
          <div className="mb-3 flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setNote(n)}
                aria-label={`${n} étoile${n > 1 ? 's' : ''}`}
                className="transition-transform hover:scale-110"
              >
                <Star
                  className="size-7"
                  fill={note >= n ? '#f59e0b' : 'none'}
                  stroke={note >= n ? '#f59e0b' : '#9ca3af'}
                  strokeWidth={1.5}
                />
              </button>
            ))}
          </div>
          <textarea
            value={commentaire}
            onChange={(e) => setCommentaire(e.target.value)}
            maxLength={1000}
            rows={2}
            placeholder="Votre commentaire (facultatif)"
            className="mb-3 w-full resize-none rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
          />
          {msg && <p className="mb-2 text-xs text-red-600">{msg}</p>}
          <button
            type="button"
            onClick={envoyer}
            disabled={!note || envoi}
            className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-40"
          >
            {envoi && <Loader2 className="size-4 animate-spin" />}
            Publier mon avis
          </button>
        </div>
      )}

      {data.count === 0 ? (
        <p className="flex items-center gap-2 rounded-2xl bg-gray-50 p-4 text-sm text-gray-500">
          <MessageSquareText className="size-4 shrink-0" />
          Aucun avis pour l'instant. Seuls les acheteurs ayant reçu ce produit peuvent en laisser un.
        </p>
      ) : (
        <ul className="divide-y divide-gray-100 rounded-2xl border border-gray-100">
          {data.results.map((a) => (
            <li key={a.id} className="p-4">
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-gray-800">{a.auteur}</span>
                <span className="text-xs text-gray-400">{dateCourte(a.cree_le)}</span>
              </div>
              <Etoiles note={a.note} taille="size-3.5" />
              {a.commentaire && <p className="mt-1.5 text-sm leading-relaxed text-gray-600">{a.commentaire}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
