/**
 * Appelle `fn` toutes les `ms` millisecondes, mais seulement quand l'onglet est visible :
 * un onglet en arrière-plan ne charge plus le serveur. Au retour sur l'onglet, `fn` est rappelée tout de suite.
 * Renvoie la fonction d'arrêt (à retourner depuis un useEffect).
 */
export function repeterSiVisible(fn: () => void, ms: number): () => void {
  const tick = () => {
    if (document.visibilityState === 'visible') fn()
  }
  const id = setInterval(tick, ms)
  document.addEventListener('visibilitychange', tick)
  return () => {
    clearInterval(id)
    document.removeEventListener('visibilitychange', tick)
  }
}
