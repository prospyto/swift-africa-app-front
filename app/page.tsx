import { AppProvider } from '@/lib/store'
import { AppShell } from '@/components/app-shell'

/** L'entrée du site est la marketplace. La présentation du service est sur /a-propos. */
export default function Page() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  )
}
