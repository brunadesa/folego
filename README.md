# Fôlego · treinos rápidos

App web (React + TypeScript + Vite) para treinos em casa de 5, 10, 15 ou 20 minutos, sem equipamento e sem cadastro.

## Executar

```bash
npm install
npm run dev
```

Abra `http://localhost:5173`. Para testar no celular, use o endereço "Network" que o Vite mostra (celular e computador na mesma rede Wi‑Fi).

```bash
npm run build && npm run preview   # versão de produção
npm test                           # testes de lógica (durações, timer, histórico)
npm run e2e                        # fluxo completo no navegador (precisa do `npm run dev` rodando)
```

Teste sem internet (build de produção servido numa subpasta):

```bash
npm run build && mkdir -p /tmp/site && cp -r dist /tmp/site/folego
(cd /tmp/site && python3 -m http.server 8765) &
node e2e/offline.cjs http://127.0.0.1:8765/folego/ /tmp/site/folego
```

## Estrutura

- `src/data/` — catálogo de exercícios (com passo a passo e versão mais fácil) e 12 treinos.
- `src/lib/timeline.ts` — monta a sequência real de intervalos; a duração anunciada sai daqui.
- `src/lib/session.ts` — motor do treino, baseado no relógio (sobrevive a troca de aba, tela bloqueada e recarga).
- `src/lib/storage.ts` — histórico, favoritos, treinos próprios e preferências no `localStorage`.
- `src/sw-template.js` + plugin em `vite.config.ts` — service worker gerado no build: guarda o app no aparelho no primeiro acesso para funcionar sem internet, e avisa quando há versão nova.
- `src/screens/` — Início, Treinos, Pré-visualização, Player, Resumo, Criar e Progresso.

## Publicação (GitHub Pages)

A cada envio para `main`, o workflow `.github/workflows/deploy.yml` roda os testes, gera o build e publica em `https://brunadesa.github.io/folego/`. Ativação única: **Settings → Pages → Source: GitHub Actions**.
