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

| Task                | Command                                             |
| ------------------- | --------------------------------------------------- |
| Dev server          | `npm run dev`                                       |
| Preview a build     | `npm run build && npm run preview` (port 3000)      |
| Unit tests (Vitest) | `npm test`                                          |
| Look up a token     | `npm run tokens -- focus` · `npm run tokens -- gap` |
| Type check          | `npm run typecheck`                                 |
| Lint / format       | `npm run lint` · `npm run fmt`                      |
| All checks          | `npm run check`                                     |
| End-to-end (WebMCP) | `npm run test:e2e`                                  |

Run the narrowest check that covers your change, then run `npm run check` and `npm run typecheck` before finishing. For an app-wide change also run `npm test` and `npm run build`. The end-to-end command includes the build.

## Architecture

- **Modes** (`src/modes/`): Guided (`simple`), Advanced (`advanced`), Explain (`explain`) and Explain Examples (`explain-examples`). See [PRD.md §3](PRD.md#3-application-modes).
- **One pricing core.** Prices live in `src/config.json`. All modes calculate through `src/calculatorFunctions` and `src/state/breakdown`. Never duplicate a price or formula in a mode.
- **Estimate state is the URL.** Use the same Jotai store as [urlSync.ts](src/state/urlSync.ts). The hash restores shared estimates. Ordinary edits replace the hash. Mode changes and explicit checkpoints push history. [Display preferences](src/state/displaySettings.ts) use local storage. Only the Examples builder keeps a tab-scoped draft in session storage.
- **Link contracts are public.** `guide`, `config` and `usage` hashes are consumed by other tools. Keep them backward compatible, version them, and refuse invalid input with a reason rather than repairing it silently. Update the matching `docs/*-links.md`.

## UI5 and UI SDK Workflow

1. Find the task in [DESIGN.md](DESIGN.md). Check what must survive a return, which atom owns the edit, and where the answer goes on a phone. For a new or uncertain pattern, check the relevant floorplan under **Page Types → Floorplans** and the control in [SAP Fiori UI Elements](https://www.sap.com/design-system/fiori-design-web/v1-154/ui-elements). Record the decision and link the guidance in DESIGN.md.
2. Run `npm run tokens -- focus` or `npm run tokens -- gap`. Shared roles are `--ds-*`, estimator patterns are `--kpc-*`. Add missing shared roles in [tokens.css](src/components/common/tokens.css). Theme inputs and fallbacks stay there.
3. Before interactive work, follow `node_modules/@ui-sdk/core/skills/ui-sdk/SKILL.md`, read `node_modules/@ui-sdk/react/docs/llms.txt` and the relevant sections of `agents.md`, `rendering.md` and `core.md`. Check the installed UI5 React types and the UI5 MCP component API for the installed Web Components version. Import each part from its public entry, as in [SegmentedChoice](src/ui/fields/SegmentedChoice.tsx).

   ```tsx
   import { usePart, usePrimitive } from '@ui-sdk/react/primitive';
   import { SegmentedButton } from '@ui5/webcomponents-react/SegmentedButton';
   import { SegmentedButtonItem } from '@ui5/webcomponents-react/SegmentedButtonItem';
   ```

4. Reuse the shared controls below. For new UI use SAP UI5 Web Components through `@ui5/webcomponents-react`. UI5 owns the rendering, keyboard and focus. Reuse the [choice](src/ui/fields/choicePrimitive.ts), [number](src/ui/fields/numberPrimitive.ts), [command](src/ui/actions/useCommand.ts) and [open](src/ui/overlays/openPrimitive.ts) adapters for agent access. Bind one public SDK primitive to the visible host or named group. Keep the SDK layer in `src/index.tsx`. Avoid duplicate widgets, extra Tab stops and shadow DOM selectors in application code.
5. Give repeated controls a name with row context. Route UI5 events and SDK actions through the same validated callback to the existing Jotai write. Cancel invalid choices. Keep multi-write transitions in feature atoms such as [poolActions.ts](src/state/nodes/poolActions.ts) or [guidedActions.ts](src/modes/simple/guidedActions.ts). Preserve the distinction between restoring Guided answers and applying them over Advanced edits. Keep draft text, overlay state and wizard position local.
6. Mark private or manual areas with `data-agent-hidden`. Check the [tool policy](src/ui/agent/policy.ts) before exposing any new action. Try a keyboard edit, an external change and a narrow layout. For a new interaction pattern, add a focused check through the same UI5 control and the SDK agent, then document the recipe in DESIGN.md. Keep price and link tests authoritative.

Reuse [Field](src/components/common/Field.tsx), [NumberInput](src/components/common/NumberInput.tsx), [Select](src/ui/fields/Select.tsx), [ListChoice](src/ui/fields/ListChoice.tsx), [RadioChoice](src/ui/fields/RadioChoice.tsx), [SegmentedChoice](src/ui/fields/SegmentedChoice.tsx), [Button](src/ui/actions/Button.tsx), [Link](src/ui/actions/Link.tsx), [Disclosure](src/components/common/Disclosure.tsx), [Dialog](src/ui/overlays/Dialog.tsx) and [Menu](src/ui/overlays/Menu.tsx). For a visible total use [HeaderKpi](src/components/PageLayout/HeaderKpi.tsx) with `estimate`, or [EstimateOutput](src/ui/EstimateOutput.tsx) around the compact figure. See the [interaction recipes](DESIGN.md#5-composition-recipes).

### Operate the estimator

Run the [browser tests](tests/webmcp.test.mjs) from the root with `npm run test:e2e`. They build the app, start a temporary preview on a free port and share one installed Chrome with WebMCP enabled. Each flow has an isolated browser context. To reuse a running server, run `E2E_BASE_URL=http://localhost:3000 node --test tests/webmcp.test.mjs` with its URL.

Drive supported edits through the registered tools using current control names and option labels. Let a missing control, choice or action fail the test. Check the returned estimate against the visible total. Use direct browser input for keyboard behaviour and manual actions such as Reset and downloads.

After mount, discover `snapshot`, `query` and `act` in a WebMCP browser on development or production builds. Use the browser's tool names. No model key or backend is needed. Start at `#mode=advanced` with the default Steady load. The example uses `c38` for **Running time presets**. Substitute the current ref and option value in each request.

1. Call `snapshot` with `{}`. On desktop, `press` **Edit Pricing**. On a phone, `press` **Cost Breakdown** first. Then `query` with `{"text":"Running time presets"}`.
2. Call `query` with `{"within":"c38"}` using that ref. Find **1 Week** in `items`.
3. Send `act` with `{"steps":[{"ref":"c38","action":"setValue","args":["168"]}]}` using the returned ref and value.
4. Check `ok` and `steps`, then `query` with `{"kind":"estimate"}`. Confirm 168 Running Hours and **181 EUR · 181 CU per week** by default or **181.44 EUR · 181.44 CU per week** with Full precision, formatted for the browser locale. Dismiss **Settings** with `setOpen(false)`, then reload and read the answer again. Rediscover tools and refs after navigation or a failed batch. Earlier successful steps remain applied.

Use only advertised actions. Choices take an enabled string value. Number inputs take a finite number. Use `press` without arguments for named commands and `setOpen` with a boolean for selects and disclosures. The [command adapter](src/ui/actions/useCommand.ts) handles `press` through its internal `activate` callback because UI5 renders its button in a shadow root. Dismiss an open dialog with `setOpen(false)`. After a view change, query the new controls. Explain publishes only the answer. In Examples only named **Open example** actions are available.

[Registration and cleanup](src/ui/agent/bridge.ts) use the SDK tool schemas and the [filtered agent](src/ui/agent/policy.ts) in both builds. Validate the resolved target, action and arguments. Filter snapshot, query and action results. Keep reset, removal, clipboard, export, raw imports, application names and link payloads manual. Omit private labels and controls behind dialogs. Avoid debug globals and atom setters. Cover optional registration and the ordinary browser path in [bridge.test.tsx](src/ui/agent/bridge.test.tsx).

### UI conventions

- One `Emphasized` button per area and one `h1` per page.
- Scroll through `utils/pageScroller` / `utils/scrollTo`, never `window`.
- Title Case for titles and buttons, sentence case for descriptions and messages. Format numbers with `utils/format.ts`.
- Every new control needs an accessible name and every chart a text equivalent.

## Code Conventions

- TypeScript, React 19 function components, Jotai for state.
- Co-locate tests as `*.test.ts(x)` next to the code. Add tests for behaviour you introduce or fix, especially pricing and link parsing.
- Comments explain _why_, often citing the Fiori or pricing rule they follow. Keep that style and skip obvious comments.
- Keep changes surgical. Update PRD.md or DESIGN.md when you change a mode, a journey or a design pattern.
