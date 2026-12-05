'use client'

import { repeterSiVisible } from '@/lib/repeter'
import { useCallback, useEffect, useState } from 'react'
import { ClipboardList, MessageCircle } from 'lucide-react'
import { GlassCard } from '@/components/glass'
import { CarteAlertes } from '@/components/alertes'
import { MessagingModal } from '@/components/messaging-modal'
import { QuestionsInbox } from '@/components/questions'
import { apiFetch } from '@/lib/api'
import { lireInvite } from '@/lib/invite'
import { formatMessageTime, maskPhoneNumbers } from '@/lib/messaging'

interface ConvCommande {
  commande_id: number
  avec_role: string
  interlocuteur: string
  dernier_message: string
  dernier_envoi: string
  non_lus: number
}

/** Onglet Messages d'un visiteur sans compte : ses questions aux vendeurs. */
export function MessagesVisiteur({ onBrowse }: { onBrowse: () => void }) {
  const vide = (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-black/15 bg-white/60 px-6 py-14 text-center">
      <MessageCircle className="size-9 text-muted-foreground/60" />
      <div>
        <p className="font-semibold">Aucune discussion</p>
        <p className="mt-1 text-sm text-muted-foreground">Ouvrez un produit et posez votre question au vendeur.</p>
      </div>
      <button
        type="button"
        onClick={onBrowse}
        className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
      >
        Voir les produits
      </button>
    </div>
  )
  return (
    <section className="mx-auto grid max-w-2xl gap-5 px-3 py-6 md:px-6">
      <h1 className="text-2xl font-bold tracking-tight">Messages</h1>
      {lireInvite() ? <QuestionsInbox titre="Questions sur les produits" vide={vide} /> : vide}
    </section>
  )
}

/** Onglet Messages : questions sur les produits et discussions liées aux commandes, au même endroit. */
export function MessagesPage() {
  const [convs, setConvs] = useState<ConvCommande[] | null>(null)
  const [ouverte, setOuverte] = useState<ConvCommande | null>(null)

  const charger = useCallback(async () => {
    try {
      setConvs((await apiFetch<{ results: ConvCommande[] }>('chat/conversations/')).results)
    } catch {
      setConvs([])
    }
  }, [])

  useEffect(() => {
    charger()
    return repeterSiVisible(charger, 30_000)
  }, [charger])

  return (
    <section className="mx-auto grid max-w-2xl gap-5 px-3 py-6 md:px-6">
      <h1 className="text-2xl font-bold tracking-tight">Messages</h1>

      <CarteAlertes />

      <QuestionsInbox titre="Questions sur les produits" />

      {convs && convs.length > 0 && (
        <GlassCard className="p-5">
          <h2 className="mb-3 flex items-center gap-2 font-bold">
            <ClipboardList className="size-5 text-primary" /> Commandes
          </h2>
          <ul className="divide-y divide-black/5">
            {convs.map((c) => (
              <li key={`${c.commande_id}-${c.avec_role}`}>
                <button type="button" onClick={() => setOuverte(c)} className="flex w-full items-start gap-3 py-3 text-left">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      {c.interlocuteur} <span className="font-normal text-muted-foreground">· commande n° {c.commande_id}</span>
                    </span>
                    <span className="block truncate text-sm text-muted-foreground">{maskPhoneNumbers(c.dernier_message)}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <span className="text-[11px] text-gray-400">{formatMessageTime(c.dernier_envoi)}</span>
                    {c.non_lus > 0 && (
                      <span className="flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                        {c.non_lus}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </GlassCard>
      )}

      {convs && convs.length === 0 && (
        <VideSiRien />
      )}

      {ouverte && (
        <MessagingModal
          orderId={ouverte.commande_id}
          open
          initialAvecRole={ouverte.avec_role}
          onClose={() => { setOuverte(null); charger() }}
        />
      )}
    </section>
  )
}

/** Message d'accueil quand il n'y a aucune discussion de commande (les questions s'affichent seules si elles existent). */
function VideSiRien() {
  const [aDesQuestions, setADesQuestions] = useState<boolean | null>(null)
  useEffect(() => {
    apiFetch<{ results: unknown[] }>('questions/')
      .then((r) => setADesQuestions(r.results.length > 0))
      .catch(() => setADesQuestions(false))
  }, [])
  if (aDesQuestions !== false) return null
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-black/15 bg-white/60 px-6 py-14 text-center">
      <MessageCircle className="size-9 text-muted-foreground/60" />
      <div>
        <p className="font-semibold">Aucun message pour le moment</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Posez une question depuis la fiche d'un produit, ou discutez depuis une commande.
        </p>
      </div>
    </div>
  )
}
