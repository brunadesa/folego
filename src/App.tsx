import { useEffect } from 'react'
import { BottomNav } from './components/ui'
import { Builder } from './screens/Builder'
import { Home } from './screens/Home'
import { Library } from './screens/Library'
import { Player } from './screens/Player'
import { Preview } from './screens/Preview'
import { Progress } from './screens/Progress'
import { Summary } from './screens/Summary'
import { StoreProvider, useRoute } from './store'

function Router() {
  const route = useRoute()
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
