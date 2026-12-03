'use client'

import { useEffect, useRef } from 'react'
import L from 'leaflet'

export interface PinMission {
  id: number
  latitude: number
  longitude: number
  prix: number
  choisie: boolean
}

export interface Point {
  latitude: number
  longitude: number
}

/** Trajet à montrer : (position du livreur →) récupération → livraison. `cle` change quand le trajet change. */
export interface Itineraire {
  cle: string
  depart: Point | null
  arrivee: Point
  avecPosition: boolean
}

export interface ResumeItineraire {
  km: number
  minutes: number
}

export interface PropsCarte {
  position: Point | null
  pins: PinMission[]
  itineraire: Itineraire | null
  onChoisir: (id: number) => void
  /** déclenche un recentrage sur le livreur (valeur qui change à chaque demande) */
  recentrer: number
  onItineraire?: (r: ResumeItineraire | null) => void
}

type Props = PropsCarte

function distanceM(a: Point, b: Point) {
  const R = 6371000
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.latitude * Math.PI) / 180) * Math.cos((b.latitude * Math.PI) / 180) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

const CENTRE_DEFAUT: [number, number] = [6.3703, 2.3912] // Cotonou

function iconeLivreur() {
  return L.divIcon({
    className: '',
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    html: `<span style="position:relative;display:block;width:28px;height:28px">
      <span style="position:absolute;inset:0;border-radius:9999px;background:rgba(59,130,246,.35);animation:sa-pulse 1.8s ease-out infinite"></span>
      <span style="position:absolute;inset:7px;border-radius:9999px;background:#3b82f6;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.5)"></span>
    </span>`,
  })
}

function iconePrix(prix: number, choisie: boolean) {
  const fond = choisie ? '#ff6b00' : '#ffffff'
  const texte = choisie ? '#ffffff' : '#111827'
  const label = `${Math.round(prix).toLocaleString('fr-FR')} F`
  return L.divIcon({
    className: '',
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    html: `<span style="position:absolute;transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center">
      <span style="background:${fond};color:${texte};font:700 13px/1 system-ui,sans-serif;padding:7px 11px;border-radius:9999px;box-shadow:0 4px 14px rgba(0,0,0,.45);white-space:nowrap;${choisie ? 'transform:scale(1.12)' : ''}">${label}</span>
      <span style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:7px solid ${fond};margin-top:-1px"></span>
    </span>`,
  })
}

function iconePoint(couleur: string) {
  return L.divIcon({
    className: '',
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    html: `<span style="display:block;width:18px;height:18px;border-radius:9999px;background:${couleur};border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.5)"></span>`,
  })
}

