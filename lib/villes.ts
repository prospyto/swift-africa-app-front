/** Villes proposées pour la livraison (une seule liste pour toute l'application). */
export const VILLES = [
  'Cotonou',
  'Porto-Novo',
  'Abomey-Calavi',
  'Parakou',
  'Dakar',
  'Abidjan',
  'Bamako',
  'Niamey',
  'Lomé',
]

/** Clé stable d'une boutique, utilisée pour grouper le panier et passer une commande par boutique. */
export function cleBoutique(p: { vendeur_id?: number | null; vendeur: string }): string {
  return String(p.vendeur_id ?? p.vendeur)
}
