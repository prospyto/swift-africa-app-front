/* eslint-disable @typescript-eslint/no-explicit-any */
'use client'

import { useEffect, useRef, useState } from 'react'
import { chargerGoogleMaps } from '@/lib/google-maps'
import type { Itineraire, PinMission, Point, ResumeItineraire } from '@/components/courier-map'

interface Props {
  position: Point | null
  pins: PinMission[]
  itineraire: Itineraire | null
  onChoisir: (id: number) => void
  recentrer: number
  onItineraire?: (r: ResumeItineraire | null) => void
}

const CENTRE_DEFAUT = { lat: 6.3703, lng: 2.3912 } // Cotonou
const ORANGE = '#ff6b00'
const VERT = '#0f9668'

function distanceM(a: Point, b: Point) {
  const R = 6371000
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.latitude * Math.PI) / 180) * Math.cos((b.latitude * Math.PI) / 180) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

const ll = (p: Point) => ({ lat: p.latitude, lng: p.longitude })

/** Pastille de prix : une image SVG, pour ne dépendre d'aucune bibliothèque de marqueurs. */
function iconePrix(maps: any, prix: number, choisie: boolean) {
  const label = `${Math.round(prix).toLocaleString('fr-FR')} F`
  const w = Math.max(64, label.length * 9 + 28)
  const h = 46
  const fond = choisie ? ORANGE : '#ffffff'
  const texte = choisie ? '#ffffff' : '#111827'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <defs><filter id="o" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="2" stdDeviation="2.5" flood-opacity=".35"/></filter></defs>
    <g filter="url(#o)"><rect x="3" y="3" rx="16" ry="16" width="${w - 6}" height="32" fill="${fond}"/>
    <path d="M${w / 2 - 7} 34 L${w / 2} 43 L${w / 2 + 7} 34 Z" fill="${fond}"/></g>
    <text x="${w / 2}" y="24" text-anchor="middle" font-family="system-ui,sans-serif" font-size="14" font-weight="700" fill="${texte}">${label}</text>
  </svg>`
  return {
    url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg),
    scaledSize: new maps.Size(w, h),
    anchor: new maps.Point(w / 2, h - 2),
  }
}

function iconePoint(maps: any, couleur: string) {
  return { path: maps.SymbolPath.CIRCLE, scale: 9, fillColor: couleur, fillOpacity: 1, strokeColor: '#ffffff', strokeWeight: 3 }
}

/** Carte Google Maps du livreur : sa position, les missions, et l'itinéraire routier réel. */
export default function CourierMapGoogle({ position, pins, itineraire, onChoisir, recentrer, onItineraire }: Props) {
  const conteneur = useRef<HTMLDivElement | null>(null)
  const [maps, setMaps] = useState<any>(null)
  const [echec, setEchec] = useState(false)
  const carte = useRef<any>(null)
  const marqueurs = useRef<any[]>([])
  const moi = useRef<{ point: any; halo: any } | null>(null)
  const trace = useRef<any>(null)
  const premierCentrage = useRef(true)
  const onChoisirRef = useRef(onChoisir)
  onChoisirRef.current = onChoisir
  const onItineraireRef = useRef(onItineraire)
  onItineraireRef.current = onItineraire

  // Chargement de l'API et création de la carte
  useEffect(() => {
    let vivant = true
    chargerGoogleMaps()
      .then((m) => {
        if (!vivant || !conteneur.current) return
        carte.current = new m.Map(conteneur.current, {
          center: CENTRE_DEFAUT,
          zoom: 13,
          disableDefaultUI: true,
          clickableIcons: false,
          gestureHandling: 'greedy',
          keyboardShortcuts: false,
        })
        setMaps(m)
      })
      .catch(() => vivant && setEchec(true))
    return () => {
      vivant = false
    }
  }, [])

  // Position du livreur : point bleu et halo
  useEffect(() => {
    if (!maps || !carte.current || !position) return
    const centre = ll(position)
    if (!moi.current) {
      const halo = new maps.Marker({
        map: carte.current, position: centre, clickable: false, zIndex: 900,
        icon: { path: maps.SymbolPath.CIRCLE, scale: 24, fillColor: '#4285f4', fillOpacity: 0.22, strokeWeight: 0 },
      })
      const point = new maps.Marker({
        map: carte.current, position: centre, clickable: false, zIndex: 1000, title: 'Ma position',
        icon: { path: maps.SymbolPath.CIRCLE, scale: 9, fillColor: '#4285f4', fillOpacity: 1, strokeColor: '#ffffff', strokeWeight: 3 },
      })
      moi.current = { point, halo }
    } else {
      moi.current.point.setPosition(centre)
      moi.current.halo.setPosition(centre)
    }
    if (premierCentrage.current) {
      premierCentrage.current = false
      carte.current.setCenter(centre)
      carte.current.setZoom(14)
    }
  }, [maps, position])

  // Recentrage demandé (bouton de localisation)
  useEffect(() => {
    if (!recentrer || !maps || !carte.current || !position) return
    carte.current.panTo(ll(position))
    carte.current.setZoom(16)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recentrer])

  // Missions à prendre
  useEffect(() => {
    if (!maps || !carte.current) return
    marqueurs.current.forEach((m) => m.setMap(null))
    marqueurs.current = []
    for (const p of pins) {
      const m = new maps.Marker({
        map: carte.current,
        position: { lat: p.latitude, lng: p.longitude },
        icon: iconePrix(maps, p.prix, p.choisie),
        zIndex: p.choisie ? 500 : 100,
        title: `Mission à ${Math.round(p.prix)} F`,
      })
      m.addListener('click', () => onChoisirRef.current(p.id))
      marqueurs.current.push(m)
    }
  }, [maps, pins])

  // Itinéraire : position → récupération → livraison, par la route
  const cle = itineraire?.cle ?? ''
  useEffect(() => {
    if (!maps || !carte.current) return
    const effacer = () => {
      if (!trace.current) return
      trace.current.rendu.setMap(null)
      trace.current.secours?.setMap(null)
      trace.current.depart?.setMap(null)
      trace.current.arrivee?.setMap(null)
      trace.current = null
    }
    if (!itineraire) {
      effacer()
      onItineraireRef.current?.(null)
      return
    }

    // Même itinéraire : on ne le recalcule que si le livreur s'est nettement déplacé
    const origine = itineraire.avecPosition ? position : null
    const courant = trace.current
    if (courant && courant.cle === cle) {
      const bouge = origine ? (courant.origine ? distanceM(origine, courant.origine) > 400 : true) : false
      if (!bouge) return
    }
    effacer()

    const depart = itineraire.depart
    const arrivee = itineraire.arrivee
    const points: Point[] = [...(origine ? [origine] : []), ...(depart ? [depart] : []), arrivee]
    const rendu = new maps.DirectionsRenderer({
      map: carte.current,
      suppressMarkers: true,
      preserveViewport: true,
      polylineOptions: { strokeColor: ORANGE, strokeWeight: 6, strokeOpacity: 0.95 },
    })
    const reperes = {
      depart: depart ? new maps.Marker({ map: carte.current, position: ll(depart), icon: iconePoint(maps, ORANGE), zIndex: 400, title: 'Récupération' }) : null,
      arrivee: new maps.Marker({ map: carte.current, position: ll(arrivee), icon: iconePoint(maps, VERT), zIndex: 400, title: 'Livraison' }),
    }
    trace.current = { rendu, secours: null, origine, cle, ...reperes }

    const cadrer = (limites: any) => carte.current.fitBounds(limites, { top: 90, bottom: 340, left: 40, right: 40 })
    const tracerDroit = () => {
      const t = trace.current
      if (!t) return
      t.secours = new maps.Polyline({
        map: carte.current,
        path: points.map(ll),
        strokeOpacity: 0,
        icons: [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: 0.9, strokeColor: ORANGE, strokeWeight: 4, scale: 3 }, offset: '0', repeat: '14px' }],
      })
      const lim = new maps.LatLngBounds()
      points.forEach((p) => lim.extend(ll(p)))
      cadrer(lim)
      onItineraireRef.current?.(null)
    }

    if (points.length < 2) {
      tracerDroit()
      return
    }
    const premier = points[0]
    const dernier = points[points.length - 1]
    const etapes = points.slice(1, -1).map((p) => ({ location: ll(p), stopover: true }))
    new maps.DirectionsService().route(
      { origin: ll(premier), destination: ll(dernier), waypoints: etapes, travelMode: maps.TravelMode.DRIVING },
      (res: any, statut: string) => {
        if (!trace.current || trace.current.cle !== cle) return
        if (statut !== 'OK' || !res?.routes?.[0]) {
          tracerDroit()
          return
        }
        rendu.setDirections(res)
        const legs = res.routes[0].legs as any[]
        const metres = legs.reduce((s, l) => s + (l.distance?.value ?? 0), 0)
        const secondes = legs.reduce((s, l) => s + (l.duration?.value ?? 0), 0)
        onItineraireRef.current?.({ km: metres / 1000, minutes: Math.max(1, Math.round(secondes / 60)) })
        cadrer(res.routes[0].bounds)
      },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maps, cle, position])

  // La carte reste montée quand l'onglet est masqué : on la redessine quand elle réapparaît.
  useEffect(() => {
    if (!maps || !conteneur.current) return
    const o = new ResizeObserver(() => maps.event.trigger(carte.current, 'resize'))
    o.observe(conteneur.current)
    return () => o.disconnect()
  }, [maps])

  return (
    <div className="absolute inset-0 bg-[#e5e3df]">
      <div ref={conteneur} className="absolute inset-0" />
      {echec && (
        <p role="alert" className="absolute inset-x-6 top-20 rounded-xl bg-red-600/95 px-3 py-2 text-center text-xs font-medium text-white">
          La carte Google ne se charge pas. Vérifiez la connexion.
        </p>
      )}
    </div>
  )
}
