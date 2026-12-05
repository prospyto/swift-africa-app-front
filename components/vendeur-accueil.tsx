'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle, ArrowDownRight, ArrowUpRight, ChevronRight, ClipboardList, MessageCircle, Plus, Truck,
} from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { useApp, formatXOF } from '@/lib/store'
import { useMessagesNonLus } from '@/lib/use-messages-non-lus'
import type { Product } from '@/lib/types'

interface Jour { date: string; ventes: number; commandes: number }
interface Activite {
  jours: number
  ventes: { total: number; precedent: number; variation: number | null }
  commandes: { total: number; precedent: number; variation: number | null }
  panier_moyen: number
  serie: Jour[]
  produits_vendus: { id: number; nom: string; image: string | null; quantite: number; ventes: number }[]
  a_traiter: { en_attente: number; finance: number; en_livraison: number }
  dernieres_commandes: { id: number; statut: string; montant: number; cree_le: string; etiquette: string; acheteur: string }[]
}

interface Visites {
  visites: number
  visiteurs_distincts: number
  via_lien_partage: number
  vues_produits: number
  produits_les_plus_vus: { id: number; nom: string; vues: number }[]
}

const PERIODES = [7, 30, 90] as const
const STOCK_BAS = 3 // en dessous (et au-dessus de 0), on prévient le vendeur

const STATUTS: Record<string, string> = {
  en_attente: 'À payer',
  finance: 'Payée',
  en_livraison: 'En livraison',
  livre: 'Livrée',
  decaisse: 'Versée',
}

const dateCourte = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })

const compact = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace('.0', '')} M` : n >= 1000 ? `${Math.round(n / 1000)} k` : String(Math.round(n)))

/** Valeur ronde au-dessus du maximum, pour que l'échelle tombe sur des repères lisibles. */
function echelle(max: number) {
  if (max <= 0) return 1000
  const puissance = 10 ** Math.floor(Math.log10(max))
  const n = max / puissance
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * puissance
}

function Variation({ valeur, ref_ }: { valeur: number | null; ref_: string }) {
  if (valeur == null) return <span className="text-xs text-muted-foreground">Pas de période précédente à comparer</span>
  const hausse = valeur >= 0
  const Icone = hausse ? ArrowUpRight : ArrowDownRight
  return (
    <span className="inline-flex items-center gap-1 text-sm">
      <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-semibold ${hausse ? 'bg-success/12 text-success' : 'bg-destructive/10 text-destructive'}`}>
        <Icone className="size-3.5" aria-hidden />
        {hausse ? '+' : '−'}{Math.abs(valeur).toLocaleString('fr-FR')} %
      </span>
      <span className="text-muted-foreground">{ref_}</span>
    </span>
  )
}

