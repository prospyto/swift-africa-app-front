'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, Loader2, MessageCircle, Send } from 'lucide-react'
import { GlassCard } from '@/components/glass'
import { apiFetch } from '@/lib/api'
import { garderInvite } from '@/lib/invite'
import { filEnAttente, oublierFil, ouvrirFil } from '@/lib/ouvrir-fil'
import { repeterSiVisible } from '@/lib/repeter'
import { useApp } from '@/lib/store'
import { formatMessageTime, maskPhoneNumbers } from '@/lib/messaging'

interface Message {
  id: number
  contenu: string
  envoye_le: string
  est_moi: boolean
}

interface Fil {
  id: number | null
  produit: { id: number; nom: string }
  interlocuteur?: string
  messages: Message[]
}

interface Resume {
  id: number
  produit: { id: number; nom: string }
  interlocuteur: string
  role: 'vendeur' | 'acheteur'
  dernier_message: string
  mis_a_jour_le: string
  non_lus: number
}

const erreurDe = (e: unknown) => (e instanceof Error ? e.message : 'Une erreur est survenue. Réessayez.')

/**
 * Un fil de messages. `url` sert à lire et à écrire :
 * produits/{id}/question/ (acheteur) ou questions/{id}/ (les deux, une fois le fil créé).
 */
