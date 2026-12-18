# Kyma Design System and UI SDK Migration

**Status** — Completed locally on 2026-12-18. See [DESIGN.md](../DESIGN.md) for the patterns and [AGENTS.md](../AGENTS.md) for the implementation and browser workflow.

Keep the SAP Horizon identity. Give each interaction one owner, use the same estimate state for people and browser agents, and make the result readable through **WebMCP** on the published site. Small visual differences are fine. A changed price, a broken shared link or an unreachable control needs a fix.

## Start the Refactor

Give the coordinating agent this prompt from the repository root.

> Execute `docs/design-system-refactor.md`. Read `AGENTS.md`, `DESIGN.md` and `PRD.md`. Complete the foundation and pilot first. Then spawn up to three workers in parallel per wave using the assignments below. Integrate each wave before starting the next. Keep prices and link formats unchanged. Finish by demonstrating a browser agent changing an estimate and reading the result in a production build. Report remaining UI5 exceptions and any check you could not run.

The coordinator owns dependencies, bootstrap, tokens, the browser bridge, cross-cutting test helpers and both guides. Only the coordinator edits those files or marks progress here. Recheck the working tree before each wave. Preserve unrelated work.

## What to Carry Over

The Third Outfit separates the design brief, the CSS people actually use and the instructions agents follow. Its Vue implementation is useful for three decisions.

| Reference in the other checkout                                             | Kyma adaptation                                                                                                                                                                                    |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DESIGN.md` and `AGENTS.md`                                                 | Describe the task, what survives a return, and how to build it. Keep detailed rules in the design guide and link to them from the agent guide.                                                     |
| `.vitepress/theme/tokens.css`, Canvas CSS and `.vitepress/design-tokens.ts` | Private palette → shared roles → product patterns. Look up names from CSS itself. SAP supplies Kyma's palette.                                                                                     |
| `.vitepress/theme/ui/` and its component guide                              | Compose public SDK parts, reuse existing handlers and publish scoped browser tools. Use the React adapter. Leave Vue directives, compiler transforms, wardrobe preferences and model calls behind. |

Kyma already has React 19, Jotai, shared components and Horizon tokens. At `3c67133`, 39 of 53 TSX files import UI5 React components and 27 of 33 stylesheets read SAP parameters directly. The migration includes the other files too, especially native disclosures, range radios and chart colours in TypeScript.

## Foundation

### 1. Make the Guides the Permanent Entry Points

Update [DESIGN.md](../DESIGN.md) and [AGENTS.md](../AGENTS.md) in the foundation change. Replace the conflicting UI5-first instructions together. Mark patterns as proposed until their examples exist. Update the inventory after each wave so future work needs only the guides and installed SDK docs.

- **DESIGN.md** opens with design direction, interaction principles and a short review checklist. Follow with token lookup, roles by purpose, composition recipes and the existing floorplans. For each recipe, name the real component, state owner, supported variants, keyboard and focus behaviour, narrow layout, and agent actions. Keep the existing Fiori wording, accessibility, chart, print and disclaimer guidance.
- **AGENTS.md** gives the implementation sequence. Find the pattern in `DESIGN.md`, look up tokens, read the installed UI SDK skill and React index, compose the documented parts, connect the existing state action, then try the result. Include the commands, import example, one working agent interaction and where to add a missing pattern. Point to the live code for the tool policy.

### 2. Establish One Token Source

Extend [tokens.css](../src/components/common/tokens.css) in place. Keep existing `--kpc-*` names working while consumers move. Load the SDK layer once before app styles. Keep Horizon's theme provider, assets and theme setup active.

| Layer                   | Concrete examples                                                                                      | Owner                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------- |
| Theme inputs            | `--sapContent_LabelColor`, `--sapField_BorderColor`, `--sapChart_OrderedColor_1`                       | SAP Horizon                         |
| Shared scales and roles | `--ds-space-2`, `--ds-gap-inline`, `--ds-text-muted`, `--ds-control-border`, `--ds-rule`, `--ds-focus` | `tokens.css`                        |
| Estimator patterns      | `--kpc-card-pad`, `--kpc-aside`, `--kpc-focus-ring`, `--kpc-cost-nodes`                                | `tokens.css` and shared pattern CSS |
| Local measurements      | Machine height, a Sankey path, a range marker percentage                                               | Owning view or drawing              |

Start with roles the pilot and existing components use. For example, these aliases distinguish boundaries that identify a field from lines that divide rows.

```css
:root {
  --ds-space-2: 0.5rem;
  --ds-rule: var(--sapList_BorderColor);
  --ds-control-border: var(--sapField_BorderColor);
  --ds-focus: var(--sapContent_FocusColor);
  --ds-focus-width: var(--sapContent_FocusWidth);
  --ds-gap-inline: var(--ds-space-2);
  --kpc-focus-ring: var(--ds-focus-width) solid var(--ds-focus);
  --kpc-cost-nodes: var(--sapChart_OrderedColor_1);
}
```

Cover surfaces, text, type, spacing, radii, elevation, motion, selected, hover, pressed, disabled, focus and feedback states. Keep colour fallbacks here. Leave UI5-specific overrides beside the retained component. Move shell offsets from `src/index.css` into the shared layout tokens. Keep responsive overrides with their base roles.

Add `npm run tokens -- focus` and `npm run tokens -- gap` via a small script reading CSS declarations, including selector, media condition, alias, file and line. Reuse that reader for one inexpensive check for missing or circular aliases. Avoid a second token catalogue. Share a CSS class for repeated layout and a React composition for repeated behaviour.

### 3. Keep Jotai as the State Boundary

```text
Pointer / keyboard ─┐
                    ├─ UI SDK part → React callback → Jotai write
