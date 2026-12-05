'use client'

import { suivreClic } from '@/lib/suivi'
import { repeterSiVisible } from '@/lib/repeter'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { Check, LocateFixed, MapPin, Navigation, Volume2, VolumeX, X } from 'lucide-react'
import { apiFetch } from '@/lib/api'
import { armerSon, sonnerieMission, vibrerMission } from '@/lib/alerte-son'
import { formatXOF, useApp } from '@/lib/store'
import { CLE_GOOGLE_MAPS } from '@/lib/google-maps'
import type { Itineraire, PinMission, Point, PropsCarte, ResumeItineraire } from '@/components/courier-map'

// Carte libre (OpenStreetMap), gratuite et sans clé. Google Maps ne s'active que si une clé est configurée.
const CourierMap = dynamic<PropsCarte>(
  () => (CLE_GOOGLE_MAPS ? import('./courier-map-google') : import('./courier-map')),
  { ssr: false, loading: () => <div className="absolute inset-0 bg-[#e5e3df]" /> },
)

interface Mission {
  id: number
  statut: string
  ville_depart_nom: string | null
  ville_arrivee_nom: string | null
  adresse_precise: string
  prix_livraison: string
  ville_depart_latitude: number | null
  ville_depart_longitude: number | null
  ville_arrivee_latitude: number | null
  ville_arrivee_longitude: number | null
}

const CLE_EN_LIGNE = 'sa_livreur_en_ligne'
const CLE_MUET = 'sa_livreur_muet'
const NET = 0.97 // part du livreur (le reste est la commission)
const FOND = 'linear-gradient(135deg, #1a1a2e 0%, #16213e 55%, #0f3460 100%)'

function lire(cle: string, defaut: boolean) {
  try {
    const v = localStorage.getItem(cle)
    return v == null ? defaut : v === '1'
  } catch {
    return defaut
  }
}
function ecrire(cle: string, valeur: boolean) {
  try {
    localStorage.setItem(cle, valeur ? '1' : '0')
  } catch {
    // stockage indisponible
  }
}

function distanceKm(a: Point, b: Point) {
  const R = 6371
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.latitude * Math.PI) / 180) * Math.cos((b.latitude * Math.PI) / 180) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

const aDesCoordonnees = (lat: number | null, lng: number | null): lat is number => lat != null && lng != null

