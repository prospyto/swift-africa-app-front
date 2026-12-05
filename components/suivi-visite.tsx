'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { suivreVisite } from '@/lib/suivi'

/** Compte la visite de l'application, sauf pour l'administration elle-même. */
export function SuiviVisite() {
  const chemin = usePathname()
  useEffect(() => {
    if (!chemin.startsWith('/gestion')) suivreVisite()
  }, [chemin])
  return null
}