export default function CourierMap({ position, pins, itineraire: trajet, onChoisir, recentrer, onItineraire }: Props) {
  const conteneur = useRef<HTMLDivElement | null>(null)
  const carte = useRef<L.Map | null>(null)
  const couche = useRef<L.LayerGroup | null>(null)
  const marqueurLivreur = useRef<L.Marker | null>(null)
  const premierCentrage = useRef(true)
  const onItineraireRef = useRef(onItineraire)
  onItineraireRef.current = onItineraire
  const trace = useRef<{ cle: string; origine: Point | null; couche: L.LayerGroup; stop: AbortController } | null>(null)
  const onChoisirRef = useRef(onChoisir)
  onChoisirRef.current = onChoisir

  // Initialisation
  useEffect(() => {
    if (!conteneur.current) return
    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link')
      link.id = 'leaflet-css'
      link.rel = 'stylesheet'
      link.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'
      document.head.appendChild(link)
    }
    if (!document.getElementById('sa-pulse-css')) {
      const style = document.createElement('style')
      style.id = 'sa-pulse-css'
      style.textContent = '@keyframes sa-pulse{0%{transform:scale(.5);opacity:.9}100%{transform:scale(1.6);opacity:0}}'
      document.head.appendChild(style)
    }

    const map = L.map(conteneur.current, { center: CENTRE_DEFAUT, zoom: 13, zoomControl: false, attributionControl: false })
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      subdomains: 'abcd',
      maxZoom: 19,
    }).addTo(map)
    L.control.attribution({ prefix: false, position: 'bottomleft' }).addAttribution('© OpenStreetMap © CARTO · Itinéraires OSRM').addTo(map)
    couche.current = L.layerGroup().addTo(map)
    carte.current = map

    // La carte reste montée quand l'onglet est masqué : on recalcule sa taille quand elle réapparaît.
    const observateur = new ResizeObserver(() => map.invalidateSize())
    observateur.observe(conteneur.current)

    return () => {
      observateur.disconnect()
      map.remove()
      carte.current = null
      couche.current = null
      marqueurLivreur.current = null
    }
  }, [])

  // Position du livreur
  useEffect(() => {
    const map = carte.current
    if (!map || !position) return
    const ll: L.LatLngExpression = [position.latitude, position.longitude]
    if (!marqueurLivreur.current) {
      marqueurLivreur.current = L.marker(ll, { icon: iconeLivreur(), zIndexOffset: 1000, interactive: false }).addTo(map)
    } else {
      marqueurLivreur.current.setLatLng(ll)
    }
    if (premierCentrage.current) {
      premierCentrage.current = false
      map.setView(ll, 14)
    }
  }, [position])

  // Recentrage demandé
  useEffect(() => {
    if (!recentrer || !carte.current || !position) return
    carte.current.flyTo([position.latitude, position.longitude], 15, { duration: 0.6 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recentrer])

  // Missions à prendre et trajet en cours
  useEffect(() => {
    const map = carte.current
    const groupe = couche.current
    if (!map || !groupe) return
    groupe.clearLayers()

    for (const p of pins) {
      L.marker([p.latitude, p.longitude], { icon: iconePrix(p.prix, p.choisie), zIndexOffset: p.choisie ? 500 : 0 })
        .on('click', () => onChoisirRef.current(p.id))
        .addTo(groupe)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pins])

  // Itinéraire par la route (service OSRM gratuit, sans clé) ; ligne droite si le service ne répond pas.
  const cle = trajet?.cle ?? ''
  useEffect(() => {
    const map = carte.current
    if (!map) return
    const effacer = () => {
      if (!trace.current) return
      trace.current.stop.abort()
      trace.current.couche.remove()
      trace.current = null
    }
    if (!trajet) {
      effacer()
      onItineraireRef.current?.(null)
      return
    }
    const origine = trajet.avecPosition ? position : null
    const courant = trace.current
    if (courant && courant.cle === cle) {
      const bouge = origine ? (courant.origine ? distanceM(origine, courant.origine) > 400 : true) : false
      if (!bouge) return
    }
    effacer()

    const points: Point[] = [...(origine ? [origine] : []), ...(trajet.depart ? [trajet.depart] : []), trajet.arrivee]
    const couche = L.layerGroup().addTo(map)
    const stop = new AbortController()
    trace.current = { cle, origine, couche, stop }
    if (trajet.depart) L.marker([trajet.depart.latitude, trajet.depart.longitude], { icon: iconePoint('#ff6b00'), interactive: false }).addTo(couche)
    L.marker([trajet.arrivee.latitude, trajet.arrivee.longitude], { icon: iconePoint('#0f9668'), interactive: false }).addTo(couche)

    const cadrer = (pts: L.LatLngExpression[]) =>
      map.fitBounds(L.latLngBounds(pts), { paddingTopLeft: [40, 90], paddingBottomRight: [40, 340], maxZoom: 16 })
    const droit = () => {
      const pts: L.LatLngExpression[] = points.map((p) => [p.latitude, p.longitude])
      L.polyline(pts, { color: '#ff6b00', weight: 4, opacity: 0.85, dashArray: '2 8', lineCap: 'round' }).addTo(couche)
      cadrer(pts)
      onItineraireRef.current?.(null)
    }

    const chemin = points.map((p) => `${p.longitude},${p.latitude}`).join(';')
    fetch(`https://router.project-osrm.org/route/v1/driving/${chemin}?overview=full&geometries=geojson`, { signal: stop.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('osrm'))))
      .then((d) => {
        const route = d?.routes?.[0]
        if (!route) throw new Error('aucune route')
        const pts: L.LatLngExpression[] = route.geometry.coordinates.map((c: [number, number]) => [c[1], c[0]])
        L.polyline(pts, { color: '#ffffff', weight: 9, opacity: 0.9, lineCap: 'round', lineJoin: 'round' }).addTo(couche)
        L.polyline(pts, { color: '#ff6b00', weight: 5, opacity: 1, lineCap: 'round', lineJoin: 'round' }).addTo(couche)
        cadrer(pts)
        onItineraireRef.current?.({ km: route.distance / 1000, minutes: Math.max(1, Math.round(route.duration / 60)) })
      })
      .catch((e) => {
        if (e?.name !== 'AbortError') droit()
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle, position])

  return <div ref={conteneur} className="absolute inset-0 bg-[#e5e3df]" />
}
