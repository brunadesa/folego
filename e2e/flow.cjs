/* Verificação ponta a ponta do Fôlego.
 * Uso: com o servidor rodando (npm run dev), `node e2e/flow.cjs [url]`.
 * O relógio do navegador é controlado pelo Playwright para testar o timer sem esperar de verdade.
 */
const { chromium, devices } = require('playwright')
const path = require('path')
const fs = require('fs')

const BASE = process.argv[2] || 'http://127.0.0.1:5173/'
const SHOTS = process.env.SHOTS || path.join(__dirname, 'shots')
fs.mkdirSync(SHOTS, { recursive: true })

let failures = 0
const ok = (cond, msg) => {
  if (cond) console.log('  ✓', msg)
  else {
    failures++
    console.log('  ✗', msg)
  }
}
const text = (page, sel) => page.locator(sel).first().innerText()

async function mobileFlow(browser) {
  console.log('\n[celular] fluxo completo: escolher, iniciar, pausar, voltar à aba, concluir')
  const ctx = await browser.newContext({ ...devices['iPhone 13'] })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.clock.install({ time: new Date('2026-12-09T08:00:00') }) // quarta-feira
  await page.goto(BASE)
  await page.clock.pauseAt(new Date('2026-12-09T08:00:10')) // a partir daqui o tempo só anda quando o teste manda
  await page.screenshot({ path: `${SHOTS}/m1-inicio.png` })

  await page.getByRole('button', { name: /^5\s*min$/ }).click()
  await page.getByRole('button', { name: 'Começar' }).waitFor()
  const title = await text(page, '.sugg-card h2')
  ok(title === 'HIIT Express', `sugestão para 5 min: ${title}`)
  await page.screenshot({ path: `${SHOTS}/m2-sugestao.png` })

  // "Hoje sem saltos" troca a sugestão por uma sem saltos
  await page.getByRole('button', { name: 'Hoje sem saltos' }).click()
  ok((await page.locator('.sugg-card .badge').innerText()).includes('Sem saltos'), 'filtro "Hoje sem saltos" sugere treino sem saltos')
  await page.getByRole('button', { name: 'Hoje sem saltos' }).click()

  await page.getByRole('button', { name: 'Começar' }).click()
  await page.waitForSelector('[data-testid=preview-total]')
  ok((await text(page, '[data-testid=preview-total]')) === '5:00', 'pré-visualização anuncia 5:00 (calculado pelos intervalos)')
  ok((await page.locator('.calc-note').innerText()).includes('Aquecimento 50 s + bloco principal 3 min 50 s + volta à calma 20 s'), 'decomposição da duração aparece')

  // Troca de movimento: escalador -> escalador lento (mesma família)
  await page.getByRole('button', { name: 'Trocar Escalador' }).click()
  await page.screenshot({ path: `${SHOTS}/m3-troca.png` })
  await page.getByRole('dialog').getByRole('button', { name: /Escalador lento/ }).click()
  ok((await page.locator('.ex-row.swapped').count()) === 1, 'movimento trocado aparece marcado')
  ok((await text(page, '[data-testid=preview-total]')) === '5:00', 'duração se mantém após a troca')
  await page.screenshot({ path: `${SHOTS}/m4-preview.png`, fullPage: true })

  await page.getByRole('button', { name: /Iniciar treino/ }).click()
  await page.waitForSelector('[data-testid=timer]')
  ok(/aquecimento/i.test(await text(page, '[data-testid=phase-label]')), 'começa no aquecimento')
  ok((await text(page, '[data-testid=timer]')) === '0:30', 'timer mostra 0:30')
  await page.screenshot({ path: `${SHOTS}/m5-aquecimento.png` })

  await page.clock.runFor(10_200) // +200 ms: o display redesenha a cada ~100 ms
  ok((await text(page, '[data-testid=timer]')) === '0:20', `após 10 s: 0:20 (${await text(page, '[data-testid=timer]')})`)
  await page.clock.runFor(20_100)
  ok((await text(page, '[data-testid=interval-pos]')) === '2', 'transição automática para o intervalo 2')
  ok((await text(page, '[data-testid=timer]')) === '0:20', 'novo intervalo com 0:20')
  await page.clock.runFor(20_000)
  ok(/exercício/i.test(await text(page, '[data-testid=phase-label]')), 'entra na fase de exercício')
  ok((await text(page, '[data-testid=exercise-name]')) === 'Polichinelo', 'exercício atual: Polichinelo')
  ok((await text(page, '[data-testid=next-name]')) === 'Agachamento com salto', 'próximo: Agachamento com salto')
  await page.screenshot({ path: `${SHOTS}/m6-exercicio.png` })

  // Pausa preserva o restante
  await page.clock.runFor(5_000)
  await page.getByTestId('toggle').click()
  const pausedAt = await text(page, '[data-testid=timer]')
  await page.clock.runFor(60_000)
  ok((await text(page, '[data-testid=timer]')) === pausedAt, `pausado por 60 s, segue em ${pausedAt}`)
  ok(await page.getByText('Pausado').isVisible(), 'estado "Pausado" visível em texto')
  await page.screenshot({ path: `${SHOTS}/m7-pausado.png` })
  await page.getByTestId('toggle').click()
  await page.clock.runFor(15_100)
  ok(/descanso/i.test(await text(page, '[data-testid=phase-label]')), 'após retomar, o restante se cumpre e vem o descanso')
  ok((await text(page, '[data-testid=exercise-name]')) === 'Agachamento com salto', 'descanso mostra o próximo exercício')
  await page.screenshot({ path: `${SHOTS}/m8-descanso.png` })

  // Reiniciar intervalo e avançar
  await page.clock.runFor(4_000)
  await page.getByRole('button', { name: 'Reiniciar intervalo' }).click()
  ok((await text(page, '[data-testid=timer]')) === '0:10', `reiniciar volta o descanso para 0:10 (${await text(page, '[data-testid=timer]')})`)
  const before = Number(await text(page, '[data-testid=interval-pos]'))
  await page.getByRole('button', { name: 'Avançar para o próximo intervalo' }).click()
  ok(Number(await text(page, '[data-testid=interval-pos]')) === before + 1, 'avançar pula para o próximo intervalo')

  // Segundo plano: o relógio anda sem disparar timers (como em aba oculta / tela bloqueada)
  const pos = Number(await text(page, '[data-testid=interval-pos]')) // 5: trabalho agachamento c/ salto, 20 s
  const now = await page.evaluate(() => Date.now())
  await page.clock.setSystemTime(now + 20_000 + 10_000 + 7_000) // termina trabalho e descanso, 7 s no escalador lento
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await page.clock.runFor(150)
  ok(Number(await text(page, '[data-testid=interval-pos]')) === pos + 2, `ao voltar à aba: intervalo ${pos + 2}`)
  ok((await text(page, '[data-testid=exercise-name]')) === 'Escalador lento', 'exercício trocado é o que roda no treino')
  ok((await text(page, '[data-testid=timer]')) === '0:13', `tempo recuperado corretamente: ${await text(page, '[data-testid=timer]')}`)

  // Até o fim
  await page.clock.runFor(400_000)
  await page.waitForSelector('[data-testid=sum-time]')
  await page.screenshot({ path: `${SHOTS}/m9-resumo.png` })
  const sumTime = await text(page, '[data-testid=sum-time]')
  const sumInt = await text(page, '[data-testid=sum-intervals]')
  ok(/Treino concluído/i.test(await page.locator('.summary-hero').innerText()), 'resumo de conclusão')
  console.log(`    tempo realizado ${sumTime} · intervalos ${sumInt.replace(/\s/g, '')}`)
  ok(sumInt.replace(/\s/g, '') === '17/18', '17 de 18 intervalos concluídos (1 pulado com "Avançar")')
  const hist = await page.evaluate(() => JSON.parse(localStorage.getItem('folego.history.v1')))
  ok(hist.length === 1, 'histórico registrou 1 conclusão')
  const h0 = hist[0]
  const fmt = (x) => `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`
  ok(fmt(h0.activeSeconds) === sumTime && h0.skippedIntervals === 1 && h0.completed === true, `registro bate com o resumo (ativo ${h0.activeSeconds}s, planejado ${h0.plannedSeconds}s)`)
  // Esperado: 300 s planejados + ~4 s refeitos no descanso reiniciado − 10 s do descanso pulado; pausas não contam.
  ok(h0.activeSeconds === 294, 'tempo realizado = 300 s + 4,1 s refeitos (reinício) − 10 s do descanso pulado; pausa de 60 s não conta')

  // Persistência e registro único após recarregar
  await page.reload()
  await page.waitForSelector('[data-testid=sum-time]')
  await page.goto(BASE + '#/')
  await page.waitForSelector('[data-testid=week-completed]')
  const hist2 = await page.evaluate(() => JSON.parse(localStorage.getItem('folego.history.v1')))
  ok(hist2.length === 1, 'após recarregar, continua 1 registro (sem duplicar)')
  ok((await text(page, '[data-testid=week-completed]')) === '1', 'semana: 1 treino concluído')
  ok((await text(page, '[data-testid=week-minutes]')) === '5', 'semana: 5 minutos acumulados')
  ok(await page.getByText('Repetir último treino').isVisible(), 'atalho "Repetir último treino" aparece')
  await page.screenshot({ path: `${SHOTS}/m10-inicio-com-historico.png`, fullPage: true })

  await page.getByText('Repetir último treino').click()
  ok((await page.locator('.ex-row', { hasText: 'Escalador lento' }).count()) === 1, 'repetir último mantém a troca feita')

  // Recarga no meio do treino: retoma no ponto certo
  await page.getByRole('button', { name: /Iniciar treino/ }).click()
  await page.clock.runFor(12_000)
  await page.reload()
  await page.waitForSelector('[data-testid=timer]')
  await page.clock.runFor(200)
  ok((await text(page, '[data-testid=timer]')) === '0:18', `recarregar no meio do treino retoma com 0:18 (${await text(page, '[data-testid=timer]')})`)
  await page.getByRole('button', { name: 'Sair do treino' }).click()
  await page.getByRole('button', { name: 'Descartar sem registrar' }).click()
  const hist3 = await page.evaluate(() => JSON.parse(localStorage.getItem('folego.history.v1')))
  ok(hist3.length === 1, 'descartar não registra')

  ok(errors.length === 0, `sem erros no console ${errors.length ? JSON.stringify(errors) : ''}`)
  await ctx.close()
}