/** Graphique en barres, une par jour. Une seule série : pas de légende ; survol ou toucher pour le détail. */
function GraphiqueVentes({ serie }: { serie: Jour[] }) {
  const [actif, setActif] = useState<number | null>(null)
  const zone = useRef<SVGSVGElement>(null)

  const L = 640, H = 200, bas = 24, gauche = 36, haut = 8
  const hauteurUtile = H - bas - haut
  const largeurUtile = L - gauche
  const max = echelle(Math.max(...serie.map((j) => j.ventes), 0))
  const pas = largeurUtile / serie.length
  const barre = Math.max(2, Math.min(18, pas - 2)) // 2 px d'écart entre barres
  const repères = [0, 0.5, 1].map((r) => ({ y: haut + hauteurUtile * (1 - r), valeur: max * r }))

  function indexDepuis(clientX: number) {
    const r = zone.current?.getBoundingClientRect()
    if (!r) return null
    const x = ((clientX - r.left) / r.width) * L - gauche
    const i = Math.floor(x / pas)
    return i >= 0 && i < serie.length ? i : null
  }

  const j = actif != null ? serie[actif] : null
  const xActif = actif != null ? gauche + pas * actif + pas / 2 : 0

  return (
    <div className="relative">
      <svg
        ref={zone}
        viewBox={`0 0 ${L} ${H}`}
        className="h-auto w-full touch-pan-y select-none"
        role="img"
        aria-label={`Ventes par jour sur ${serie.length} jours`}
        onPointerMove={(e) => setActif(indexDepuis(e.clientX))}
        onPointerDown={(e) => setActif(indexDepuis(e.clientX))}
        onPointerLeave={() => setActif(null)}
      >
        {repères.map((r) => (
          <g key={r.y}>
            <line x1={gauche} x2={L} y1={r.y} y2={r.y} stroke="currentColor" strokeOpacity={r.valeur === 0 ? 0.25 : 0.1} />
            <text x={gauche - 6} y={r.y + 4} textAnchor="end" fontSize="11" fill="currentColor" fillOpacity={0.55}>
              {compact(r.valeur)}
            </text>
          </g>
        ))}

        {serie.map((d, i) => {
          const h = d.ventes > 0 ? Math.max(3, (d.ventes / max) * hauteurUtile) : 0
          const x = gauche + pas * i + (pas - barre) / 2
          const y = haut + hauteurUtile - h
          const r = Math.min(4, barre / 2, h)
          return h > 0 ? (
            // data-end arrondi, ancré sur la ligne de base
            <path
              key={d.date}
              d={`M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + barre - r} Q${x + barre},${y} ${x + barre},${y + r} V${y + h} Z`}
              fill="var(--primary)"
              opacity={actif == null || actif === i ? 1 : 0.35}
            />
          ) : null
        })}

        {actif != null && <line x1={xActif} x2={xActif} y1={haut} y2={haut + hauteurUtile} stroke="currentColor" strokeOpacity={0.25} strokeDasharray="3 3" />}

        {[0, Math.floor((serie.length - 1) / 2), serie.length - 1].map((i, k) => (
          <text
            key={i}
            x={gauche + pas * i + pas / 2}
            y={H - 6}
            textAnchor={k === 0 ? 'start' : k === 2 ? 'end' : 'middle'}
            fontSize="11"
            fill="currentColor"
            fillOpacity={0.55}
          >
            {dateCourte(serie[i].date)}
          </text>
        ))}
      </svg>

      {j && (
        <div
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-xl bg-[#111827] px-3 py-2 text-xs text-white shadow-lg"
          style={{ left: `${Math.min(88, Math.max(12, (xActif / L) * 100))}%` }}
        >
          <p className="text-white/65">{dateCourte(j.date)}</p>
          <p className="font-bold tabular-nums">{formatXOF(j.ventes)}</p>
          <p className="text-white/65">{j.commandes} commande{j.commandes > 1 ? 's' : ''}</p>
        </div>
      )}

      <details className="mt-1 text-xs text-muted-foreground">
        <summary className="cursor-pointer py-1 hover:text-foreground">Voir les chiffres en tableau</summary>
        <div className="max-h-48 overflow-y-auto">
          <table className="mt-1 w-full text-left tabular-nums">
            <thead><tr><th className="py-1 font-medium">Jour</th><th className="font-medium">Ventes</th><th className="font-medium">Commandes</th></tr></thead>
            <tbody>
              {[...serie].reverse().filter((d) => d.commandes > 0).map((d) => (
                <tr key={d.date} className="border-t border-black/5"><td className="py-1">{dateCourte(d.date)}</td><td>{formatXOF(d.ventes)}</td><td>{d.commandes}</td></tr>
              ))}
              {serie.every((d) => d.commandes === 0) && <tr><td colSpan={3} className="py-2">Aucune vente sur la période.</td></tr>}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}

function Ligne({ icone: Icone, texte, valeur, onClick, alerte }: {
  icone: typeof Truck; texte: string; valeur?: string; onClick: () => void; alerte?: boolean
}) {
  return (
    <li>
      <button type="button" onClick={onClick} className="flex w-full items-center gap-3 py-3 text-left transition hover:text-primary">
        <Icone className={`size-[18px] shrink-0 ${alerte ? 'text-amber-600' : 'text-muted-foreground'}`} />
        <span className="min-w-0 flex-1 text-sm">{texte}</span>
        {valeur && <span className="text-sm font-bold tabular-nums">{valeur}</span>}
        <ChevronRight className="size-4 shrink-0 text-muted-foreground/60" />
      </button>
    </li>
  )
}

/** Accueil du vendeur : ses ventes, ce qui demande son attention, ce qui se vend. */
export function VendeurAccueil({ onTab }: { onTab: (id: string) => void }) {
  const { user } = useApp()
  const nonLus = useMessagesNonLus(true, true)
  const [jours, setJours] = useState<(typeof PERIODES)[number]>(30)
  const [data, setData] = useState<Activite | null>(null)
  const [erreur, setErreur] = useState(false)
  const [visites, setVisites] = useState<Visites | null>(null)
  const [produits, setProduits] = useState<Product[] | null>(null)

  const charger = useCallback(async () => {
    try {
      setErreur(false)
      setData(await apiFetch<Activite>(`ma-boutique/activite/?jours=${jours}`))
    } catch {
      setErreur(true)
    }
  }, [jours])

  useEffect(() => { charger() }, [charger])

  useEffect(() => {
    setVisites(null)
    apiFetch<Visites>(`ma-boutique/visites/?jours=${jours}`).then(setVisites).catch(() => setVisites(null))
  }, [jours])

  useEffect(() => {
    apiFetch<Product[]>('produits/?mine=1').then(setProduits).catch(() => setProduits([]))
  }, [])

  const alertes = useMemo(() => {
    const liste = produits ?? []
    const publies = liste.filter((p) => !p.brouillon)
    const epuises = publies.filter((p) => p.stock === 0).length
    const stockBas = publies.filter((p) => typeof p.stock === 'number' && p.stock > 0 && p.stock <= STOCK_BAS).length
    const brouillons = liste.filter((p) => p.brouillon).length
    const aCompleter = publies.filter((p) => !p.description?.trim() || !p.allee).length
    const r: string[] = []
    if (epuises) r.push(`${epuises} produit${epuises > 1 ? 's' : ''} épuisé${epuises > 1 ? 's' : ''} : remettez du stock`)
    if (stockBas) r.push(`${stockBas} produit${stockBas > 1 ? 's' : ''} bientôt épuisé${stockBas > 1 ? 's' : ''} (${STOCK_BAS} restants ou moins)`)
    if (brouillons) r.push(`${brouillons} brouillon${brouillons > 1 ? 's' : ''} à compléter pour être publié${brouillons > 1 ? 's' : ''}`)
    if (aCompleter) r.push(`${aCompleter} produit${aCompleter > 1 ? 's' : ''} sans description ou sans allée`)
    return r
  }, [produits])

  const encours = data ? data.a_traiter.finance + data.a_traiter.en_livraison : 0
  const aPayer = data?.a_traiter.en_attente ?? 0
  const rienATraiter = !aPayer && !encours && !nonLus && alertes.length === 0
  const maxProduit = Math.max(...(data?.produits_vendus ?? []).map((p) => p.ventes), 1)
  const maxVues = Math.max(...(visites?.produits_les_plus_vus ?? []).map((p) => p.vues), 1)

  return (
    <section className="mx-auto w-full max-w-4xl px-3 py-6 md:px-6 md:py-8">
      {/* En-tête */}
      <div className="mb-6 flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Bonjour{user?.prenom ? `, ${user.prenom}` : ''}</h1>
          <p className="text-sm text-muted-foreground">L'activité de votre boutique</p>
        </div>
        <button
          type="button"
          onClick={() => onTab('espace')}
          className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90"
        >
          <Plus className="size-4" /> Ajouter un produit
        </button>
      </div>

      {/* Ventes */}
      <div className="mb-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-muted-foreground">Ventes</p>
          <div role="radiogroup" aria-label="Période" className="inline-flex rounded-full bg-black/5 p-1 text-sm">
            {PERIODES.map((p) => (
              <button
                key={p}
                role="radio"
                aria-checked={jours === p}
                onClick={() => setJours(p)}
                className={`rounded-full px-3.5 py-1 font-medium transition ${jours === p ? 'bg-white shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
              >
                {p} jours
              </button>
            ))}
          </div>
        </div>

        {erreur && !data ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Impossible de charger vos ventes.{' '}
            <button onClick={charger} className="font-semibold text-primary underline-offset-2 hover:underline">Réessayer</button>
          </p>
        ) : !data ? (
          <div className="h-64 animate-pulse rounded-2xl bg-black/5" aria-busy="true" />
        ) : (
          <>
            <p className="text-4xl font-bold leading-none tracking-tight tabular-nums md:text-5xl">{formatXOF(data.ventes.total)}</p>
            <div className="mt-3">
              <Variation valeur={data.ventes.variation} ref_={`par rapport aux ${data.jours} jours précédents`} />
            </div>
            <div className="mt-5 text-foreground">
              <GraphiqueVentes serie={data.serie} />
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{data.commandes.total}</span> commande{data.commandes.total > 1 ? 's' : ''}
              {data.commandes.total > 0 && <> · panier moyen <span className="font-semibold text-foreground">{formatXOF(Math.round(data.panier_moyen))}</span></>}
            </p>
          </>
        )}
      </div>

      {/* À traiter */}
      <div className="mb-8 border-t border-black/10 pt-5">
        <h2 className="mb-1 text-base font-bold">À traiter</h2>
        {rienATraiter ? (
          <p className="py-3 text-sm text-muted-foreground">Rien d'urgent pour le moment.</p>
        ) : (
          <ul className="divide-y divide-black/5">
            {aPayer > 0 && <Ligne icone={ClipboardList} texte="Commandes en attente de paiement" valeur={String(aPayer)} onClick={() => onTab('commandes')} />}
            {encours > 0 && <Ligne icone={Truck} texte="Commandes à préparer ou en livraison" valeur={String(encours)} onClick={() => onTab('commandes')} />}
            {nonLus > 0 && <Ligne icone={MessageCircle} texte="Messages non lus" valeur={String(nonLus)} alerte onClick={() => onTab('messages')} />}
            {alertes.map((a) => <Ligne key={a} icone={AlertCircle} texte={a} alerte onClick={() => onTab('espace')} />)}
          </ul>
        )}
      </div>

      {/* Produits et commandes récentes */}
      {data && (
        <div className="grid gap-8 border-t border-black/10 pt-5 lg:grid-cols-2 lg:gap-10">
          <div>
            <h2 className="mb-3 text-base font-bold">Ce qui se vend</h2>
            {data.produits_vendus.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucune vente sur cette période. Partagez le lien de votre boutique pour attirer des acheteurs.</p>
            ) : (
              <ol className="grid gap-4">
                {data.produits_vendus.map((p) => (
                  <li key={p.id} className="flex items-center gap-3">
                    {p.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.image} alt="" className="size-11 shrink-0 rounded-xl bg-muted object-cover" />
                    ) : (
                      <span className="size-11 shrink-0 rounded-xl bg-muted" aria-hidden />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="truncate text-sm font-medium">{p.nom}</p>
                        <p className="shrink-0 text-sm font-bold tabular-nums">{formatXOF(p.ventes)}</p>
                      </div>
                      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-black/5">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(4, (p.ventes / maxProduit) * 100)}%` }} />
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">{p.quantite} vendu{p.quantite > 1 ? 's' : ''}</p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div>
            <div className="mb-3 flex items-baseline justify-between">
              <h2 className="text-base font-bold">Dernières commandes</h2>
              {data.dernieres_commandes.length > 0 && (
                <button onClick={() => onTab('commandes')} className="text-sm font-medium text-primary hover:underline">Tout voir</button>
              )}
            </div>
            {data.dernieres_commandes.length === 0 ? (
              <p className="text-sm text-muted-foreground">Vos commandes apparaîtront ici.</p>
            ) : (
              <ul className="divide-y divide-black/5">
                {data.dernieres_commandes.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{c.etiquette || c.acheteur}</p>
                      <p className="text-xs text-muted-foreground">{STATUTS[c.statut] ?? c.statut} · {dateCourte(c.cree_le)}</p>
                    </div>
                    <p className="shrink-0 text-sm font-bold tabular-nums">{formatXOF(c.montant)}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Visites de la boutique */}
      {visites && (
        <div className="mt-8 border-t border-black/10 pt-5">
          <h2 className="mb-4 text-base font-bold">Visites de la boutique</h2>
          {visites.visites === 0 && visites.vues_produits === 0 ? (
            <p className="text-sm text-muted-foreground">
              Aucune visite sur cette période. Partagez le lien de votre boutique (Paramètres) sur WhatsApp et vos réseaux pour être vu.
            </p>
          ) : (
            <div className="grid gap-8 lg:grid-cols-2 lg:gap-10">
              <dl className="grid grid-cols-2 gap-x-6 gap-y-5">
                {[
                  { libelle: 'Visiteurs', valeur: visites.visiteurs_distincts },
                  { libelle: 'Visites de la boutique', valeur: visites.visites },
                  { libelle: 'Venus par votre lien partagé', valeur: visites.via_lien_partage },
                  { libelle: 'Produits consultés', valeur: visites.vues_produits },
                ].map((m) => (
                  <div key={m.libelle}>
                    <dd className="text-2xl font-bold leading-none tabular-nums">{m.valeur.toLocaleString('fr-FR')}</dd>
                    <dt className="mt-1 text-xs text-muted-foreground">{m.libelle}</dt>
                  </div>
                ))}
              </dl>
              <div>
                <p className="mb-3 text-sm font-medium text-muted-foreground">Produits les plus consultés</p>
                {visites.produits_les_plus_vus.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Aucun produit consulté pour l'instant.</p>
                ) : (
                  <ol className="grid gap-3">
                    {visites.produits_les_plus_vus.map((p) => (
                      <li key={p.id}>
                        <div className="flex items-baseline justify-between gap-2 text-sm">
                          <span className="truncate font-medium">{p.nom}</span>
                          <span className="shrink-0 tabular-nums text-muted-foreground">{p.vues} vue{p.vues > 1 ? 's' : ''}</span>
                        </div>
                        <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-black/5">
                          <div className="h-full rounded-full bg-primary/70" style={{ width: `${Math.max(4, (p.vues / maxVues) * 100)}%` }} />
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