function FilMessages({
  url,
  placeholder,
  onChange,
  onEnvoye,
}: {
  url: string
  placeholder: string
  onChange?: () => void
  onEnvoye?: (fil: Fil) => void
}) {
  const [fil, setFil] = useState<Fil | null>(null)
  const [texte, setTexte] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const bas = useRef<HTMLDivElement>(null)

  const charger = useCallback(async () => {
    try {
      setFil(await apiFetch<Fil>(url))
      onChange?.()
    } catch (e) {
      setErreur(erreurDe(e))
    }
  }, [url, onChange])

  useEffect(() => {
    setFil(null)
    setErreur(null)
    charger()
    return repeterSiVisible(charger, 20_000) // la réponse arrive sans recharger la page
  }, [charger])

  useEffect(() => {
    bas.current?.scrollIntoView({ block: 'end' })
  }, [fil?.messages.length])

  async function envoyer(e: React.FormEvent) {
    e.preventDefault()
    const contenu = texte.trim()
    if (!contenu || envoi) return
    setEnvoi(true)
    setErreur(null)
    try {
      const recu = await apiFetch<Fil & { invite?: string }>(url, { method: 'POST', body: { contenu } })
      if (recu.invite) garderInvite(recu.invite)
      setFil(recu)
      setTexte('')
      onEnvoye?.(recu)
    } catch (err) {
      setErreur(erreurDe(err))
    } finally {
      setEnvoi(false)
    }
  }

  if (!fil) {
    return erreur ? (
      <p className="text-sm text-red-600">{erreur}</p>
    ) : (
      <p className="flex items-center gap-2 text-sm text-gray-400">
        <Loader2 className="size-4 animate-spin" /> Chargement
      </p>
    )
  }

  return (
    <div>
      {fil.messages.length > 0 && (
        <div className="mb-3 flex max-h-64 flex-col gap-2 overflow-y-auto pr-1" aria-live="polite">
          {fil.messages.map((m) => (
            <div key={m.id} className={`flex flex-col ${m.est_moi ? 'items-end' : 'items-start'}`}>
              <p
                className={`max-w-[85%] whitespace-pre-line rounded-2xl px-3.5 py-2 text-sm ${
                  m.est_moi ? 'bg-primary text-primary-foreground' : 'bg-gray-100 text-gray-800'
                }`}
              >
                {maskPhoneNumbers(m.contenu)}
              </p>
              <span className="mt-0.5 text-[11px] text-gray-400">{formatMessageTime(m.envoye_le)}</span>
            </div>
          ))}
          <div ref={bas} />
        </div>
      )}
      <form onSubmit={envoyer} className="flex items-end gap-2">
        <textarea
          value={texte}
          onChange={(e) => setTexte(e.target.value)}
          maxLength={1000}
          rows={2}
          placeholder={placeholder}
          aria-label="Votre message"
          className="min-w-0 flex-1 resize-none rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
        />
        <button
          type="submit"
          disabled={!texte.trim() || envoi}
          aria-label="Envoyer"
          className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground transition hover:bg-primary/90 disabled:opacity-40"
        >
          {envoi ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
        </button>
      </form>
      {erreur && <p className="mt-2 text-xs text-red-600">{erreur}</p>}
      <p className="mt-2 text-[11px] text-gray-400">Les numéros de téléphone sont masqués : discutez ici, sur Swift Africa.</p>
    </div>
  )
}

/** Fiche produit : poser une question au vendeur avant de commander. */
export function QuestionsProduit({ productId }: { productId: number }) {
  const { user } = useApp()
  const [ouvert, setOuvert] = useState(false)

  useEffect(() => setOuvert(false), [productId])

  return (
    <div className="mb-5 rounded-2xl border border-gray-100 p-4">
      <button
        type="button"
        onClick={() => setOuvert((v) => !v)}
        aria-expanded={ouvert}
        className="flex w-full items-center gap-2 text-left text-sm font-semibold text-gray-800"
      >
        <MessageCircle className="size-4 text-primary" />
        Une question au vendeur ?
        <span className="ml-auto text-xs font-medium text-primary">
          {ouvert ? 'Fermer' : 'Écrire'}
        </span>
      </button>
      {ouvert && (
        <div className="mt-3">
          <FilMessages
            url={`produits/${productId}/question/`}
            placeholder="Taille, couleur, disponibilité, délai…"
            onEnvoye={(f) => {
              if (f.id != null) ouvrirFil({ id: f.id, produit: f.produit, interlocuteur: f.interlocuteur ?? 'Vendeur' })
            }}
          />
          {!user && (
            <p className="mt-1 text-[11px] text-gray-400">
              La réponse arrive dans l'onglet Messages, sur ce téléphone.
            </p>
          )}
        </div>
      )}
    </div>
  )
}

/** Boîte des questions, pour le vendeur (questions reçues) comme pour l'acheteur (questions posées). */
export function QuestionsInbox({
  titre = 'Questions sur les produits',
  vide = null,
}: {
  titre?: string
  /** affiché quand il n'y a aucun fil */
  vide?: React.ReactNode
}) {
  const [liste, setListe] = useState<Resume[] | null>(null)
  const [ouvert, setOuvert] = useState<Resume | null>(() => {
    const f = filEnAttente()
    return f ? { ...f, role: 'acheteur', dernier_message: '', mis_a_jour_le: '', non_lus: 0 } : null
  })
  useEffect(() => oublierFil(), [])

  const charger = useCallback(async () => {
    try {
      const r = await apiFetch<{ results: Resume[] }>('questions/')
      setListe(r.results)
    } catch {
      setListe([])
    }
  }, [])

  useEffect(() => {
    charger()
    return repeterSiVisible(charger, 30_000)
  }, [charger])

  if (!liste) return null
  if (liste.length === 0) return <>{vide}</>

  if (ouvert) {
    return (
      <GlassCard className="p-5">
        <button
          type="button"
          onClick={() => {
            setOuvert(null)
            charger()
          }}
          className="mb-3 flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Retour
        </button>
        <p className="mb-3 text-sm">
          <span className="font-semibold">{ouvert.interlocuteur}</span>
          <span className="text-muted-foreground"> · {ouvert.produit.nom}</span>
        </p>
        <FilMessages url={`questions/${ouvert.id}/`} placeholder="Votre réponse" />
      </GlassCard>
    )
  }

  const totalNonLus = liste.reduce((s, q) => s + q.non_lus, 0)

  return (
    <GlassCard className="p-5">
      <h2 className="mb-3 flex items-center gap-2 font-bold">
        <MessageCircle className="size-5 text-primary" />
        {titre}
        {totalNonLus > 0 && (
          <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">
            {totalNonLus}
          </span>
        )}
      </h2>
      <ul className="divide-y divide-black/5">
        {liste.map((q) => (
          <li key={q.id}>
            <button type="button" onClick={() => setOuvert(q)} className="flex w-full items-start gap-3 py-3 text-left">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">
                  {q.interlocuteur} <span className="font-normal text-muted-foreground">· {q.produit.nom}</span>
                </span>
                <span className="block truncate text-sm text-muted-foreground">{maskPhoneNumbers(q.dernier_message)}</span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-1">
                <span className="text-[11px] text-gray-400">{formatMessageTime(q.mis_a_jour_le)}</span>
                {q.non_lus > 0 && <span className="size-2 rounded-full bg-primary" aria-label="Non lu" />}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </GlassCard>
  )
}
