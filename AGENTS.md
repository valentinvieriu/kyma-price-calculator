# AGENTS.md

Guide for AI coding agents and contributors working on the **Kyma Cost Estimator**, a static React app that estimates the cost of the Kyma runtime on SAP platform, in Capacity Units (CU) and currency.

## Read First

| Document                                                       | Read it when                                                                     |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| [PRD.md](PRD.md)                                               | You need the problem, the modes, the personas or the user journeys               |
| [DESIGN.md](DESIGN.md)                                         | You touch any UI: SAP Fiori patterns, tokens, components, wording, accessibility |
| [docs/pricing-explained.md](docs/pricing-explained.md)         | You change how a price is calculated                                             |
| [docs/pricing-discrepancies.md](docs/pricing-discrepancies.md) | You find a difference between the calculator and SAP documentation               |
| [docs/guided-links.md](docs/guided-links.md)                   | You change the Guided `#mode=simple&guide=` link contract                        |
| [docs/explain-links.md](docs/explain-links.md)                 | You change the Explain `#mode=explain&config=` / `&usage=` link contract         |
| [CONTRIBUTING.md](CONTRIBUTING.md)                             | Before opening a pull request                                                    |

## Commands

| Task                 | Command                                        |
| -------------------- | ---------------------------------------------- |
| Dev server           | `npm run dev`                                  |
| Preview a build      | `npm run build && npm run preview` (port 3000) |
| Unit tests (Vitest)  | `npm test`                                     |
| Type check           | `npm run typecheck`                            |
| Lint / format        | `npm run lint` · `npm run fmt`                 |
| All checks           | `npm run check`                                |
| End-to-end (Cypress) | `cd tests && npm test`                         |

Run the narrowest check that covers your change; run `npm run check` and `npm run typecheck` before finishing.

## Architecture

- **Modes** (`src/modes/`): Guided (`simple`), Advanced (`advanced`), Explain and Explain Examples (`explain`). See [PRD.md §3](PRD.md#3-application-modes).
- **One pricing core.** Prices live in `src/config.json`; all modes calculate through `src/calculatorFunctions` and `src/state/breakdown`. Never duplicate a price or formula in a mode.
- **State is the URL.** State is held in jotai atoms (`src/state/`) and synced to the URL hash (`urlState.ts`, `urlSync.ts`). There is no backend, account or storage; a link reproduces the page.
- **Link contracts are public.** `guide`, `config` and `usage` hashes are consumed by other tools. Keep them backward compatible, version them, and refuse invalid input with a reason rather than repairing it silently. Update the matching `docs/*-links.md`.

## UI Rules (summary of [DESIGN.md](DESIGN.md))

- Use **UI5 Web Components for React** in the **SAP Horizon** theme; reach for an existing component or shared pattern (`Section`, `HeaderKpi`, `HelpLink`, `CopyLinkButton`, `Snackbar`, `LegalDisclaimer`) before writing custom markup.
- Style with **SAP theming parameters** (`--sap*`) and app tokens (`--kpc-*` in `src/components/common/tokens.css`). No hard-coded colours, fonts or radii.
- One `Emphasized` button per area; one `h1` per page.
- Scroll through `utils/pageScroller` / `utils/scrollTo`, never `window`.
- Title Case for titles and buttons; sentence case for descriptions and messages. Format numbers with `utils/format.ts`.
- Every new control needs an accessible name; every chart a text equivalent.

## Code Conventions

- TypeScript, React 19 function components, jotai for state.
- Co-locate tests as `*.test.ts(x)` next to the code. Add tests for behaviour you introduce or fix, especially pricing and link parsing.
- Comments explain _why_, often citing the Fiori or pricing rule they follow. Keep that style; don't comment the obvious.
- Keep changes surgical; update PRD.md or DESIGN.md when you change a mode, a journey or a design pattern.
