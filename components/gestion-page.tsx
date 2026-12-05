'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { ChevronDown, ChevronLeft, ChevronRight, Loader2, Search } from 'lucide-react'
import { ApiError, apiFetch, getToken } from '@/lib/api'
import { formatXOF } from '@/lib/store'
import { GestionTrafic } from '@/components/gestion-trafic'

type Filtre = '' | 'acheteur' | 'vendeur' | 'livreur'

interface Apercu {
  inscrits: number
  acheteurs: number
  vendeurs: number
  livreurs: number
  inscrits_7j: number
  inscrits_30j: number
  produits_en_ligne: number
  brouillons: number
  vendeurs_avec_produits: number
  commandes: number
}

interface Inscrit {
  id: string
  nom: string
  email: string
  telephone: string | null
  roles: string[]
  inscrit_le: string
  derniere_connexion: string | null
  nb_commandes: number
  vendeur_id?: number
  boutique?: string
  produits_en_ligne?: number
  brouillons?: number
}

interface ListeInscrits {
  total: number
  page: number
  taille_page: number
  resultats: Inscrit[]
}

interface ProduitVendeur {
  id: number
  nom: string
  prix: number
  prix_solde: number | null
  stock: number | null
  categorie: string
  ville: string | null
  brouillon: boolean
  image_url: string | null
}

const LIBELLE_ROLE: Record<string, string> = { acheteur: 'Acheteur', vendeur: 'Vendeur', livreur: 'Livreur' }

const dateCourte = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })

function ilYa(iso: string | null) {
  if (!iso) return 'jamais connecté'
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000)
  if (minutes < 2) return 'vu à l’instant'
  if (minutes < 60) return `vu il y a ${minutes} min`
  const heures = Math.round(minutes / 60)
  if (heures < 24) return `vu il y a ${heures} h`
  return `vu il y a ${Math.round(heures / 24)} j`
}

export function GestionPage() {
  const [etat, setEtat] = useState<'chargement' | 'deconnecte' | 'interdit' | 'ok'>('chargement')
  const [apercu, setApercu] = useState<Apercu | null>(null)
  const [compte, setCompte] = useState('')

  useEffect(() => {
    if (!getToken()) {
      setEtat('deconnecte')
      return
    }
    apiFetch<Apercu>('gestion/apercu/')
      .then((a) => {
        setApercu(a)
        setEtat('ok')
      })
      .catch(async (e) => {
        if (e instanceof ApiError && e.status === 401) {
          setEtat('deconnecte')
          return
        }
        // 403 : connecté, mais ce compte n'est pas administrateur. On montre lequel.
        try {
          const me = await apiFetch<{ email: string }>('auth/me/')
          setCompte(me.email)
        } catch {
          // le message reste utile sans l'adresse
        }
        setEtat('interdit')
      })
  }, [])

  return (
    <div className="min-h-dvh bg-gray-50 text-gray-900">
      <header className="sticky top-0 z-10 border-b border-gray-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <h1 className="text-base font-bold">
            <span className="text-primary">Swift Africa</span> · Administration
          </h1>
          <Link href="/" className="text-sm font-medium text-gray-500 hover:text-gray-900">
            Retour à l’application
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6">
        {etat === 'chargement' && (
          <p className="flex items-center gap-2 py-16 text-sm text-gray-500">
            <Loader2 className="size-4 animate-spin" /> Chargement…
          </p>
        )}
        {(etat === 'deconnecte' || etat === 'interdit') && (
          <div className="py-16 text-center">
            <p className="text-lg font-bold">Accès réservé aux administrateurs</p>
            <p className="mt-2 text-sm text-gray-500">
              {etat === 'deconnecte'
                ? 'Vous n’êtes pas connecté. Connectez-vous avec le compte administrateur dans l’application, puis revenez ici.'
                : `Vous êtes connecté${compte ? ` avec ${compte}` : ''}, mais ce compte n’est pas administrateur.`}
            </p>
            <Link href="/" className="mt-5 inline-block rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white">
              Ouvrir l’application
            </Link>
          </div>
        )}
        {etat === 'ok' && apercu && <Contenu apercu={apercu} />}
      </main>
    </div>
  )
}

