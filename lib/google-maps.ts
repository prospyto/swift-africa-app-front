/* eslint-disable @typescript-eslint/no-explicit-any */
// Chargement unique de l'API Google Maps (JavaScript). La clé est publique par nature :
// on la restreint dans la console Google aux domaines de l'application.

export const CLE_GOOGLE_MAPS = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY || ''

let promesse: Promise<any> | null = null

export function chargerGoogleMaps(): Promise<any> {
  if (typeof window === 'undefined') return Promise.reject(new Error('serveur'))
  const w = window as any
  if (w.google?.maps?.DirectionsService) return Promise.resolve(w.google.maps)
  if (promesse) return promesse
  promesse = new Promise((resolve, reject) => {
    w.__saGoogleMapsPret = () => resolve(w.google.maps)
    const s = document.createElement('script')
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(CLE_GOOGLE_MAPS)}&v=weekly&language=fr&region=BJ&callback=__saGoogleMapsPret`
    s.async = true
    s.onerror = () => {
      promesse = null
      reject(new Error('Google Maps indisponible'))
    }
    document.head.appendChild(s)
  })
  return promesse
}
