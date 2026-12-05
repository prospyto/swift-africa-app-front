'use client'

import { suivreClic } from '@/lib/suivi'
import { useEffect, useMemo, useRef, useState } from 'react'
import { MapPin, PackageSearch, Search, SlidersHorizontal, X } from 'lucide-react'
import { Skeleton } from '@/components/glass'
import { ProductCard } from '@/components/product-card'
import { ProductModal } from '@/components/product-modal'
import { apiFetch } from '@/lib/api'
import { normaliserProduit, useApp, type ProduitBrut } from '@/lib/store'
import type { Product } from '@/lib/types'

/**
 * accueil   : parcourir les produits par catégorie
 * recherche : trouver un produit précis (recherche + filtres + tri)
 * boutique  : produits d'une seule boutique (page boutique)
 */
type Variant = 'accueil' | 'recherche' | 'boutique'

const PAR_PAGE = 20

const TRIS = [
  { id: 'pertinence', label: 'Pertinence' },
  { id: 'recents', label: 'Nouveautés' },
  { id: 'prix-asc', label: 'Prix croissant' },
  { id: 'prix-desc', label: 'Prix décroissant' },
] as const
type Tri = (typeof TRIS)[number]['id']

const prixDe = (p: Product) => p.prix_solde ?? p.prix
const normaliser = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

const champ =
  'w-full rounded-xl border border-black/10 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/25'

