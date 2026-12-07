/* Verifica o funcionamento sem internet e o aviso de versão nova no build de produção.
 * Uso: sirva a pasta dist em uma subpasta (ex.: /folego/) e rode `node e2e/offline.cjs URL PASTA_DIST_SERVIDA`.
 */
const { chromium, devices } = require('playwright')
const fs = require('fs')
const path = require('path')

const URL = process.argv[2] || 'http://127.0.0.1:8765/folego/'
const SERVED = process.argv[3] // pasta servida, para simular uma publicação nova
let failures = 0
const ok = (c, m) => (c ? console.log('  ✓', m) : (failures++, console.log('  ✗', m)))

;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ ...devices['iPhone 13'] })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))

  console.log('\n[1] primeiro acesso, com internet')
  let loads = 0
  page.on('load', () => loads++)
  await page.goto(URL)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 10000 })
  ok(true, 'app guardado no aparelho (service worker ativo)')
  const cached = await page.evaluate(async () => {
    const keys = await caches.keys()
    const c = await caches.open(keys.find((k) => k.startsWith('folego-')))
    return (await c.keys()).length
  })
  ok(cached >= 10, `${cached} arquivos guardados`)
  await page.waitForTimeout(1000)
  ok(loads === 1, `primeiro acesso não recarrega a página sozinho (${loads} carregamento)`)

  console.log('\n[2] sem internet')
  await ctx.setOffline(true)
  await page.reload()
  await page.getByRole('heading', { name: 'Quanto tempo você tem?' }).waitFor({ timeout: 5000 })
  ok(true, 'recarregar sem internet abre o app')
  ok(await page.getByText('Sem internet: tudo continua funcionando').isVisible(), 'aviso discreto de "sem internet" aparece')
  const fontOk = await page.evaluate(async () => (await document.fonts.load('700 16px "Plus Jakarta Sans Variable"')).length > 0)
  ok(fontOk, 'fonte carrega sem internet')
  await page.screenshot({ path: path.join(process.env.SHOTS || '.', 'offline-inicio.png') })

  await page.getByRole('button', { name: /^5\s*min$/ }).click()
  await page.getByRole('button', { name: 'Começar' }).click()
  await page.getByRole('button', { name: /Iniciar treino/ }).click()
  await page.waitForSelector('[data-testid=timer]')
  const t1 = await page.locator('[data-testid=timer]').innerText()
  await page.waitForTimeout(2200)
  const t2 = await page.locator('[data-testid=timer]').innerText()
  ok(t1 !== t2, `treino roda sem internet (${t1} → ${t2})`)
  await page.getByRole('button', { name: 'Sair do treino' }).click()
  await page.getByRole('button', { name: 'Encerrar e ver resumo' }).click()
  await page.waitForSelector('[data-testid=sum-time]')
  const hist = await page.evaluate(() => JSON.parse(localStorage.getItem('folego.history.v1')).length)
  ok(hist === 1, 'resumo e histórico funcionam sem internet')

  const page2 = await ctx.newPage()
  await page2.goto(URL + '#/treinos')
  await page2.waitForSelector('.wcard', { timeout: 5000 })
  ok((await page2.locator('.wcard').count()) === 12, 'abrir o app do zero, já sem internet, direto na biblioteca')
  await page2.goto(URL + '#/progresso')
  ok(await page2.getByTestId('offline-ready').isVisible(), 'Progresso informa que o app funciona sem internet')
  await page2.close()

  if (SERVED) {
    console.log('\n[3] versão nova publicada')
    await ctx.setOffline(false)
    const sw = path.join(SERVED, 'sw.js')
    fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace(/const VERSION = '([^']+)'/, "const VERSION = '$1-novo'"))
    await page.goto(URL + '#/')
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update())
    await page.locator('.update-banner').waitFor({ timeout: 10000 })
    ok(true, 'aparece "Nova versão disponível"')
    // O aviso fica no topo e não bloqueia os botões principais.
    await page.getByRole('button', { name: /^10\s*min$/ }).click()
    await page.getByRole('button', { name: 'Começar' }).click()
    await page.getByRole('button', { name: /Iniciar treino/ }).click({ trial: false })
    await page.waitForSelector('[data-testid=timer]')
    ok((await page.locator('.update-banner').count()) === 0, 'durante o treino, o aviso some')
    await page.getByRole('button', { name: 'Sair do treino' }).click()
    await page.getByRole('button', { name: 'Descartar sem registrar' }).click()
    await page.locator('.update-banner').waitFor({ timeout: 5000 })
    ok(true, 'ao sair do treino, o aviso volta')
    await page.waitForTimeout(600); await page.screenshot({ path: path.join(process.env.SHOTS || '.', 'offline-atualizar.png') })
    await Promise.all([page.waitForEvent('load'), page.getByRole('button', { name: 'Atualizar' }).click()])
    await page.getByRole('heading', { name: 'Quanto tempo você tem?' }).waitFor()
    const ver = await page.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith('folego-')))
    ok(ver.length === 1 && ver[0].endsWith('-novo'), `atualizou e limpou a versão antiga (${ver.join(', ')})`)
    ok((await page.locator('.update-banner').count()) === 0, 'aviso some após atualizar')
    ok((await page.evaluate(() => JSON.parse(localStorage.getItem('folego.history.v1')).length)) === 1, 'histórico preservado na atualização')
  }

  ok(errors.length === 0, `sem erros de página ${errors.length ? JSON.stringify(errors) : ''}`)
  await browser.close()
  console.log(failures ? `\n${failures} falha(s)` : '\nTudo certo.')
  process.exit(failures ? 1 : 0)
})()