async function desktopFlow(browser) {
  console.log('\n[desktop] biblioteca, filtros, favoritos, criador')
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(BASE + '#/treinos')
  await page.waitForSelector('.wcard')
  ok((await page.locator('.wcard').count()) === 12, 'biblioteca com 12 treinos')
  await page.screenshot({ path: `${SHOTS}/d1-biblioteca.png` })

  await page.getByRole('group', { name: 'Duração' }).getByRole('button', { name: '10 min' }).click()
  ok((await page.locator('.wcard').count()) === 3, 'filtro 10 min: 3 treinos')
  await page.getByRole('button', { name: 'Só sem saltos' }).click()
  ok((await page.locator('.wcard').count()) === 2, '10 min + sem saltos: 2 treinos')
  const times = await page.locator('.wcard .time strong').allInnerTexts()
  ok(times.every((t) => t === '10:00'), `cartões mostram tempo total ${times.join(', ')}`)
  await page.getByRole('button', { name: 'Limpar filtros' }).first().click()
  await page.getByRole('group', { name: 'Modalidade' }).getByRole('button', { name: 'Mobilidade' }).click()
  ok((await page.locator('.wcard').count()) === 2, 'modalidade Mobilidade: 2 treinos')
  await page.getByRole('group', { name: 'Intensidade' }).getByRole('button', { name: 'Alta' }).click()
  ok((await page.locator('.wcard').count()) === 0, 'mobilidade + alta: estado vazio')
  await page.getByRole('button', { name: 'Limpar filtros' }).first().click()

  await page.getByRole('button', { name: 'Favoritar Cardio silencioso' }).click()
  await page.getByRole('button', { name: 'Favoritos', exact: true }).click()
  ok((await page.locator('.wcard').count()) === 1, 'filtro de favoritos mostra 1')
  await page.getByRole('button', { name: 'Favoritos', exact: true }).click()

  // Criador
  await page.getByRole('link', { name: 'Criar' }).click()
  await page.getByRole('button', { name: 'Salvar' }).click()
  ok(await page.getByText('Dê um nome ao treino.').isVisible(), 'validação de nome')
  await page.getByLabel('Nome do treino').fill('Pernas rápidas')
  await page.getByRole('button', { name: 'Adicionar' }).click()
  for (const n of ['Agachamento livre', 'Afundo reverso', 'Ponte de glúteo']) {
    await page.getByRole('dialog').getByRole('button', { name: new RegExp(`^${n}`) }).click()
  }
  await page.getByRole('button', { name: /Pronto · 3/ }).click()
  await page.getByRole('button', { name: 'Aumentar Tempo ativo' }).click() // 35
  await page.getByRole('button', { name: 'Aumentar Rodadas' }).click() // 3
  // 60 aquec + 3×3×35 + (3×2)×15 + 2×30 + 60 volta = 60+315+90+60+60 = 585
  ok((await text(page, '[data-testid=builder-total]')) === '9:45', `duração final mostrada antes de salvar: ${await text(page, '[data-testid=builder-total]')}`)
  await page.screenshot({ path: `${SHOTS}/d2-criador.png`, fullPage: true })
  await page.getByRole('button', { name: 'Salvar' }).click()
  await page.waitForSelector('[data-testid=preview-total]')
  ok((await text(page, '[data-testid=preview-total]')) === '9:45', 'treino salvo abre com a mesma duração')
  await page.goto(BASE + '#/treinos')
  await page.waitForSelector('.wcard')
  ok((await page.locator('.wcard', { hasText: 'Pernas rápidas' }).count()) === 1, 'treino personalizado aparece na biblioteca')
  await page.reload()
  await page.waitForSelector('.wcard')
  ok((await page.locator('.wcard', { hasText: 'Pernas rápidas' }).count()) === 1, 'treino personalizado persiste após recarregar')
  ok((await page.getByRole('button', { name: 'Remover Cardio silencioso dos favoritos' }).count()) === 1, 'favorito persiste após recarregar')

  await page.goto(BASE + '#/')
  await page.getByRole('button', { name: /^15\s*min$/ }).click()
  await page.waitForSelector('.sugg-card')
  await page.screenshot({ path: `${SHOTS}/d3-inicio.png` })

  await page.getByRole('button', { name: 'Começar' }).click()
  await page.getByRole('button', { name: /Iniciar treino/ }).click()
  await page.waitForSelector('[data-testid=timer]')
  await page.screenshot({ path: `${SHOTS}/d4-player.png` })
  await page.goto(BASE + '#/progresso')
  await page.screenshot({ path: `${SHOTS}/d5-progresso.png`, fullPage: true })

  ok(errors.length === 0, `sem erros no console ${errors.length ? JSON.stringify(errors) : ''}`)
  await ctx.close()
}

async function reducedMotion(browser) {
  console.log('\n[acessibilidade] movimento reduzido')
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 390, height: 800 } })
  const page = await ctx.newPage()
  await page.goto(BASE)
  const dur = await page.evaluate(() => getComputedStyle(document.querySelector('.route')).animationDuration)
  ok(parseFloat(dur) < 0.01, `animações desligadas (${dur})`)
  await ctx.close()
}

;(async () => {
  const browser = await chromium.launch()
  try {
    await mobileFlow(browser)
    await desktopFlow(browser)
    await reducedMotion(browser)
  } finally {
    await browser.close()
  }
  console.log(failures ? `\n${failures} falha(s)` : '\nTudo certo.')
  process.exit(failures ? 1 : 0)
})()
