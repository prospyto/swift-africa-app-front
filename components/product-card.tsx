'use client'

import Image from 'next/image'
import { Check, MapPin, Plus, Star, Store } from 'lucide-react'
import { formatXOF } from '@/lib/store'
import type { Product } from '@/lib/types'

/** Carte produit de la marketplace : image, nom, prix, boutique et ville. */
export function ProductCard({
  product,
  added,
  onOpen,
  onAdd,
  onOpenBoutique,
}: {
  product: Product
  /** vrai pendant un court instant après l'ajout au panier */
  added: boolean
  onOpen: () => void
  onAdd: () => void
  /** absent quand on est déjà dans la boutique */
  onOpenBoutique?: (id: number) => void
}) {
  const enSolde = product.prix_solde != null && product.prix_solde < product.prix
  const epuise = product.stock === 0
  const prix = enSolde ? (product.prix_solde as number) : product.prix

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-black/[0.06] bg-white shadow-[0_1px_2px_rgba(17,24,39,0.04)] transition-shadow hover:shadow-[0_8px_24px_-12px_rgba(17,24,39,0.25)]">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Voir ${product.nom}`}
        className="relative block aspect-square w-full overflow-hidden bg-muted text-left"
      >
        <Image
          src={product.image_url || product.image || '/placeholder.svg'}
          alt={product.nom}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
          className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        {epuise && (
          <span className="absolute left-2 top-2 rounded-full bg-foreground/85 px-2.5 py-1 text-[11px] font-semibold text-background">
            Épuisé
          </span>
        )}
        {!epuise && enSolde && (
          <span className="absolute left-2 top-2 rounded-full bg-success px-2.5 py-1 text-[11px] font-semibold text-success-foreground">
            Solde
          </span>
        )}
        {!epuise && product.stock === 1 && (
          <span className="absolute right-2 top-2 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-foreground shadow-sm">
            Pièce unique
          </span>
        )}
      </button>

      <div className="flex flex-1 flex-col gap-1 p-3">
        <button type="button" onClick={onOpen} className="text-left">
          <h3 className="line-clamp-2 text-[13px] font-semibold leading-snug text-foreground">{product.nom}</h3>
        </button>

        <div className="mt-0.5 flex min-w-0 flex-col gap-0.5 text-xs text-muted-foreground">
          {onOpenBoutique && product.vendeur_id != null ? (
            <button
              type="button"
              onClick={() => onOpenBoutique(product.vendeur_id as number)}
              className="flex min-w-0 items-center gap-1 text-left transition-colors hover:text-primary"
            >
              <Store className="size-3 shrink-0" />
              <span className="truncate">{product.vendeur}</span>
            </button>
          ) : (
            <span className="flex min-w-0 items-center gap-1">
              <Store className="size-3 shrink-0" />
              <span className="truncate">{product.vendeur}</span>
            </span>
          )}
          <span className="flex min-w-0 items-center gap-1">
            <MapPin className="size-3 shrink-0" />
            <span className="truncate">{product.ville}</span>
          </span>
          {!!product.nb_avis && product.note_moyenne != null && (
            <span className="flex items-center gap-1 text-foreground/80">
              <Star className="size-3 shrink-0" fill="#f59e0b" stroke="#f59e0b" />
              <span className="font-semibold tabular-nums">{product.note_moyenne.toFixed(1)}</span>
              <span className="text-muted-foreground">({product.nb_avis})</span>
            </span>
          )}
        </div>

        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <div className="min-w-0">
            <p className={`text-[15px] font-bold leading-tight tabular-nums ${enSolde ? 'text-success' : 'text-foreground'}`}>
              {formatXOF(prix)}
            </p>
            {enSolde && (
              <p className="text-[11px] leading-tight text-muted-foreground line-through tabular-nums">
                {formatXOF(product.prix)}
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={epuise}
            onClick={onAdd}
            aria-label={epuise ? 'Produit épuisé' : added ? 'Ajouté au panier' : `Ajouter ${product.nom} au panier`}
            className={`flex size-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
              epuise
                ? 'cursor-not-allowed bg-muted text-muted-foreground'
                : added
                  ? 'bg-success text-success-foreground'
                  : 'bg-primary text-primary-foreground hover:bg-primary/90'
            }`}
          >
            {added ? <Check className="size-4" /> : <Plus className="size-4" />}
          </button>
        </div>
      </div>
    </article>
  )
}