WebMCP → policy ────┘                                  ├─ derived costs → visible answer
                                                      └─ urlSync → shareable hash
```

- **Domain** stays in `src/config.json`, `calculatorFunctions` and existing state selectors. Keep prices, conversions, rounding, validation and link codecs independent of React, UI SDK and browser tools.
- **Feature components** read derived atoms and pass typed values and callbacks to controls. Use the existing writable atom for one edit. For a transition with several writes, reuse or add a small Jotai write atom alongside the feature, following [poolActions.ts](../src/state/nodes/poolActions.ts) and [resetEstimateState.ts](../src/state/resetEstimateState.ts). Keep the store used by [urlSync.ts](../src/state/urlSync.ts). No second store, event bus or parallel agent API.
- **Reusable controls** take props and emit changes. Let the SDK own keyboard handling, focus and transient selection. Keep unfinished text, popups and local wizard position close to the view. Derive the selected preset and total from current state. An external reset, link or Undo must update the rendered control.

### 4. Specify Interaction Patterns Before Migrating Views

| Task                       | What must survive                                                                                                                                                                                                                              |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Edit, reload or navigate   | Ordinary edits replace the current hash. Mode changes and explicit history checkpoints keep Back meaningful. Preserve legacy `#config=`, [Guided links](guided-links.md), [Explain links](explain-links.md) and existing refusal messages.     |
| Return to Guided           | Preserve the difference between writing `guidedAnswersAtom` and restoring via `restoreGuidedAnswersAtom`. Keep Advanced edits and the drift warning. Only an explicit choice reapplies the answers.                                            |
| Reveal, dismiss or jump    | Keep one active overlay. Escape closes the innermost surface and restores its opener. An explicit jump focuses the target through `pageScroller` and `scrollTo`. Scrolling alone must leave focus in place.                                    |
| Resize and read the answer | Let fields wrap to their container. Keep the 960px answer layout and 600px phone switch. Narrow Guided forms and Advanced use the footer and dialog. Guided results and Explain lead with the answer. Preserve input and one accessible total. |
| Review or undo             | Keep scenario inspection local to Advanced, Reset and Start Over undoable, and changes announced once after settling. Explain stays read-only. Keep the Examples builder's existing tab-scoped draft isolated.                                 |