export function Catalog({
  boutiqueId,
  alleeId,
  variant,
  onOpenBoutique,
  onOpenSearch,
}: {
  /** si défini : n'affiche que les produits de cette boutique */
  boutiqueId?: number
  /** avec boutiqueId : n'affiche que cette allée */
  alleeId?: number | null
  variant?: Variant
  onOpenBoutique?: (id: number) => void
  /** accueil : ouvre l'écran de recherche (sinon la recherche est affichée directement) */
  onOpenSearch?: () => void
}) {
  const mode: Variant = variant ?? (boutiqueId != null ? 'boutique' : 'accueil')
  const { products, productsLoading, addToCart, waking } = useApp()

  const [query, setQuery] = useState('')
  const [cat, setCat] = useState('Tous')
  const [ville, setVille] = useState('')
  const [prixMin, setPrixMin] = useState('')
  const [prixMax, setPrixMax] = useState('')
  const [tri, setTri] = useState<Tri>('pertinence')
  const [filtresOuverts, setFiltresOuverts] = useState(false)
  const [visibles, setVisibles] = useState(PAR_PAGE)
  const [added, setAdded] = useState<number | null>(null)
  const [selected, setSelected] = useState<Product | null>(null)
  const champRecherche = useRef<HTMLInputElement>(null)

  // L'écran de recherche s'ouvre prêt à taper.
  useEffect(() => {
    if (mode === 'recherche') champRecherche.current?.focus()
  }, [mode])

  const portee = useMemo(
    () =>
      products.filter(
        (p) => (boutiqueId == null || p.vendeur_id === boutiqueId) && (alleeId == null || p.allee === alleeId),
      ),
    [products, boutiqueId, alleeId],
  )

  const categories = useMemo(() => ['Tous', ...Array.from(new Set(portee.map((p) => p.categorie))).sort()], [portee])
  const villes = useMemo(() => Array.from(new Set(portee.map((p) => p.ville).filter(Boolean))).sort(), [portee])

  const resultats = useMemo(() => {
    const q = normaliser(query.trim())
    const min = prixMin ? Number(prixMin) : null
    const max = prixMax ? Number(prixMax) : null

    const liste = portee.filter((p) => {
      if (cat !== 'Tous' && p.categorie !== cat) return false
      if (ville && p.ville !== ville) return false
      const prix = prixDe(p)
      if (min != null && prix < min) return false
      if (max != null && prix > max) return false
      if (!q) return true
      return (
        normaliser(p.nom).includes(q) ||
        normaliser(p.vendeur).includes(q) ||
        normaliser(p.categorie).includes(q) ||
        normaliser(p.description || '').includes(q)
      )
    })

    if (tri === 'prix-asc') return [...liste].sort((a, b) => prixDe(a) - prixDe(b))
    if (tri === 'prix-desc') return [...liste].sort((a, b) => prixDe(b) - prixDe(a))
    if (tri === 'recents') return [...liste].sort((a, b) => b.id - a.id)
    if (q) {
      // pertinence : un nom qui contient le mot passe avant une simple mention ailleurs
      const score = (p: Product) => (normaliser(p.nom).includes(q) ? 2 : normaliser(p.categorie).includes(q) ? 1 : 0)
      return [...liste].sort((a, b) => score(b) - score(a))
    }
    return liste
  }, [portee, cat, ville, prixMin, prixMax, tri, query])

  // Écran de recherche encore vierge : on propose des pistes plutôt que de lister tout le catalogue.
  const rechercheVide = mode === 'recherche' && !query.trim() && cat === 'Tous' && !ville && !prixMin && !prixMax

  // ----- Recherche côté serveur (écran de recherche) -----
  // Le serveur filtre, trie et envoie les produits par pages : le navigateur ne charge pas tout le catalogue.
  // Si le serveur ne répond pas au nouveau format (ancienne version, panne), on garde le filtrage local ci-dessus.
  const serveurActif = mode === 'recherche' && !rechercheVide
  const [serveur, setServeur] = useState<{ items: Product[]; count: number; page: number; totalPages: number } | null>(null)
  const [serveurCharge, setServeurCharge] = useState(false)
  const requete = useRef(0)

  function parametres(page: number) {
    const sp = new URLSearchParams()
    if (query.trim()) sp.set('q', query.trim())
    if (cat !== 'Tous') sp.set('categorie', cat)
    if (ville) sp.set('ville', ville)
    if (prixMin) sp.set('prix_min', prixMin)
    if (prixMax) sp.set('prix_max', prixMax)
    sp.set('tri', tri)
    sp.set('page', String(page))
    sp.set('page_size', String(PAR_PAGE))
    return sp.toString()
  }

  async function chargerPage(page: number, ajouter: boolean) {
    const id = ++requete.current
    setServeurCharge(true)
    try {
      const data = await apiFetch<unknown>(`produits/?${parametres(page)}`, { auth: false })
      if (id !== requete.current) return
      const d = data as { results?: ProduitBrut[]; count?: number; page?: number; total_pages?: number }
      if (!d || Array.isArray(data) || !Array.isArray(d.results)) {
        setServeur(null) // ancien format : filtrage local
        return
      }
      const items = d.results.map(normaliserProduit)
      setServeur((cur) => ({
        items: ajouter && cur ? [...cur.items, ...items] : items,
        count: d.count ?? items.length,
        page: d.page ?? page,
        totalPages: d.total_pages ?? 1,
      }))
    } catch {
      if (id === requete.current) setServeur(null)
    } finally {
      if (id === requete.current) setServeurCharge(false)
    }
  }

  useEffect(() => {
    if (!serveurActif) {
      requete.current++
      setServeur(null)
      setServeurCharge(false)
      return
    }
    const t = setTimeout(() => chargerPage(1, false), 300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serveurActif, query, cat, ville, prixMin, prixMax, tri])

  // Toute modification de la sélection repart de la première page.
  useEffect(() => {
    setVisibles(PAR_PAGE)
  }, [cat, ville, prixMin, prixMax, tri, query, boutiqueId, alleeId])

  const nbFiltres = (ville ? 1 : 0) + (prixMin || prixMax ? 1 : 0) + (tri !== 'pertinence' ? 1 : 0)
  const filtresActifs = nbFiltres > 0 || cat !== 'Tous' || query.trim() !== ''

  function reinitialiser() {
    setQuery('')
    setCat('Tous')
    setVille('')
    setPrixMin('')
    setPrixMax('')
    setTri('pertinence')
  }

  function ajouter(p: Product) {
    suivreClic('ajout_panier')
    addToCart(p)
    setAdded(p.id)
    setTimeout(() => setAdded((cur) => (cur === p.id ? null : cur)), 1200)
  }

  const affiches = serveur ? serveur.items : resultats.slice(0, visibles)
  const total = serveur ? serveur.count : resultats.length
  const reste = serveur ? total - serveur.items.length : resultats.length - visibles

  const ouvrirBoutique = boutiqueId == null ? onOpenBoutique : undefined
  const afficherChamp = mode !== 'accueil' || !onOpenSearch

  return (
    <section className="mx-auto max-w-7xl px-3 pb-6 pt-4 md:px-6">
      {/* Recherche */}
      {mode === 'accueil' && onOpenSearch ? (
        <button
          type="button"
          onClick={onOpenSearch}
          className="flex w-full items-center gap-2.5 rounded-2xl border border-black/10 bg-white px-4 py-3 text-left text-sm text-muted-foreground shadow-[0_1px_2px_rgba(17,24,39,0.04)] transition hover:border-black/20"
        >
          <Search className="size-4 shrink-0" />
          Rechercher un produit ou une boutique
        </button>
      ) : (
        afficherChamp && (
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                ref={champRecherche}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={mode === 'boutique' ? 'Rechercher dans cette boutique' : 'Rechercher un produit ou une boutique'}
                aria-label="Rechercher"
                className={`${champ} pl-10`}
              />
            </div>
            {mode === 'recherche' && (
              <button
                type="button"
                onClick={() => setFiltresOuverts((v) => !v)}
                aria-expanded={filtresOuverts}
                aria-label="Filtres"
                className={`relative flex size-[42px] shrink-0 items-center justify-center rounded-xl border transition ${
                  filtresOuverts || nbFiltres > 0
                    ? 'border-primary bg-accent text-primary'
                    : 'border-black/10 bg-white text-foreground'
                }`}
              >
                <SlidersHorizontal className="size-[18px]" />
                {nbFiltres > 0 && (
                  <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                    {nbFiltres}
                  </span>
                )}
              </button>
            )}
          </div>
        )
      )}

      {/* Filtres (écran de recherche) */}
      {mode === 'recherche' && filtresOuverts && (
        <div className="mt-3 grid gap-3 rounded-2xl border border-black/[0.06] bg-white p-4 sm:grid-cols-2">
          <div>
            <label htmlFor="f-ville" className="mb-1 block text-xs font-medium text-muted-foreground">
              Ville
            </label>
            <select id="f-ville" value={ville} onChange={(e) => setVille(e.target.value)} className={champ}>
              <option value="">Toutes les villes</option>
              {villes.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="f-tri" className="mb-1 block text-xs font-medium text-muted-foreground">
              Trier par
            </label>
            <select id="f-tri" value={tri} onChange={(e) => setTri(e.target.value as Tri)} className={champ}>
              {TRIS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <p className="mb-1 text-xs font-medium text-muted-foreground">Prix (FCFA)</p>
            <div className="flex items-center gap-2">
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={prixMin}
                onChange={(e) => setPrixMin(e.target.value)}
                placeholder="Minimum"
                aria-label="Prix minimum"
                className={champ}
              />
              <span className="text-muted-foreground">à</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={prixMax}
                onChange={(e) => setPrixMax(e.target.value)}
                placeholder="Maximum"
                aria-label="Prix maximum"
                className={champ}
              />
            </div>
          </div>
        </div>
      )}

      {/* Catégories */}
      {categories.length > 2 && (
        <div
          role="group"
          aria-label="Catégories"
          className="-mx-3 mt-3 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] md:mx-0 md:px-0 [&::-webkit-scrollbar]:hidden"
        >
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCat(c)}
              aria-pressed={cat === c}
              className={`shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors ${
                cat === c
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-black/10 bg-white text-muted-foreground hover:text-foreground'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      )}

      {/* Résultats */}
      {!productsLoading && portee.length > 0 && !rechercheVide && (
        <div className="mb-3 mt-4 flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {total} produit{total > 1 ? 's' : ''}
          </p>
          {filtresActifs && (
            <button type="button" onClick={reinitialiser} className="flex items-center gap-1 text-sm font-medium text-primary">
              <X className="size-3.5" /> Réinitialiser
            </button>
          )}
        </div>
      )}

      {productsLoading && waking && (
        <p role="status" className="mt-4 rounded-xl bg-accent px-4 py-3 text-sm">
          Le serveur démarre, les produits arrivent dans un instant (jusqu'à une minute).
        </p>
      )}

      {productsLoading ? (
        <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4 xl:grid-cols-5">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i}>
              <Skeleton className="aspect-[4/5] w-full rounded-2xl" />
              <Skeleton className="mt-3 h-4 w-2/5" />
              <Skeleton className="mt-2 h-3 w-4/5" />
            </div>
          ))}
        </div>
      ) : rechercheVide ? (
        <div className="mt-6 grid gap-5">
          <div>
            <h2 className="text-lg font-bold">Que cherchez-vous ?</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Tapez un mot, ou choisissez une catégorie ci-dessus ou une ville ci-dessous.
            </p>
          </div>
          {villes.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-semibold">Par ville</p>
              <div className="flex flex-wrap gap-2">
                {villes.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setVille(v)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-4 py-2 text-sm font-medium transition-colors hover:border-primary hover:text-primary"
                  >
                    <MapPin className="size-3.5" />
                    {v}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : total === 0 && !serveurCharge ? (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-2xl border border-dashed border-black/15 bg-white/60 px-6 py-14 text-center">
          <PackageSearch className="size-9 text-muted-foreground/60" />
          <div>
            <p className="font-semibold">
              {portee.length === 0 ? 'Aucun produit pour le moment' : 'Aucun produit trouvé'}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {portee.length === 0
                ? 'Revenez bientôt : les vendeurs publient de nouveaux produits.'
                : 'Essayez un autre mot ou retirez un filtre.'}
            </p>
          </div>
          {filtresActifs && portee.length > 0 && (
            <button
              type="button"
              onClick={reinitialiser}
              className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
            >
              Réinitialiser la recherche
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4 xl:grid-cols-5">
            {affiches.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                added={added === p.id}
                onOpen={() => setSelected(p)}
                onAdd={() => ajouter(p)}
                onOpenBoutique={ouvrirBoutique}
              />
            ))}
          </div>
          {reste > 0 && (
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                disabled={serveurCharge}
                onClick={() => (serveur ? chargerPage(serveur.page + 1, true) : setVisibles((n) => n + PAR_PAGE))}
                className="rounded-xl border border-black/10 bg-white px-6 py-2.5 text-sm font-semibold transition hover:border-black/25 disabled:opacity-50"
              >
                Afficher plus ({reste})
              </button>
            </div>
          )}
        </>
      )}

      <ProductModal
        product={selected}
        onClose={() => setSelected(null)}
        onAddCart={ajouter}
        onOpenBoutique={
          ouvrirBoutique
            ? (id) => {
                setSelected(null)
                ouvrirBoutique(id)
              }
            : undefined
        }
      />
    </section>
  )
}