function Contenu({ apercu }: { apercu: Apercu }) {
  const [filtre, setFiltre] = useState<Filtre>('')
  const [recherche, setRecherche] = useState('')
  const [q, setQ] = useState('')
  const [page, setPage] = useState(1)
  const [liste, setListe] = useState<ListeInscrits | null>(null)
  const [erreur, setErreur] = useState(false)
  const [ouvert, setOuvert] = useState<number | null>(null)

  useEffect(() => {
    const t = setTimeout(() => {
      setQ(recherche.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [recherche])

  const charger = useCallback(() => {
    setErreur(false)
    const p = new URLSearchParams({ page: String(page) })
    if (filtre) p.set('role', filtre)
    if (q) p.set('q', q)
    apiFetch<ListeInscrits>(`gestion/inscrits/?${p}`)
      .then(setListe)
      .catch(() => setErreur(true))
  }, [filtre, q, page])

  useEffect(charger, [charger])

  const onglets: { valeur: Filtre; libelle: string; n: number }[] = [
    { valeur: '', libelle: 'Tous', n: apercu.inscrits },
    { valeur: 'acheteur', libelle: 'Acheteurs', n: apercu.acheteurs },
    { valeur: 'vendeur', libelle: 'Vendeurs', n: apercu.vendeurs },
    { valeur: 'livreur', libelle: 'Livreurs', n: apercu.livreurs },
  ]
  const pages = liste ? Math.max(1, Math.ceil(liste.total / liste.taille_page)) : 1

  return (
    <>
      <section aria-labelledby="resume">
        <h2 id="resume" className="text-3xl font-extrabold tracking-tight">
          {apercu.inscrits} inscrit{apercu.inscrits > 1 ? 's' : ''}
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-gray-600">
          {apercu.inscrits_7j} cette semaine, {apercu.inscrits_30j} ce mois-ci. {apercu.produits_en_ligne} produit
          {apercu.produits_en_ligne > 1 ? 's' : ''} en ligne chez {apercu.vendeurs_avec_produits} vendeur
          {apercu.vendeurs_avec_produits > 1 ? 's' : ''}
          {apercu.brouillons > 0 && `, ${apercu.brouillons} brouillon${apercu.brouillons > 1 ? 's' : ''} non publié${apercu.brouillons > 1 ? 's' : ''}`}.{' '}
          {apercu.commandes} commande{apercu.commandes > 1 ? 's' : ''} au total.
        </p>
      </section>

      <div className="mt-8">
        <GestionTrafic />
      </div>

      <h2 className="mt-10 text-lg font-bold">Inscrits</h2>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="tablist" aria-label="Filtrer par rôle" className="flex overflow-x-auto rounded-xl bg-gray-200/70 p-1">
          {onglets.map((o) => (
            <button
              key={o.valeur}
              role="tab"
              aria-selected={filtre === o.valeur}
              onClick={() => {
                setFiltre(o.valeur)
                setPage(1)
                setOuvert(null)
              }}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                filtre === o.valeur ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {o.libelle} <span className="ml-1 tabular-nums text-gray-400">{o.n}</span>
            </button>
          ))}
        </div>
        <label className="relative block sm:w-64">
          <span className="sr-only">Rechercher un inscrit</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
          <input
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Nom, e-mail, téléphone, boutique"
            className="w-full rounded-xl border border-gray-300 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/30"
          />
        </label>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-gray-200 bg-white">
        {erreur && (
          <p className="p-6 text-sm text-red-600">
            Impossible de charger la liste.{' '}
            <button onClick={charger} className="font-semibold underline">Réessayer</button>
          </p>
        )}
        {!erreur && !liste && (
          <p className="flex items-center gap-2 p-6 text-sm text-gray-500">
            <Loader2 className="size-4 animate-spin" /> Chargement…
          </p>
        )}
        {liste && liste.resultats.length === 0 && <p className="p-6 text-sm text-gray-500">Aucun inscrit ne correspond.</p>}
        {liste && liste.resultats.length > 0 && (
          <ul className="divide-y divide-gray-100">
            {liste.resultats.map((i) => (
              <li key={i.id}>
                <Ligne
                  inscrit={i}
                  ouvert={ouvert === i.vendeur_id && i.vendeur_id != null}
                  onBasculer={() => setOuvert(ouvert === i.vendeur_id ? null : (i.vendeur_id ?? null))}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      {liste && liste.total > liste.taille_page && (
        <nav aria-label="Pages" className="mt-4 flex items-center justify-between text-sm">
          <button
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
            className="flex items-center gap-1 rounded-lg px-3 py-1.5 font-medium text-gray-700 hover:bg-gray-200/60 disabled:opacity-40"
          >
            <ChevronLeft className="size-4" /> Précédent
          </button>
          <span className="text-gray-500">Page {page} sur {pages}</span>
          <button
            disabled={page >= pages}
            onClick={() => setPage(page + 1)}
            className="flex items-center gap-1 rounded-lg px-3 py-1.5 font-medium text-gray-700 hover:bg-gray-200/60 disabled:opacity-40"
          >
            Suivant <ChevronRight className="size-4" />
          </button>
        </nav>
      )}
    </>
  )
}

function Ligne({ inscrit: i, ouvert, onBasculer }: { inscrit: Inscrit; ouvert: boolean; onBasculer: () => void }) {
  const estVendeur = i.vendeur_id != null
  const contenu = (
    <>
      <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
        {i.nom.charAt(0).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2">
          <span className="truncate text-sm font-semibold">{i.nom}</span>
          <span className="text-xs text-gray-500">{i.roles.map((r) => LIBELLE_ROLE[r] ?? r).join(' · ')}</span>
        </span>
        <span className="block truncate text-xs text-gray-500">
          {[i.email, i.telephone].filter(Boolean).join(' · ')}
        </span>
        {estVendeur && (
          <span className="mt-0.5 block text-xs text-gray-700">
            {i.boutique || 'Boutique sans nom'} :{' '}
            <strong>{i.produits_en_ligne} produit{(i.produits_en_ligne ?? 0) > 1 ? 's' : ''} en ligne</strong>
            {(i.brouillons ?? 0) > 0 && <span className="text-gray-500">, {i.brouillons} brouillon{(i.brouillons ?? 0) > 1 ? 's' : ''}</span>}
          </span>
        )}
      </span>
      <span className="hidden shrink-0 text-right text-xs text-gray-500 sm:block">
        <span className="block">Inscrit le {dateCourte(i.inscrit_le)}</span>
        <span className="block">{ilYa(i.derniere_connexion)}</span>
      </span>
      {estVendeur && <ChevronDown className={`size-4 shrink-0 text-gray-400 transition ${ouvert ? 'rotate-180' : ''}`} />}
    </>
  )

  return (
    <>
      {estVendeur ? (
        <button
          onClick={onBasculer}
          aria-expanded={ouvert}
          className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-gray-50"
        >
          {contenu}
        </button>
      ) : (
        <div className="flex items-center gap-3 px-4 py-3">{contenu}</div>
      )}
      {ouvert && i.vendeur_id != null && <ProduitsVendeur vendeurId={i.vendeur_id} />}
    </>
  )
}

function ProduitsVendeur({ vendeurId }: { vendeurId: number }) {
  const [produits, setProduits] = useState<ProduitVendeur[] | null>(null)
  const [erreur, setErreur] = useState(false)

  useEffect(() => {
    setProduits(null)
    setErreur(false)
    apiFetch<{ produits: ProduitVendeur[] }>(`gestion/vendeurs/${vendeurId}/produits/`)
      .then((r) => setProduits(r.produits))
      .catch(() => setErreur(true))
  }, [vendeurId])

  return (
    <div className="border-t border-gray-100 bg-gray-50 px-4 py-3">
      {erreur && <p className="text-sm text-red-600">Impossible de charger les produits.</p>}
      {!erreur && !produits && <Loader2 className="size-4 animate-spin text-gray-400" />}
      {produits && produits.length === 0 && <p className="text-sm text-gray-500">Aucun produit pour le moment.</p>}
      {produits && produits.length > 0 && (
        <ul className="divide-y divide-gray-200">
          {produits.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-2">
              {p.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.image_url} alt="" loading="lazy" className="size-11 shrink-0 rounded-lg bg-gray-200 object-cover" />
              ) : (
                <span className="size-11 shrink-0 rounded-lg bg-gray-200" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{p.nom || 'Sans nom'}</span>
                <span className="block truncate text-xs text-gray-500">
                  {[p.categorie, p.ville, p.stock != null ? `${p.stock} en stock` : null].filter(Boolean).join(' · ')}
                </span>
              </span>
              <span className="shrink-0 text-right text-sm">
                <span className="block font-semibold tabular-nums">{formatXOF(p.prix_solde ?? p.prix)}</span>
                {p.brouillon && <span className="block text-xs font-medium text-amber-600">Brouillon</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
