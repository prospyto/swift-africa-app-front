'use client'

import Image from 'next/image'
import { Check, Plus } from 'lucide-react'
import { formatXOF } from '@/lib/store'
import type { Product } from '@/lib/types'

/**
 * Carte produit : l'image d'abord, puis le prix, le nom et une seule ligne secondaire.
 * Sans cadre, pour que la grille respire ; la ville et la note sont dans la fiche produit.
 */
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

  // Un seul badge, le plus important.
  const badge = epuise ? 'Épuisé' : enSolde ? 'Solde' : product.stock === 1 ? 'Pièce unique' : null
  const badgeStyle = epuise
    ? 'bg-foreground/85 text-background'
    : enSolde
      ? 'bg-success text-success-foreground'
      : 'bg-white/95 text-foreground shadow-sm'

  // Dans une boutique, le nom de la boutique est évident : on montre la ville à la place.
  const ligne = onOpenBoutique && product.vendeur_id != null ? product.vendeur : product.ville

  return (
    <article className="group flex flex-col">
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl bg-muted">
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Voir ${product.nom}`}
          className="absolute inset-0 block"
        >
          <Image
            src={product.image_url || product.image || '/placeholder.svg'}
            alt={product.nom}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
            className={`object-cover transition-transform duration-500 group-hover:scale-[1.03] ${epuise ? 'opacity-60' : ''}`}
          />
        </button>

        {badge && (
          <span className={`pointer-events-none absolute left-2 top-2 rounded-full px-2.5 py-1 text-[11px] font-semibold ${badgeStyle}`}>
            {badge}
          </span>
        )}

        {!epuise && (
          <button
            type="button"
            onClick={onAdd}
            aria-label={added ? 'Ajouté au panier' : `Ajouter ${product.nom} au panier`}
            className={`absolute bottom-2 right-2 flex size-9 items-center justify-center rounded-full shadow-md transition-colors ${
              added ? 'bg-success text-success-foreground' : 'bg-white text-foreground hover:bg-primary hover:text-primary-foreground'
            }`}
          >
            {added ? <Check className="size-4" /> : <Plus className="size-4" />}
          </button>
        )}
      </div>

      <div className="px-0.5 pt-2.5">
        <div className="flex items-baseline gap-1.5">
          <p className={`text-[15px] font-bold leading-tight tabular-nums ${enSolde ? 'text-success' : 'text-foreground'}`}>
            {formatXOF(prix)}
          </p>
          {enSolde && (
            <p className="text-xs leading-tight text-muted-foreground line-through tabular-nums">{formatXOF(product.prix)}</p>
          )}
        </div>
        <button type="button" onClick={onOpen} className="mt-0.5 block w-full text-left">
          <h3 className="line-clamp-2 text-[13px] leading-snug text-foreground/90">{product.nom}</h3>
        </button>
        {ligne &&
          (onOpenBoutique && product.vendeur_id != null ? (
            <button
              type="button"
              onClick={() => onOpenBoutique(product.vendeur_id as number)}
              className="mt-0.5 block max-w-full truncate text-left text-xs text-muted-foreground transition-colors hover:text-primary"
            >
              {ligne}
            </button>
          ) : (
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{ligne}</p>
          ))}
      </div>
    </article>
  )
}