Every action needs a clear name, including row context for repeated controls. Keep one primary action per area and one page heading. Use `utils/format.ts` and give charts a text equivalent.

## SDK Pilot

- [x] **Coordinator** — Pin compatible versions of `@ui-sdk/react` and `@ui-sdk/core` with npm and update the lockfile. Check for one core instance. The [React installation guide](https://ui-sdk.dev/docs/react/installation) covers the peer dependency. Read `node_modules/@ui-sdk/core/skills/ui-sdk/SKILL.md` and `node_modules/@ui-sdk/react/docs/llms.txt`, then only the relevant component pages. The SDK is in beta, so follow the installed types.
- [x] **Coordinator** — Implement the shared styles and one working recipe before assigning the modes. Import from each public component entry, follow its root and parts structure, and style the interactive part through documented slots and state attributes. Use `@ui-sdk/core/layer.css` once. Supply Horizon styles locally. Never nest two interactive controls or bind a second behaviour to an SDK part.

Start in [BillingSection.tsx](../src/components/Configurator/BillingSection.tsx) with **Running time presets**. This tests selection, a numeric field, a live total and URL restoration without changing the pricing model. Use the [segmented control](https://ui-sdk.dev/docs/react/components/segmented-control) as the example in both guides.

```tsx
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@ui-sdk/react/segmented-control';

function HoursPresets({
  hours,
  onSelect,
}: {
  hours: number;
  onSelect: (hours: number) => void;
}) {
  const current = HOUR_PRESETS.find((item) => item.hours === hours);
  return (
    <SegmentedControl
      aria-label="Running time presets"
      className="kpc-segments hours-presets"
      value={current ? String(current.hours) : null}
      onValueChange={(value, details) => {
        const preset = HOUR_PRESETS.find(
          (item) => String(item.hours) === value,
        );
        if (!preset) return details.cancel();
        onSelect(preset.hours);
      }}
    >
      {HOUR_PRESETS.map((item) => (
        <SegmentedControlItem key={item.hours} value={String(item.hours)}>
          {item.label}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}
```

In `HoursField`, place `<HoursPresets hours={hours} onSelect={setHours} />` next to the existing number input. Both use `timeConsumptionState`. Style `.kpc-segments [data-slot="segmented-control-item"][data-checked]` and visible keyboard focus. A custom hour count leaves all presets clear. Choosing **1 Week** by keyboard or SDK must produce the same 168 hours, price and reload result.

## Browser Agents and WebMCP

- [x] **Coordinator** — Wire the pilot through `src/ui/agent/` and [the app entry](../src/index.tsx) before parallel work. Keep browser registration separate from component behaviour. Extend coverage as workers return their controls.

1. **Register once per document.** Use [`createAgent`](https://ui-sdk.dev/docs/agents/connect-an-agent) from `@ui-sdk/react/agent`. After mount, expose `snapshot`, `query` and `act` in development **and production** on supporting browsers using [`registerTools(agent, { allow })`](https://ui-sdk.dev/docs/agents/connect-an-agent/webmcp). Call the returned cleanup on unmount or hot reload. An unavailable or failed registration must leave the calculator fully usable. Keep debug globals and source locations out of production.
2. **Use the visible controls.** Prefer named SDK parts for every supported interaction. Discover choices with `query`, invoke actions reported by the current snapshot and reacquire refs after a view changes. Never give the browser a generic atom setter. For missing behaviour, consult the installed `rendering.md` and relevant headings in `core.md`. Bind a public primitive to the existing owner only when necessary.
3. **Include the answer.** Give the visible estimate a named, read-only SDK output with no actions. Use the same formatted CU, currency, period and scenario or range that the card or compact view shows. Keep it mounted only where relevant. A plain text KPI alone does not give the SDK a component to query. Avoid hidden duplicate forms or recalculation.
4. **Keep one small [permissions policy](https://ui-sdk.dev/docs/agents/connect-an-agent/permissions).** Start with visible, enabled navigation, disclosures, choices and reversible estimate edits. Validate the resolved target, action and arguments. Keep reset, removal, clipboard, exports, raw imports and raw link payloads manual initially. Keep Explain read-only. Exclude private and off-page data from tool results, including controls behind a modal and labels supplied by a bill. Action permissions alone do not filter reads. Use SDK visibility marks and, where needed, filter all three tool results before registration.

**Implementation note** — With beta.25, the SDK registration helper looks up the original agent for `query` and `act`. A wrapped agent fails and decorating the original skips the result filters. The bridge registers the SDK’s public `agentTools` schemas against the filtered methods, including cleanup and support for legacy `navigator.modelContext`.

Document a real discovery and action example in `AGENTS.md`. From Advanced, find **Running time presets**, query its options, then use the returned ref and value for **1 Week**. Check the step result and read the updated estimate. A failed batch may have applied earlier steps. Rediscover before continuing. This runs locally through the browser with no model key or backend.

## Parallel Work

Use this worker prompt with one assignment from the current wave.

> Implement **[assignment]** from `docs/design-system-refactor.md`. Read the updated guides, the installed SDK instructions and the billing example first. Edit only your assigned files and their adjacent tests. Reuse shared roles and public SDK parts. Send missing shared needs to the coordinator. Keep the existing behaviour and pricing path. Return changed files, supported control names and actions, one observed outcome and any remaining UI5 dependency. Do not start other workers.

Paths below are relative to `src/`. Each owner migrates both the React markup and its CSS. Use shared classes directly on SDK parts. Extract a component when markup or behaviour repeats. Keep semantic HTML for static structure. Retain UI5 for specialised Fiori surfaces such as `ShellBar`, `DynamicPage`, `Wizard`, data tables, status and illustrations where it still adds value. Record exceptions and how any remaining interaction is reached. Never wrap an interactive UI5 widget in an interactive SDK part.

### Wave 1 — Shared Patterns

- [x] **Fields** — Own `components/common/{Field,HintToggle,NumberInput}.*` and `ui/fields/`. Compose Field, Input, Select, Radio and [Number Input](https://ui-sdk.dev/docs/react/components/number-input) as needed. Keep the existing props and focusable input IDs. Preserve comma and dot entry, min/max and `snapToStep`. Typed storage accepts 33 GiB even when buttons step by 32 GiB. Keep requested size distinct from billed blocks.
- [x] **Actions and overlays** — Own `ui/actions/`, `ui/overlays/`, `components/common/{Disclosure,HelpLink,Snackbar}.*`, `components/PageLayout/CopyLinkButton.tsx` and `components/Summary/{CopyCuButton,CalculationPanel}.tsx`. Establish button, link, collapsible, menu, dialog and feedback recipes. Keep focus return, copy failure feedback and Undo. Retain legacy disclosure styling until its last consumer moves.
- [x] **Shell and layout** — Own `App.*`, `components/Navigation/`, remaining `components/PageLayout/` and remaining `components/common/` except tokens and coordinator-owned styles. Reuse the segmented choice and phone select for the mode switch, limited to `SWITCHABLE_MODES`. Preserve shell slots, skeletons, scroller, anchors and responsive answer placement. Provide the shared KPI output with the coordinator.

**Integration** — Agree on props and file ownership before launch. The coordinator supplies the pilot's shared styles and resolves cross-worker needs. Check one real consumer of each shared pattern, update both guides and adapt affected Cypress helpers in `tests/command.js` away from UI5 shadow selectors. Keep working UI5 slots intact until their parent and children can move together.

### Wave 2 — Product Views

- [x] **Guided** — Own `modes/simple/` UI. Migrate starting choices, app rows, Cloud Foundry paste, busy times, modules, storage, results, actions and dialogs. Preserve the Wizard scroll-focus guard, Review, Edit, drift and Undo. Make the main path operable through named choices and step actions.
- [x] **Advanced** — Own `modes/advanced/` UI, `components/Configurator/` and `components/Summary/ExportButtons.tsx`. Migrate pools, load profiles, storage, services, billing, provisioning, navigation, breakdown dialog and Share together with toolbar overflow. Preserve stable pool identity, focus after Add Pool and section tracking. The strip jumps through a single scrolling page, so keep every section mounted.
- [x] **Explain and Examples** — Own `modes/explain/` UI including `examples/`. Preserve estimate, bill, combined and refused links, mismatch messages, invoice wording and byte-preserving bill links. Keep builder fields, dates, preview, scenario actions and return behaviour separate from the statement. Preserve the current temporary Share → Explain Examples entry with the Advanced owner.
- [x] **Coordinator, alongside the workers** — Own remaining `components/Summary/`, `components/Cluster/`, `print.css` and colour references in `state/breakdown/{categoryColors,costFlow}.ts`. Migrate the scenario radios and Cost Flow dialog. Keep read-only figures distinct. Map category, shade and cluster colours to shared roles, preserving order, chart geometry and text equivalents. Keep the print total, legal text and CSV/XLSX exports intact.

## Finish

- [x] Keep the existing pricing, sizing, state and link tests authoritative. Run `npm test`, `npm run check`, `npm run typecheck` and `npm run build`. Adapt selectors in the existing Cypress flow and run it against the preview if available. Its [Running hours case](../tests/integration.test.js) assumes Daily peaks while the default is Steady. Set the intended profile explicitly before comparing totals. Keep the pricing model unchanged.
- [x] Use `npm run preview` on a free port and a WebMCP-capable browser. Discover the three tools without a developer console, change hours, query the matching total and reload. Try Guided → Advanced and a read-only Explain link. Check one narrow layout and keyboard dismissal. Skip screenshot suites and pixel matching. If browser tool discovery cannot be verified, report that gap explicitly.
- [x] Review remaining UI5 imports, direct SAP values and hard-coded styles across CSS, TS and TSX. Remove obsolete rules and record intentional exceptions. Leave `DESIGN.md` and `AGENTS.md` accurate enough to build the next field and operate it through WebMCP without reopening this plan.

## Verification

- `npm test` passed 585 tests across 64 files. `npm run check`, `npm run typecheck`, `npm run build` and `git diff --check` passed. The build warned about chunks over 500 kB. The SDK packages share one core at `0.1.0-beta.25`.
- Cypress passed all seven cases against the production preview in Electron, including CSV and XLSX. The default Chrome 159 run stopped before loading the spec with `* is not a valid URL`. To repeat the fallback from `tests/`, run `CYPRESS_BASE_URL=http://localhost:4173 npx cypress run --browser electron --config video=false`.
- The production browser discovered `snapshot`, `query` and `act`. Selecting **1 Week** on Steady set 168 hours and returned **181.44 EUR · 181.44 CU per week** on screen, through the tool and after reload. The Daily peaks Cypress case selects that profile explicitly. The persistent volume case enters 33 GiB of application data, stores 65 GiB including the allowance and bills two blocks after rounding and deduction. No price, formula or link codec changed.
- At 390px, changing a Guided application to 15 instances gave **1,036.80 CU per month** through Review and the switch to Advanced. The Guided and Advanced dialogs each exposed one estimate, and Escape returned focus to the opener. The matching Explain bill returned only a read-only answer of **1,569.10 EUR · 1,651.68 CU** with its period, match and invoice wording.
- The [retained Fiori surfaces](../DESIGN.md#retained-fiori-surfaces) supply shell, floorplan, Wizard, data tables, status and presentation. Application styles and chart code read shared roles. Print styles were reviewed in code. No printout or pixel comparison was made.