function formatKm(km: number) {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(km < 10 ? 1 : 0)} km`
}

/** Accueil du livreur : la carte, le statut en ligne, les nouvelles missions et la mission en cours. */
export function CourierHome({ onTab }: { onTab: (tab: string) => void }) {
  const { orders, refreshOrders } = useApp()
  const [enLigne, setEnLigne] = useState(false)
  const [muet, setMuet] = useState(false)
  const [position, setPosition] = useState<Point | null>(null)
  const [gpsErreur, setGpsErreur] = useState<string | null>(null)
  const [disponibles, setDisponibles] = useState<Mission[]>([])
  const [active, setActive] = useState<Mission | null>(null)
  const [ignorees, setIgnorees] = useState<number[]>([])
  const [choisie, setChoisie] = useState<number | null>(null)
  const [accepte, setAccepte] = useState<number | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [recentrer, setRecentrer] = useState(0)
  const [resume, setResume] = useState<ResumeItineraire | null>(null)

  const vues = useRef<Set<number>>(new Set())
  const sonneries = useRef<number | null>(null)
  const derniereEnvoi = useRef(0)
  const dernierePresence = useRef(0)
  const muetRef = useRef(false)
  muetRef.current = muet

  // Préférences mémorisées sur l'appareil
  useEffect(() => {
    setEnLigne(lire(CLE_EN_LIGNE, false))
    setMuet(lire(CLE_MUET, false))
  }, [])

  // Le son n'est autorisé qu'après un geste : le premier toucher de la page le débloque.
  useEffect(() => {
    const debloquer = () => armerSon()
    window.addEventListener('pointerdown', debloquer, { once: true })
    return () => window.removeEventListener('pointerdown', debloquer)
  }, [])

  const missionEnCours = useCallback(async () => {
    try {
      const mes = await apiFetch<Mission[]>('missions/mes-courses/')
      setActive(mes.find((m) => m.statut === 'en_cours') ?? null)
    } catch {
      /* hors ligne : on garde l'état précédent */
    }
  }, [])

  useEffect(() => {
    missionEnCours()
  }, [missionEnCours])

  // Missions disponibles : seulement en ligne et sans mission en cours
  const charger = useCallback(async () => {
    try {
      setDisponibles(await apiFetch<Mission[]>('missions/disponibles/'))
    } catch {
      /* ignoré : nouvel essai au prochain tour */
    }
  }, [])

  useEffect(() => {
    if (!enLigne || active) {
      setDisponibles([])
      return
    }
    charger()
    return repeterSiVisible(charger, 8_000)
  }, [enLigne, active, charger])

  const offres = useMemo(() => disponibles.filter((m) => !ignorees.includes(m.id)), [disponibles, ignorees])
  const offre = offres.find((m) => m.id === choisie) ?? offres[0] ?? null

  // Alerte sonore et vibration à chaque nouvelle mission (trois sonneries, puis silence)
  useEffect(() => {
    const nouvelles = offres.filter((m) => !vues.current.has(m.id))
    if (nouvelles.length === 0) return
    nouvelles.forEach((m) => vues.current.add(m.id))
    setChoisie(nouvelles[0].id)
    if (!enLigne) return
    vibrerMission()
    if (muetRef.current) return
    if (sonneries.current != null) clearInterval(sonneries.current)
    let restantes = 3
    sonnerieMission()
    sonneries.current = window.setInterval(() => {
      restantes -= 1
      if (restantes <= 0 && sonneries.current != null) {
        clearInterval(sonneries.current)
        sonneries.current = null
        return
      }
      sonnerieMission()
    }, 2_600)
  }, [offres, enLigne])

  useEffect(() => {
    if (offres.length === 0 && sonneries.current != null) {
      clearInterval(sonneries.current)
      sonneries.current = null
    }
  }, [offres.length])

  useEffect(() => () => { if (sonneries.current != null) clearInterval(sonneries.current) }, [])

  // GPS : suivi automatique tant que le livreur est en ligne ; la position est envoyée pendant une mission
  const activeId = active?.id ?? null
  useEffect(() => {
    if (!enLigne && activeId == null) return
    if (!navigator.geolocation) {
      setGpsErreur('Ce téléphone ne fournit pas la position.')
      return
    }
    const id = navigator.geolocation.watchPosition(
      (p) => {
        setGpsErreur(null)
        const pt = { latitude: p.coords.latitude, longitude: p.coords.longitude }
        setPosition(pt)
        // En ligne : le serveur connaît notre position et nous propose les missions les plus proches d'abord.
        if (Date.now() - dernierePresence.current > 15_000) {
          dernierePresence.current = Date.now()
          apiFetch('livreur/position/', { method: 'POST', body: pt }).catch(() => {})
        }
        if (activeId != null && Date.now() - derniereEnvoi.current > 5_000) {
          derniereEnvoi.current = Date.now()
          apiFetch(`missions/${activeId}/position/`, { method: 'POST', body: pt }).catch(() => {})
        }
      },
      (e) => setGpsErreur(e.code === 1 ? 'Autorisez la position pour recevoir des missions près de vous.' : 'Position indisponible.'),
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 },
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [enLigne, activeId])

  function basculerLigne() {
    armerSon()
    const suivant = !enLigne
    setEnLigne(suivant)
    ecrire(CLE_EN_LIGNE, suivant)
    if (suivant) setRecentrer((n) => n + 1)
  }

  function basculerMuet() {
    armerSon()
    const suivant = !muet
    setMuet(suivant)
    ecrire(CLE_MUET, suivant)
    if (suivant && sonneries.current != null) {
      clearInterval(sonneries.current)
      sonneries.current = null
    } else if (!suivant) {
      sonnerieMission(0.25) // aperçu du son
    }
  }

  function ignorer(id: number) {
    suivreClic('ignorer_mission')
    if (sonneries.current != null) {
      clearInterval(sonneries.current)
      sonneries.current = null
    }
    setIgnorees((l) => [...l, id])
    setChoisie(null)
  }

  async function accepter(id: number) {
    suivreClic('accepter_mission')
    setAccepte(id)
    setErreur(null)
    if (sonneries.current != null) {
      clearInterval(sonneries.current)
      sonneries.current = null
    }
    try {
      await apiFetch(`missions/${id}/accepter/`, { method: 'POST' })
      await Promise.all([missionEnCours(), refreshOrders()])
      setChoisie(null)
    } catch {
      setErreur('Mission déjà prise par un autre livreur.')
      setIgnorees((l) => [...l, id])
      charger()
    } finally {
      setAccepte(null)
    }
  }

  const gains = orders
    .filter((o) => o.statut === 'decaisse')
    .reduce((s, o) => s + Math.round((o.frais_livraison ?? 0) * NET), 0)

  // Missions du même départ : léger décalage pour que les repères ne se superposent pas
  const pins: PinMission[] = useMemo(() => {
    if (!enLigne || active) return []
    const compte = new Map<string, number>()
    return offres.flatMap((m) => {
      if (!aDesCoordonnees(m.ville_depart_latitude, m.ville_depart_longitude)) return []
      const cle = `${m.ville_depart_latitude},${m.ville_depart_longitude}`
      const rang = compte.get(cle) ?? 0
      compte.set(cle, rang + 1)
      const angle = rang * 2.4
      const rayon = rang === 0 ? 0 : 0.0035 * Math.ceil(rang / 6)
      return [{
        id: m.id,
        latitude: (m.ville_depart_latitude as number) + Math.sin(angle) * rayon,
        longitude: (m.ville_depart_longitude as number) + Math.cos(angle) * rayon,
        prix: Number(m.prix_livraison) * NET,
        choisie: offre?.id === m.id,
      }]
    })
  }, [offres, offre, enLigne, active])

  // Trajet affiché : celui de la mission en cours, sinon celui de l'offre sélectionnée
  const itineraire: Itineraire | null = useMemo(() => {
    const m = active ?? (enLigne ? offre : null)
    if (!m || !aDesCoordonnees(m.ville_arrivee_latitude, m.ville_arrivee_longitude)) return null
    return {
      cle: `${active ? 'm' : 'o'}${m.id}`,
      depart: aDesCoordonnees(m.ville_depart_latitude, m.ville_depart_longitude)
        ? { latitude: m.ville_depart_latitude as number, longitude: m.ville_depart_longitude as number }
        : null,
      arrivee: { latitude: m.ville_arrivee_latitude as number, longitude: m.ville_arrivee_longitude as number },
      avecPosition: true,
    }
  }, [active, offre, enLigne])

  const surItineraire = useCallback((r: ResumeItineraire | null) => setResume(r), [])

  return (
    <section className="mx-auto w-full max-w-5xl px-3 py-3 md:px-6">
      <div className="relative h-[calc(100dvh-10.5rem)] min-h-[460px] overflow-hidden rounded-3xl bg-[#0f172a] shadow-xl">
        <CourierMap position={position} pins={pins} itineraire={itineraire} onChoisir={setChoisie} recentrer={recentrer} onItineraire={surItineraire} />

        {/* Haut : statut, gains, son, recentrage */}
        <div className="pointer-events-none absolute inset-x-3 top-3 z-[500] flex items-start justify-between gap-2">
          <button
            type="button"
            onClick={basculerLigne}
            disabled={active != null}
            role="switch"
            aria-checked={enLigne || active != null}
            aria-label={enLigne ? 'Passer hors ligne' : 'Passer en ligne'}
            className="pointer-events-auto flex items-center gap-2.5 rounded-full bg-[#111827]/90 py-2 pl-3 pr-2 text-sm font-semibold text-white shadow-lg backdrop-blur disabled:opacity-80"
          >
            <span className={`size-2.5 rounded-full ${enLigne || active ? 'bg-emerald-400' : 'bg-gray-500'}`} />
            {active ? 'En mission' : enLigne ? 'En ligne' : 'Hors ligne'}
            {!active && (
              <span className={`flex h-6 w-10 items-center rounded-full p-0.5 transition-colors ${enLigne ? 'bg-primary' : 'bg-gray-600'}`}>
                <span className={`size-5 rounded-full bg-white transition-transform ${enLigne ? 'translate-x-4' : ''}`} />
              </span>
            )}
          </button>

          <div className="pointer-events-auto flex items-center gap-2">
            <span className="rounded-full bg-[#111827]/90 px-3.5 py-2 text-sm font-bold tabular-nums text-white shadow-lg backdrop-blur" title="Déjà encaissé">
              {formatXOF(gains)}
            </span>
            <button
              type="button"
              onClick={basculerMuet}
              aria-label={muet ? 'Activer le son des missions' : 'Couper le son des missions'}
              className="flex size-9 items-center justify-center rounded-full bg-[#111827]/90 text-white shadow-lg backdrop-blur"
            >
              {muet ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
            </button>
            <button
              type="button"
              onClick={() => setRecentrer((n) => n + 1)}
              disabled={!position}
              aria-label="Ma position" title="Ma position"
              className="flex size-9 items-center justify-center rounded-full bg-[#111827]/90 text-white shadow-lg backdrop-blur disabled:opacity-40"
            >
              <LocateFixed className="size-4" />
            </button>
          </div>
        </div>

        {gpsErreur && (enLigne || active) && (
          <p role="alert" className="absolute inset-x-3 top-16 z-[500] rounded-xl bg-red-600/95 px-3 py-2 text-xs font-medium text-white shadow-lg">
            {gpsErreur}
          </p>
        )}

        {/* Bas : une seule carte à la fois */}
        <div className="absolute inset-x-3 bottom-3 z-[500]">
          {active ? (
            <MissionEnCours mission={active} position={position} resume={resume} onConfirmer={() => onTab('espace')} />
          ) : !enLigne ? (
            <Panneau>
              <p className="text-lg font-black tracking-tight">Vous êtes hors ligne</p>
              <p className="mt-1 text-sm text-white/65">Passez en ligne pour voir les missions autour de vous et être alerté.</p>
              <button type="button" onClick={basculerLigne} className="glass-cta mt-4 h-12 w-full rounded-2xl bg-primary text-base font-bold text-white">
                Passer en ligne
              </button>
            </Panneau>
          ) : offre ? (
            <Offre
              mission={offre}
              rang={Math.max(0, offres.indexOf(offre)) + 1}
              total={offres.length}
              position={position}
              resume={resume}
              occupe={accepte === offre.id}
              erreur={erreur}
              onAccepter={() => accepter(offre.id)}
              onIgnorer={() => ignorer(offre.id)}
              onSuivante={offres.length > 1 ? () => setChoisie(offres[(offres.indexOf(offre) + 1) % offres.length].id) : undefined}
            />
          ) : (
            <Panneau>
              <div className="flex items-center gap-4">
                <span className="relative flex size-11 shrink-0 items-center justify-center">
                  <span className="animate-ring absolute inset-0 rounded-full bg-primary/50" />
                  <span className="relative flex size-11 items-center justify-center rounded-full bg-primary">
                    <MapPin className="size-5 text-white" />
                  </span>
                </span>
                <div>
                  <p className="font-bold">En attente de missions</p>
                  <p className="text-sm text-white/65">Vous serez alerté dès qu'une livraison est proposée.</p>
                </div>
              </div>
              {erreur && <p className="mt-3 text-xs text-red-300">{erreur}</p>}
            </Panneau>
          )}
        </div>
      </div>
    </section>
  )
}

function Panneau({ children }: { children: React.ReactNode }) {
  return (
    <div className="animate-sheet-up rounded-3xl p-5 text-white shadow-2xl ring-1 ring-white/10" style={{ background: FOND }}>
      {children}
    </div>
  )
}

function Trajet({ depart, arrivee, adresse }: { depart: string; arrivee: string; adresse?: string }) {
  return (
    <div className="flex gap-3">
      <div className="flex flex-col items-center py-1.5">
        <span className="size-2.5 rounded-full bg-primary" />
        <span className="my-1 w-px flex-1 border-l border-dashed border-white/30" />
        <span className="size-2.5 rounded-full bg-emerald-400" />
      </div>
      <div className="min-w-0 flex-1 space-y-3">
        <div>
          <p className="text-xs text-white/55">Récupération</p>
          <p className="truncate font-semibold">{depart}</p>
        </div>
        <div>
          <p className="text-xs text-white/55">Livraison</p>
          <p className="truncate font-semibold">{arrivee}</p>
          {adresse && <p className="line-clamp-2 text-xs text-white/60">{adresse}</p>}
        </div>
      </div>
    </div>
  )
}

function Offre({
  mission, rang, total, position, resume, occupe, erreur, onAccepter, onIgnorer, onSuivante,
}: {
  mission: Mission
  rang: number
  total: number
  position: Point | null
  resume: ResumeItineraire | null
  occupe: boolean
  erreur: string | null
  onAccepter: () => void
  onIgnorer: () => void
  onSuivante?: () => void
}) {
  const net = Math.round(Number(mission.prix_livraison) * NET)
  const km =
    aDesCoordonnees(mission.ville_depart_latitude, mission.ville_depart_longitude) &&
    aDesCoordonnees(mission.ville_arrivee_latitude, mission.ville_arrivee_longitude)
      ? distanceKm(
          { latitude: mission.ville_depart_latitude as number, longitude: mission.ville_depart_longitude as number },
          { latitude: mission.ville_arrivee_latitude as number, longitude: mission.ville_arrivee_longitude as number },
        )
      : null
  const kmJusquaDepart =
    position && aDesCoordonnees(mission.ville_depart_latitude, mission.ville_depart_longitude)
      ? distanceKm(position, { latitude: mission.ville_depart_latitude as number, longitude: mission.ville_depart_longitude as number })
      : null

  return (
    <Panneau>
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 rounded-full bg-primary/20 px-3 py-1 text-xs font-bold text-primary">
          <span className="relative flex size-2">
            <span className="animate-ring absolute inset-0 rounded-full bg-primary" />
            <span className="relative size-2 rounded-full bg-primary" />
          </span>
          Nouvelle mission
        </span>
        {total > 1 && onSuivante && (
          <button type="button" onClick={onSuivante} className="text-xs font-semibold text-white/70 underline-offset-2 hover:underline">
            {rang} sur {total} · Voir la suivante
          </button>
        )}
      </div>

      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <p className="text-4xl font-black leading-none tracking-tight tabular-nums">{formatXOF(net)}</p>
          <p className="mt-1.5 text-xs text-white/60">vous gagnez</p>
        </div>
        <div className="text-right text-xs leading-relaxed text-white/70">
          {resume ? (
            <p>Par la route <span className="font-semibold text-white">{formatKm(resume.km)} · {resume.minutes} min</span></p>
          ) : (
            km != null && <p>Trajet ≈ <span className="font-semibold text-white">{formatKm(km)}</span></p>
          )}
          {kmJusquaDepart != null && <p>À <span className="font-semibold text-white">{formatKm(kmJusquaDepart)}</span> de vous</p>}
        </div>
      </div>

      <Trajet depart={mission.ville_depart_nom || '—'} arrivee={mission.ville_arrivee_nom || '—'} adresse={mission.adresse_precise} />

      {erreur && <p role="alert" className="mt-3 text-xs text-red-300">{erreur}</p>}

      <div className="mt-5 flex gap-3">
        <button
          type="button"
          onClick={onIgnorer}
          disabled={occupe}
          className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-white transition hover:bg-white/20"
          aria-label="Ignorer cette mission"
          title="Ignorer"
        >
          <X className="size-5" />
        </button>
        <button
          type="button"
          onClick={onAccepter}
          disabled={occupe}
          className="glass-cta flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-primary text-lg font-black text-white transition active:scale-[0.99] disabled:opacity-70"
        >
          {occupe ? 'Acceptation…' : <><Check className="size-5" /> Accepter</>}
        </button>
      </div>
    </Panneau>
  )
}

function MissionEnCours({ mission, position, resume, onConfirmer }: { mission: Mission; position: Point | null; resume: ResumeItineraire | null; onConfirmer: () => void }) {
  const destination =
    aDesCoordonnees(mission.ville_arrivee_latitude, mission.ville_arrivee_longitude)
      ? { latitude: mission.ville_arrivee_latitude as number, longitude: mission.ville_arrivee_longitude as number }
      : null
  const depart = aDesCoordonnees(mission.ville_depart_latitude, mission.ville_depart_longitude)
    ? { latitude: mission.ville_depart_latitude as number, longitude: mission.ville_depart_longitude as number }
    : null
  const restant = position && destination ? distanceKm(position, destination) : null
  const lien = destination
    ? `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${destination.latitude},${destination.longitude}` +
      (depart ? `&waypoints=${depart.latitude},${depart.longitude}` : '')
    : null
  const arrive = restant != null && restant < 0.3

  return (
    <Panneau>
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="rounded-full bg-emerald-400/15 px-3 py-1 text-xs font-bold text-emerald-300">Mission en cours</span>
        {arrive ? (
          <span className="text-sm font-semibold">Vous êtes arrivé</span>
        ) : resume ? (
          <span className="text-sm font-semibold tabular-nums">{resume.minutes} min · {formatKm(resume.km)}</span>
        ) : (
          restant != null && <span className="text-sm font-semibold tabular-nums">{formatKm(restant)} restants</span>
        )}
      </div>
      <Trajet depart={mission.ville_depart_nom || '—'} arrivee={mission.ville_arrivee_nom || '—'} adresse={mission.adresse_precise} />
      <div className="mt-5 flex gap-3">
        {lien && (
          <a
            href={lien}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Lancer la navigation guidée dans Google Maps"
            className="flex h-14 shrink-0 items-center justify-center gap-2 rounded-2xl bg-white/10 px-5 text-sm font-semibold transition hover:bg-white/20"
          >
            <Navigation className="size-4" /> Naviguer
          </a>
        )}
        <button
          type="button"
          onClick={onConfirmer}
          className="glass-cta flex h-14 flex-1 items-center justify-center rounded-2xl bg-primary text-base font-black text-white"
        >
          Confirmer la livraison
        </button>
      </div>
    </Panneau>
  )
}
