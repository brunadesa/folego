import { useEffect } from 'react'
import { Icon } from './components/Icon'
import { BottomNav } from './components/ui'
import { applyUpdate, useUpdateAvailable } from './lib/pwa'
import { Builder } from './screens/Builder'
import { Home } from './screens/Home'
import { Library } from './screens/Library'
import { Player } from './screens/Player'
import { Preview } from './screens/Preview'
import { Progress } from './screens/Progress'
import { Summary } from './screens/Summary'
import { StoreProvider, useRoute } from './store'

function UpdateBanner() {
  return (
    <div className="update-banner" role="status">
      <span>
        <strong>Nova versão disponível</strong>
        <small>Seu histórico e favoritos continuam.</small>
      </span>
      <button type="button" className="btn btn-primary sm" onClick={applyUpdate}>
        <Icon name="repeat" size={16} /> Atualizar
      </button>
    </div>
  )
}

function Router() {
  const route = useRoute()
  const update = useUpdateAvailable()
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [route])

  let screen
  let nav = true
  if (route === '/agora') {
    screen = <Player />
    nav = false
  } else if (route === '/resumo') {
    screen = <Summary />
    nav = false
  } else if (route.startsWith('/treino/')) {
    const id = decodeURIComponent(route.slice('/treino/'.length))
    screen = <Preview key={id} id={id} />
  } else if (route === '/treinos') screen = <Library />
  else if (route.startsWith('/criar')) {
    const id = route.split('/')[2]
    screen = <Builder key={id ?? 'novo'} editId={id} />
  } else if (route === '/progresso') screen = <Progress />
  else screen = <Home />

  return (
    <div className={`app ${nav ? 'has-nav' : ''}`}>
      <div className="route" key={route}>
        {screen}
      </div>
      {/* Nunca no meio do treino: o aviso aparece quando a pessoa sai do player. */}
      {update && route !== '/agora' && <UpdateBanner />}
      {nav && <BottomNav route={route} />}
    </div>
  )
}

export default function App() {
  return (
    <StoreProvider>
      <Router />
    </StoreProvider>
  )
}
