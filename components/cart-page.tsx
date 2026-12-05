'use client'

import { suivreClic } from '@/lib/suivi'
import { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import { MapPin, Minus, Plus, ShieldCheck, ShoppingBag, Store, Trash2 } from 'lucide-react'
import { Spinner } from '@/components/glass'
import { useToast } from '@/components/toast'
import { useApp, formatXOF } from '@/lib/store'
import { VILLES, cleBoutique } from '@/lib/villes'
import type { CartItem } from '@/lib/types'

const champ =
  'w-full rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25'

interface Groupe {
  cle: string
  boutique: string
  boutiqueId: number | null
  items: CartItem[]
  sousTotal: number
}

/** Saisie de livraison gardée le temps de se connecter. */
export const CLE_LIVRAISON = 'sa_livraison'

/**
 * Onglet Panier de l'acheteur ou du visiteur. Une commande = une boutique (livreur différent pour chacune) :
 * chaque boutique a donc son propre bouton « Commander ».
 */
export function CartPage({
  onOrdered,
  onBrowse,
  onOpenBoutique,
  onLoginRequired,
}: {
  /** appelé après une commande ; `restant` = nombre de boutiques encore dans le panier */
  onOrdered: (restant: number) => void
  onBrowse: () => void
  onOpenBoutique: (id: number) => void
  /** présent pour un visiteur : valider la commande ouvre l'inscription */
  onLoginRequired?: () => void
}) {
  const { cart, updateQty, removeFromCart, checkout } = useApp()
  const { toast } = useToast()
  const [ville, setVille] = useState(VILLES[0])
  const [adresse, setAdresse] = useState('')
  const [etiquettes, setEtiquettes] = useState<Record<string, string>>({})
  const [enCours, setEnCours] = useState<string | null>(null)
  const [relu, setRelu] = useState(false)

  useEffect(() => {
    try {
      const s = JSON.parse(sessionStorage.getItem(CLE_LIVRAISON) || 'null')
      if (s) {
        if (VILLES.includes(s.ville)) setVille(s.ville)
        setAdresse(s.adresse || '')
        setEtiquettes(s.etiquettes || {})
      }
    } catch {
      // rien à reprendre
    }
    setRelu(true)
  }, [])

  useEffect(() => {
    if (!relu) return
    try {
      sessionStorage.setItem(CLE_LIVRAISON, JSON.stringify({ ville, adresse, etiquettes }))
    } catch {
      // stockage indisponible
    }
  }, [relu, ville, adresse, etiquettes])

  const groupes = useMemo<Groupe[]>(() => {
    const map = new Map<string, Groupe>()
    for (const item of cart) {
      const cle = cleBoutique(item.product)
      const g = map.get(cle) ?? {
        cle,
        boutique: item.product.vendeur || 'Boutique',
        boutiqueId: item.product.vendeur_id ?? null,
        items: [],
        sousTotal: 0,
      }
      g.items.push(item)
      g.sousTotal += (item.product.prix_solde ?? item.product.prix) * item.quantite
      map.set(cle, g)
    }
    return Array.from(map.values())
  }, [cart])

  async function commander(g: Groupe) {
    if (enCours) return
    suivreClic('commander')
    if (!adresse.trim()) {
      toast('Indiquez votre adresse de livraison avant de commander.', 'error')
      return
    }
    if (onLoginRequired) {
      onLoginRequired()
      return
    }
    setEnCours(g.cle)
    try {
      await checkout(adresse.trim(), ville, etiquettes[g.cle], g.cle)
      setEtiquettes((prev) => {
        const { [g.cle]: _retire, ...reste } = prev
        return reste
      })
      toast(`Commande envoyée à ${g.boutique}. Financez-la depuis l'onglet Commandes.`)
      onOrdered(groupes.length - 1)
    } catch (err) {
      toast(err instanceof Error ? err.message : 'La commande a échoué. Réessayez.', 'error')
    } finally {
      setEnCours(null)
    }
  }

  if (cart.length === 0) {
    return (
      <section className="mx-auto max-w-xl px-3 py-10 md:px-6">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-black/15 bg-white/60 px-6 py-14 text-center">
          <ShoppingBag className="size-9 text-muted-foreground/60" />
          <div>
            <p className="font-semibold">Votre panier est vide</p>
            <p className="mt-1 text-sm text-muted-foreground">Ajoutez des produits, ils apparaîtront ici par boutique.</p>
          </div>
          <button
            type="button"
            onClick={onBrowse}
            className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
          >
            Voir les produits
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-2xl px-3 py-4 md:px-6 md:py-6">
      <h1 className="mb-4 text-2xl font-bold tracking-tight">Panier</h1>

      {/* Livraison : saisie une seule fois pour toutes les boutiques */}
      <div className="mb-4 grid gap-3 rounded-2xl border border-black/[0.06] bg-white p-4">
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <MapPin className="size-4 text-primary" /> Où livrer ?
        </h2>
        <div className="grid gap-3 sm:grid-cols-[11rem_1fr]">
          <div>
            <label htmlFor="panier-ville" className="mb-1 block text-xs font-medium text-muted-foreground">
              Ville
            </label>
            <select id="panier-ville" value={ville} onChange={(e) => setVille(e.target.value)} className={champ}>
              {VILLES.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="panier-adresse" className="mb-1 block text-xs font-medium text-muted-foreground">
              Adresse précise
            </label>
            <input
              id="panier-adresse"
              type="text"
              value={adresse}
              onChange={(e) => setAdresse(e.target.value)}
              placeholder="Quartier, rue, repère"
              autoComplete="street-address"
              className={champ}
            />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">Le livreur utilisera cette adresse. Les frais de livraison dépendent de la ville.</p>
      </div>

      {/* Une carte par boutique */}
      <div className="grid gap-4">
        {groupes.map((g) => (
          <article key={g.cle} className="overflow-hidden rounded-2xl border border-black/[0.06] bg-white">
            <header className="flex items-center justify-between gap-3 border-b border-black/[0.06] px-4 py-3">
              {g.boutiqueId != null ? (
                <button
                  type="button"
                  onClick={() => onOpenBoutique(g.boutiqueId as number)}
                  className="flex min-w-0 items-center gap-2 text-left text-sm font-bold hover:text-primary"
                >
                  <Store className="size-4 shrink-0 text-primary" />
                  <span className="truncate">{g.boutique}</span>
                </button>
              ) : (
                <span className="flex min-w-0 items-center gap-2 text-sm font-bold">
                  <Store className="size-4 shrink-0 text-primary" />
                  <span className="truncate">{g.boutique}</span>
                </span>
              )}
              <span className="shrink-0 text-xs text-muted-foreground">
                {g.items.length} produit{g.items.length > 1 ? 's' : ''}
              </span>
            </header>

            <ul className="divide-y divide-black/[0.06]">
              {g.items.map((item) => {
                const prix = item.product.prix_solde ?? item.product.prix
                return (
                  <li key={item.product.id} className="flex gap-3 px-4 py-3">
                    <div className="relative size-16 shrink-0 overflow-hidden rounded-xl bg-muted">
                      <Image
                        src={item.product.image_url || item.product.image || '/placeholder.svg'}
                        alt={item.product.nom}
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <p className="line-clamp-2 text-sm font-semibold leading-snug">{item.product.nom}</p>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.product.id)}
                          aria-label={`Retirer ${item.product.nom}`}
                          className="shrink-0 rounded-lg p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      </div>
                      <div className="mt-auto flex items-center justify-between pt-2">
                        <div className="flex items-center rounded-lg border border-black/10">
                          <button
                            type="button"
                            onClick={() => updateQty(item.product.id, item.quantite - 1)}
                            aria-label="Diminuer la quantité"
                            className="flex size-8 items-center justify-center text-muted-foreground hover:text-foreground"
                          >
                            <Minus className="size-3.5" />
                          </button>
                          <span className="w-7 text-center text-sm font-semibold tabular-nums">{item.quantite}</span>
                          <button
                            type="button"
                            onClick={() => updateQty(item.product.id, item.quantite + 1)}
                            aria-label="Augmenter la quantité"
                            className="flex size-8 items-center justify-center text-muted-foreground hover:text-foreground"
                          >
                            <Plus className="size-3.5" />
                          </button>
                        </div>
                        <p className="text-sm font-bold tabular-nums">{formatXOF(prix * item.quantite)}</p>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>

            <footer className="grid gap-3 border-t border-black/[0.06] bg-gray-50/70 px-4 py-4">
              <div>
                <label htmlFor={`etiquette-${g.cle}`} className="mb-1 block text-xs font-medium text-muted-foreground">
                  Nom de la commande (facultatif)
                </label>
                <input
                  id={`etiquette-${g.cle}`}
                  type="text"
                  maxLength={60}
                  value={etiquettes[g.cle] ?? ''}
                  onChange={(e) => setEtiquettes((prev) => ({ ...prev, [g.cle]: e.target.value }))}
                  placeholder="Ex : cadeau pour maman"
                  className={champ}
                />
              </div>
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-muted-foreground">Produits</span>
                <span className="text-lg font-bold tabular-nums">{formatXOF(g.sousTotal)}</span>
              </div>
              <button
                type="button"
                onClick={() => commander(g)}
                disabled={enCours !== null}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary text-base font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-60"
              >
                {enCours === g.cle ? (
                  <>
                    <Spinner /> Envoi…
                  </>
                ) : (
                  onLoginRequired ? 'Valider la commande' : `Commander chez ${g.boutique}`
                )}
              </button>
            </footer>
          </article>
        ))}
      </div>

      <p className="mt-4 flex items-start gap-2 rounded-2xl bg-success/10 p-3 text-xs text-success">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        <span>
          Chaque boutique a sa commande et son livreur. Le paiement est simulé pour le moment : aucun argent réel n'est débité.
          Un code à 4 chiffres validera la livraison.
        </span>
      </p>
    </section>
  )
}
