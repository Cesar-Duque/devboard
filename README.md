# DevBoard 2.0

[![Verify and publish demo](https://github.com/Cesar-Duque/devboard/actions/workflows/pages.yml/badge.svg)](https://github.com/Cesar-Duque/devboard/actions/workflows/pages.yml) · [MIT](LICENSE)

A single-board Kanban app for tracking software projects. Built with Next.js, TypeScript, PostgreSQL 16 and Docker Compose.

**[Try the interactive board](https://cesar-duque.github.io/devboard/)** · [Mobile preview](docs/mobile.png)

![DevBoard showing four workflow stages with sample tasks](docs/board.png)

## Uso rápido

Clique em **Nova tarefa**, defina a etapa, a prioridade, a categoria e o prazo. Clique no título para editar. Arraste os cartões ou use as setas para trocar de coluna. Solte um cartão sobre outro para posicioná-lo antes dele.

A demonstração começa com oito exemplos editáveis e salva o quadro neste navegador. Limpar os dados do site remove as tarefas. Em **Backup → Exportar JSON**, salve todas as tarefas, inclusive as ocultas pelos filtros.

### Novidades da versão 2.0

- **Backup → Importar JSON** aceita listas exportadas pela versão anterior e objetos com `version` e `tasks`. Arquivos de até 8 MiB são validados antes da confirmação. O limite é de 500 tarefas. A opção padrão mantém os cartões existentes e adiciona apenas IDs novos. Substituir troca o quadro inteiro, inclusive se o arquivo estiver vazio.
- **Selecionar → Editar seleção** altera etapa, prioridade, categoria ou prazo em conjunto. Marque cartões ou selecione todos os resultados visíveis. Mudar os filtros limpa a seleção. Os campos sem alteração preservam os valores individuais.
- **Desfazer** (Ctrl+Z) e **Refazer** (Ctrl+Shift+Z ou Ctrl+Y) funcionam fora dos campos de edição e também aceitam Cmd no Mac. Cada importação ou edição em lote ocupa um passo. O histórico guarda até 20 ações nesta aba e é descartado ao recarregar. O quadro salvo permanece.

### Backup format

Each task has a unique ID. Importing an API snapshot uses its tasks and keeps the current revision for concurrency checks. The browser demo and PostgreSQL build share the same validation and editing rules.

```json
[{"id":"demo-1","title":"Revisar alterações","description":"","status":"A fazer","priority":"Alta","tag":"Testes","due":""}]
```

## Storage modes

| Mode | Persistence | Scope |
| --- | --- | --- |
| GitHub Pages | Browser local storage | One browser profile and device |
| Docker Compose | PostgreSQL named volume | One shared board for the local installation |

The demo has no backend or account sync. It uses a dedicated local storage key on the GitHub Pages origin. Avoid confidential data. The local API has no user authentication and is bound to loopback in Compose. Add authentication and access controls before exposing it to a network.

## Local setup

Install Docker with Compose, then run:

```sh
git clone https://github.com/Cesar-Duque/devboard.git
cd devboard
docker compose up -d --build
```

Open [DevBoard locally](http://127.0.0.1:5191/). Stop with `docker compose stop` and resume with `docker compose start`. Use `BOARD_PORT` for a custom port. Set a URL-safe `BOARD_DB_PASSWORD` before first startup to replace the development password.

## API and consistency

- `GET /api/board` returns the current revision and tasks. It initializes sample tasks on first use.
- `PUT /api/board` accepts a JSON snapshot with the current version and the header `X-DevBoard: 1`. Invalid input returns 400. A stale update returns 409. Reload the board to see the latest revision.
- A conditional SQL update prevents stale writes. The browser demo checks the saved version before writing, but simultaneous writes across tabs are not atomic.
- The board supports 500 tasks. Search ignores accents and combines with priority and category filters. The progress indicator covers the full board.

## Development

Use Node.js 24 and `npm ci`. Run `npm test` for board rules and `npm run demo` for the static Pages build under `.demo/out`. For Next.js development set `DATABASE_URL` to a local PostgreSQL connection and run `npm run dev`.

The GitHub Actions workflow builds both modes and runs `node tests/api.mjs` against an isolated Docker installation to check persistence, validation and stale writes. Dependabot checks packages, actions and container images weekly.
