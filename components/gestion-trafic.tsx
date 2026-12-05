'use client'

import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { Barres, Courbe } from '@/components/graphique'

interface ActionClics {
  action: string
  libelle: string
  total: number
  serie: number[]
}

interface Trafic {
  jours: number
  dates: string[]
  mesure_depuis: string | null
  visites_app: { total: number; visiteurs_distincts: number; serie: number[]; visiteurs: number[] }
  visites_boutiques: { ouvertures: number; vues_produits: number; serie_boutiques: number[]; serie_produits: number[] }
  clics: { total: number; par_action: ActionClics[]; par_role: Record<string, number> }
  commandes_creees: { total: number; serie: number[] }
}

const PERIODES = [7, 30, 90]
const COULEURS = ['#ff6b00', '#10b981', '#3b82f6']
const ROLES: Record<string, string> = { visiteur: 'Visiteurs', acheteur: 'Acheteurs', vendeur: 'Vendeurs', livreur: 'Livreurs' }

function Carte({ titre, aide, children }: { titre: string; aide?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-4">
      <h3 className="text-sm font-bold">{titre}</h3>
      {aide && <p className="mt-0.5 text-xs leading-relaxed text-gray-500">{aide}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

export function GestionTrafic() {
  const [jours, setJours] = useState(30)
  const [d, setD] = useState<Trafic | null>(null)
  const [erreur, setErreur] = useState(false)

  useEffect(() => {
    let annule = false
    setD(null)
    setErreur(false)
    apiFetch<Trafic>(`gestion/trafic/?jours=${jours}`)
      .then((r) => !annule && setD(r))
      .catch(() => !annule && setErreur(true))
    return () => {
      annule = true
    }
  }, [jours])

  const clicsActifs = d?.clics.par_action.filter((a) => a.total > 0) ?? []
  const commander = d?.clics.par_action.find((a) => a.action === 'commander')
  const avantMesure = d?.mesure_depuis != null && d.dates[0] < d.mesure_depuis

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Visites et clics</h2>
        <div role="tablist" aria-label="Période" className="flex rounded-xl bg-gray-200/70 p-1">
          {PERIODES.map((p) => (
            <button
              key={p}
              role="tab"
              aria-selected={jours === p}
              onClick={() => setJours(p)}
              className={`rounded-lg px-3 py-1 text-sm font-semibold transition ${
                jours === p ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {p} j
            </button>
          ))}
        </div>
      </div>

      {erreur && <p className="mt-4 text-sm text-red-600">Impossible de charger les statistiques.</p>}
      {!erreur && !d && (
        <p className="mt-4 flex items-center gap-2 text-sm text-gray-500">
          <Loader2 className="size-4 animate-spin" /> Chargement…
        </p>
      )}

      {d && (
        <div className="mt-3 space-y-3">
          {d.mesure_depuis == null ? (
            <p className="rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
              Aucune visite ni aucun clic enregistré pour l’instant. Le comptage démarre avec cette version : l’activité passée n’est pas reconstituable.
            </p>
          ) : (
            avantMesure && (
              <p className="rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
                Visites de l’app et clics mesurés depuis le {new Date(`${d.mesure_depuis}T00:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}. Avant cette date, les zéros veulent dire « pas mesuré », pas « personne ».
              </p>
            )
          )}

          <Carte
            titre="Visites de l’application"
            aide={`${d.visites_app.total} visite${d.visites_app.total > 1 ? 's' : ''}, ${d.visites_app.visiteurs_distincts} visiteur${d.visites_app.visiteurs_distincts > 1 ? 's' : ''} distinct${d.visites_app.visiteurs_distincts > 1 ? 's' : ''}. Une visite = un onglet ouvert, pas une page vue.`}
          >
            <Courbe
              dates={d.dates}
              series={[
                { nom: 'Visites', couleur: COULEURS[0], valeurs: d.visites_app.serie },
                { nom: 'Visiteurs distincts', couleur: COULEURS[1], valeurs: d.visites_app.visiteurs },
              ]}
            />
          </Carte>

          <Carte
            titre="Boutiques et produits ouverts"
            aide="Ouvertures de la page d’une boutique ou d’un produit (comptage existant, avec son historique)."
          >
            <Courbe
              dates={d.dates}
              series={[
                { nom: 'Boutiques', couleur: COULEURS[2], valeurs: d.visites_boutiques.serie_boutiques },
                { nom: 'Produits', couleur: COULEURS[0], valeurs: d.visites_boutiques.serie_produits },
              ]}
            />
          </Carte>

          <Carte
            titre="Clics par action"
            aide={
              d.clics.total > 0
                ? `${d.clics.total} clic${d.clics.total > 1 ? 's' : ''} sur la période : ${Object.entries(d.clics.par_role)
                    .map(([r, n]) => `${n} ${(ROLES[r] ?? r).toLowerCase()}`)
                    .join(', ')}. Un clic est une intention, pas une réussite.`
                : 'Aucun clic enregistré sur la période.'
            }
          >
            {clicsActifs.length > 0 && <Barres lignes={clicsActifs.map((a) => ({ libelle: a.libelle, valeur: a.total }))} />}
          </Carte>

          {clicsActifs.length > 0 && (
            <Carte titre="Évolution des actions les plus utilisées" aide="Les trois actions les plus cliquées, jour par jour.">
              <Courbe
                dates={d.dates}
                series={clicsActifs.slice(0, 3).map((a, i) => ({ nom: a.libelle, couleur: COULEURS[i], valeurs: a.serie }))}
              />
            </Carte>
          )}

          {commander && (
            <Carte
              titre="Clics sur Commander et commandes enregistrées"
              aide="Les commandes viennent de la base de données ; l’écart avec les clics vient des adresses manquantes, des connexions demandées et des erreurs."
            >
              <Courbe
                dates={d.dates}
                series={[
                  { nom: 'Clics Commander', couleur: COULEURS[0], valeurs: commander.serie },
                  { nom: 'Commandes créées', couleur: COULEURS[1], valeurs: d.commandes_creees.serie },
                ]}
              />
            </Carte>
          )}
        </div>
      )}
    </div>
  )
}
