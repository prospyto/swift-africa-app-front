'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Image from 'next/image'
import { MapPin, Plus, Check, Search } from 'lucide-react'
import { GlassCard, Skeleton, Spinner } from '@/components/glass'
import { ProductModal } from '@/components/product-modal'
import { apiFetch } from '@/lib/api'
import { useApp, formatXOF, normaliserProduit, type ProduitBrut } from '@/lib/store'
import type { Product } from '@/lib/types'

const PAR_PAGE = 20
const VILLE_KEY = 'sa_ville'

interface Page {
  count: number
  next: string | null
  results: ProduitBrut[]
}
interface CategorieNb {
  nom: string
  nb: number
}

export function Catalog({
  boutiqueId,
  alleeId,
  onOpenBoutique,
}: {
  /** si défini : n'affiche que les produits de cette boutique */
  boutiqueId?: number
  /** avec boutiqueId : n'affiche que cette allée */
  alleeId?: number | null
  onOpenBoutique?: (id: number) => void
}) {
  const { addToCart, cart, catalogVersion } = useApp()
  const [query, setQuery] = useState('')
  const [recherche, setRecherche] = useState('') // `query` après un court délai
  const [cat, setCat] = useState('')
  const [ville, setVille] = useState('')
  const [villes, setVilles] = useState<string[]>([])
  const [categories, setCategories] = useState<CategorieNb[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [productsLoading, setProductsLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [erreur, setErreur] = useState(false)
  const [essai, setEssai] = useState(0) // « Réessayer » relance la première page
  const [added, setAdded] = useState<number | null>(null)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  // numéro de la dernière demande : une réponse plus ancienne est ignorée
  const demande = useRef(0)
  const marketplace = boutiqueId == null

  // la ville choisie est retenue d'une visite à l'autre
  useEffect(() => {
    try {
      const v = localStorage.getItem(VILLE_KEY)
      if (v && marketplace) setVille(v)
    } catch {
      // stockage indisponible : on part sans ville
    }
  }, [marketplace])

  function choisirVille(v: string) {
    setVille(v)
    setCat('')
    try {
      if (v) localStorage.setItem(VILLE_KEY, v)
      else localStorage.removeItem(VILLE_KEY)
    } catch {
      // sans importance
    }
  }

  // recherche : on attend 300 ms après la dernière frappe avant d'interroger l'API
  useEffect(() => {
    const t = setTimeout(() => setRecherche(query.trim()), 300)
    return () => clearTimeout(t)
  }, [query])

  // liste des villes (accueil seulement)
  useEffect(() => {
    if (!marketplace) return
    apiFetch<{ nom: string }[]>('villes/', { auth: false })
      .then((v) => setVilles(v.map((x) => x.nom).sort((a, b) => a.localeCompare(b, 'fr'))))
      .catch(() => setVilles([]))
  }, [marketplace])

  // catégories (avec nombre de produits), selon la ville ou la boutique
  useEffect(() => {
    const qs = new URLSearchParams()
    if (boutiqueId != null) qs.set('vendeur', String(boutiqueId))
    else if (ville) qs.set('ville', ville)
    apiFetch<CategorieNb[]>(`produits/categories/?${qs}`, { auth: false })
      .then((c) => {
        setCategories(c)
        setCat((cur) => (cur && !c.some((x) => x.nom === cur) ? '' : cur))
      })
      .catch(() => setCategories([]))
  }, [boutiqueId, ville, catalogVersion])

  const chargerPage = useCallback(
    async (n: number): Promise<Page> => {
      const qs = new URLSearchParams({ page: String(n), page_size: String(PAR_PAGE) })
      if (boutiqueId != null) qs.set('vendeur', String(boutiqueId))
      if (alleeId != null) qs.set('allee', String(alleeId))
      if (marketplace && ville) qs.set('ville', ville)
      if (cat) qs.set('categorie', cat)
      if (recherche) qs.set('q', recherche)
      return apiFetch<Page>(`produits/?${qs}`, { auth: false })
    },
    [boutiqueId, alleeId, marketplace, ville, cat, recherche],
  )

  // première page : à chaque changement de filtre
  useEffect(() => {
    const id = ++demande.current
    setProductsLoading(true)
    setErreur(false)
    chargerPage(1)
      .then((d) => {
        if (id !== demande.current) return
        setProducts(d.results.map(normaliserProduit))
        setTotal(d.count)
        setPage(1)
      })
      .catch(() => {
        if (id !== demande.current) return
        setProducts([])
        setTotal(0)
        setErreur(true)
      })
      .finally(() => {
        if (id === demande.current) setProductsLoading(false)
      })
  }, [chargerPage, catalogVersion, essai])

  // « Voir plus » : ajoute la page suivante à la suite
  async function voirPlus() {
    const id = demande.current
    setLoadingMore(true)
    try {
      const d = await chargerPage(page + 1)
      if (id !== demande.current) return
      const nouveaux = d.results.map(normaliserProduit)
      setProducts((cur) => [...cur, ...nouveaux.filter((n) => !cur.some((c) => c.id === n.id))])
      setTotal(d.count)
      setPage(page + 1)
    } catch {
      // on garde ce qui est affiché ; le bouton reste là pour réessayer
    } finally {
      setLoadingMore(false)
    }
  }

  const filtered = products
  const reste = Math.max(total - products.length, 0)

  function handleAdd(p: Product) {
    addToCart(p)
    setAdded(p.id)
    setTimeout(() => setAdded((cur) => (cur === p.id ? null : cur)), 1200)
  }

  return (
    <section className="mx-auto max-w-7xl px-3 py-6 md:px-6 md:py-8">
      <div className="mb-6 flex flex-col gap-4">
        {boutiqueId == null && (
        <div>
          <h1 className="text-balance text-3xl font-bold tracking-tight md:text-4xl">
            Trouvez tout ce dont vous avez besoin
          </h1>
          <p className="mt-1 text-muted-foreground">
            Des produits de vendeurs de confiance, livrés chez vous.
          </p>
        </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="glass flex flex-1 items-center gap-2 rounded-2xl px-4 py-2.5">
            <Search className="size-4 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un produit, un vendeur…"
              className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground/70"
            />
          </div>
          {marketplace && villes.length > 0 && (
            <label className="glass flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm">
              <MapPin className="size-4 text-muted-foreground" />
              <span className="sr-only">Ville</span>
              <select
                value={ville}
                onChange={(e) => choisirVille(e.target.value)}
                className="bg-transparent outline-none"
              >
                <option value="">Toutes les villes</option>
                {villes.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        {categories.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {[{ nom: '', nb: 0 }, ...categories].map((c) => (
              <button
                key={c.nom || 'tous'}
                onClick={() => setCat(c.nom)}
                className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                  cat === c.nom
                    ? 'bg-primary text-primary-foreground'
                    : 'glass text-muted-foreground hover:text-foreground'
                }`}
              >
                {c.nom || 'Tous'}
                {c.nom && <span className="ml-1.5 text-xs opacity-70">{c.nb}</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      {productsLoading ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <GlassCard key={i} className="overflow-hidden p-4">
              <Skeleton className="aspect-[4/3] w-full" />
              <Skeleton className="mt-4 h-5 w-3/4" />
              <Skeleton className="mt-2 h-4 w-1/2" />
              <Skeleton className="mt-4 h-10 w-full" />
            </GlassCard>
          ))}
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => {
            const inCart = cart.some((i) => i.product.id === p.id)
            const onSale = p.prix_solde != null && p.prix_solde < p.prix
            const epuise = p.stock === 0
            return (
              <GlassCard
                key={p.id}
                onClick={() => setSelectedProduct(p)}
                className="group flex flex-col overflow-hidden p-4 transition hover:-translate-y-1 cursor-pointer"
              >
                <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-secondary">
                  <Image
                    src={p.image_url || p.image || '/placeholder.svg'}
                    alt={p.nom}
                    fill
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className="object-cover transition duration-500 group-hover:scale-105"
                  />
                  {epuise && (
                    <span className="absolute right-3 top-3 rounded-full bg-foreground/80 px-3 py-1 text-xs font-bold text-background">
                      Épuisé
                    </span>
                  )}
                  {p.stock === 1 && (
                    <span className="absolute right-3 top-3 rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground">
                      Pièce unique
                    </span>
                  )}
                  {onSale && (
                    <span className="absolute left-3 top-3 rounded-full bg-success px-3 py-1 text-xs font-bold text-success-foreground">
                      Solde
                    </span>
                  )}
                </div>

                <div className="mt-4 flex flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold leading-snug">{p.nom}</h3>
                    <span className="rounded-full bg-accent px-2.5 py-1 text-[11px] font-medium text-accent-foreground">
                      {p.categorie}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">
                    {p.description}
                  </p>
                  <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                    <MapPin className="size-3.5" />
                    {onOpenBoutique && p.vendeur_id != null && boutiqueId == null ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          onOpenBoutique(p.vendeur_id as number)
                        }}
                        className="underline-offset-2 hover:text-foreground hover:underline"
                      >
                        {p.vendeur}
                      </button>
                    ) : (
                      p.vendeur
                    )}{' '}
                    · {p.ville}
                  </div>

                  <div className="mt-4 flex items-end justify-between gap-3">
                    <div>
                      {onSale ? (
                        <>
                          <p className="text-lg font-bold text-success">
                            {formatXOF(p.prix_solde as number)}
                          </p>
                          <p className="text-xs text-muted-foreground line-through">
                            {formatXOF(p.prix)}
                          </p>
                        </>
                      ) : (
                        <p className="text-lg font-bold">{formatXOF(p.prix)}</p>
                      )}
                    </div>
                    <button
                      disabled={epuise}
                      onClick={(e) => {
                        // sans ça, le clic remonte à la carte et ouvre aussi la fiche produit
                        e.stopPropagation()
                        handleAdd(p)
                      }}
                      className={`glass-cta flex items-center gap-1.5 rounded-2xl px-4 py-2.5 text-sm font-semibold transition ${
                        epuise
                          ? 'cursor-not-allowed bg-secondary text-muted-foreground'
                          : added === p.id
                          ? 'bg-success text-success-foreground'
                          : 'bg-primary text-primary-foreground hover:bg-primary/90'
                      }`}
                    >
                      {epuise ? (
                        'Épuisé'
                      ) : added === p.id ? (
                        <>
                          <Check className="size-4" /> Ajouté
                        </>
                      ) : (
                        <>
                          <Plus className="size-4" />
                          {inCart ? 'Encore' : 'Panier'}
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </GlassCard>
            )
          })}

          {filtered.length === 0 && (
            <GlassCard className="col-span-full p-12 text-center text-muted-foreground">
              {erreur ? (
                <>
                  Impossible de charger les produits.{' '}
                  <button onClick={() => setEssai((n) => n + 1)} className="underline">
                    Réessayer
                  </button>
                </>
              ) : (
                'Aucun produit ne correspond à votre recherche.'
              )}
            </GlassCard>
          )}
        </div>
      )}

      {!productsLoading && filtered.length > 0 && (
        <div className="mt-8 flex flex-col items-center gap-2">
          <p className="text-sm text-muted-foreground">
            {filtered.length} sur {total} produit{total > 1 ? 's' : ''}
          </p>
          {reste > 0 && (
            <button
              onClick={voirPlus}
              disabled={loadingMore}
              className="glass flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-semibold transition hover:-translate-y-0.5 disabled:opacity-60"
            >
              {loadingMore && <Spinner />}
              Voir plus ({Math.min(reste, PAR_PAGE)} de plus)
            </button>
          )}
        </div>
      )}
      {/* Modal produit */}
      <ProductModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddCart={(p) => { addToCart(p); setAdded(p.id); setTimeout(() => setAdded(cur => cur === p.id ? null : cur), 1200) }}
        inCart={selectedProduct ? cart.some(i => i.product.id === selectedProduct.id) : false}
      />
    </section>
  )
}

