import type { Metadata } from 'next'
import { GestionPage } from '@/components/gestion-page'

export const metadata: Metadata = {
  title: 'Administration — Swift Africa',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <GestionPage />
}
