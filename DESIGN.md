# Kyma Cost Estimator: Design Guidelines

> Status: living document. Captures the SAP design patterns the app already follows, so new work stays consistent. When code and this document disagree, fix one of them.
>
> Related: [PRD.md](PRD.md) (problem, modes, personas, journeys) · [AGENTS.md](AGENTS.md) (contributor and agent guide)

## 1. Principles

1. **SAP Fiori first.** The app is an SAP product page. Use SAP Fiori patterns and [UI5 Web Components for React](https://sap.github.io/ui5-webcomponents-react/) before custom markup. Custom UI is the exception and must look native to Horizon.
2. **Theme parameters, never raw values.** Colours, fonts, radii and shadows come from SAP theming parameters (`--sap*`) or from the app tokens that wrap them (`--kpc-*`). Hex values appear only as `var(--sap…, #fallback)` fallbacks, never as the primary value; keep it that way.
3. **The answer is always in view.** Every mode pairs the inputs (or detail) with an _answer card_: the total as the hero, its range and how it adds up.
4. **Same figure, same look, every mode.** A cost category keeps its colour, a KPI keeps its layout, and wording is shared across Guided, Advanced and Explain.
5. **Explain, don't decorate.** Each visual (range bar, cost flow, cluster picture) carries meaning, and has a text equivalent for screen readers.
6. **No surprises from links.** A link that can't be read says so (a message strip or an illustrated message). It never silently shows a default that could pass for the reader's own cost.

## 2. Foundation

| Aspect        | Choice                                                                                                                       |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Design system | SAP Fiori, **Horizon** theme (`setTheme('sap_horizon')` in `src/App.tsx`)                                                    |
| Components    | `@ui5/webcomponents-react` 2.x (plus `-fiori` and `-icons`), wrapped in `ThemeProvider` in `src/index.tsx`                   |
| Icons         | SAP icon font (`@ui5/webcomponents-icons`, all icons loaded). Use icon names such as `chain-link`, `money-bills`, `database` |
| Illustrations | Fiori illustrations (`@ui5/webcomponents-fiori`), for example `UnableToLoad`                                                 |
| Fonts         | `--sapFontFamily` (72); bold text uses the bold family at normal weight, as Horizon does                                     |
| Canvas        | `body` on `--sapBackgroundColor`, so cards stand out without borders                                                         |
| State         | Everything lives in the URL hash; there is no login, backend or personalisation                                              |

## 3. Page Anatomy and Floorplans

Every page has the same frame: a fixed **shell bar** and, below it, a **floorplan** that scrolls inside itself (`FloorplanFrame`). No floorplan has its own title bar: the shell bar is the only sticky chrome, so anything that sticks clears `--shell-height` (3.25rem) and nothing else.

```mermaid
flowchart TB
  subgraph Shell["ShellBar (fixed, --shell-height)"]
    direction LR
    B["Branding: Kyma logo + 'Kyma Cost Estimator'"] --- S["Mode switch (SegmentedButton, Select on phones)"]
  end
  subgraph Floor["Floorplan (DynamicPage or Wizard, scrolls inside FloorplanFrame)"]
    direction LR
    subgraph Main["Main column"]
      M1["Message strip (link problems, drift)"]
      M2["Sections / wizard steps / detail cards"]
      M3["Assumptions and Notes"]
      M4["Legal Disclaimer"]
    end
    subgraph Aside["Aside (--kpc-aside)"]
      A1["Answer card (sticky): hero total, range, breakdown"]
    end
  end
  Footer["Floating footer Bar: primary actions, total on narrow screens"]
  Shell --> Floor --> Footer
```

### Floorplan per mode

| Mode                 | SAP floorplan / pattern                                                             | Main column                                                                         | Aside                      | Footer                                                              |
| -------------------- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | -------------------------- | ------------------------------------------------------------------- |
| **Guided**           | `DynamicPage` hosting a **`Wizard`** (guided process), then a result page           | Steps 1–4 as `WizardStep`s, answered in place                                       | Live estimate card         | `Bar design="FloatingFooter"`: Back, Next Step / Review, Start Over |
| **Advanced**         | `DynamicPage` without a header band; **`TabContainer`** strip of sections + toolbar | Sections (cluster, node pools, storage, services, billing) as `Section`s            | Sticky cost breakdown card | Floating footer with the total and a dialog, on narrow screens      |
| **Explain**          | `DynamicPage` (`hidePinButton`), read-only, object-page-like                        | Detail cards: charges `Table`, what changes cost, runtime info                      | Answer card (`Card`)       | none                                                                |
| **Explain Examples** | `DynamicPage` with a scenario `Table` and a link builder form                       | Scenario groups (`TableGroupRow`), link builder (`Input`, `DatePicker`, `TextArea`) | none                       | none                                                                |

Rules:

- **One `h1` per page.** The shell bar uses the branding slot (not `primaryTitle`, which renders an `h1`); each mode renders its own page heading.
- **Loading mirrors the floorplan.** Modes are lazy-loaded; `PageSkeleton` in `App.tsx` draws the shape of the coming floorplan (wizard bar, columns, cards), so nothing jumps. Skeleton animation stops under `prefers-reduced-motion`.
- **Scroll through the helpers.** Never scroll `window` directly: use `utils/pageScroller` and `utils/scrollTo` (they handle the floorplan's own scroller), and give jump targets `scroll-margin-top`.
- **Browser tab title** is `"<page title> — Kyma Cost Estimator"` (`useDocumentTitle`).

## 4. Layout and Spacing Tokens

The shared design language lives in `src/components/common/tokens.css`. Use these tokens instead of new magic numbers.

| Token                               | Value                                        | Use                                           |
| ----------------------------------- | -------------------------------------------- | --------------------------------------------- |
| `--kpc-page-max`                    | 90rem                                        | Content width, letterboxed beyond it          |
| `--kpc-gutter`                      | 3rem · 2rem below 1440px · 1rem at ≤600px    | Page side padding (Fiori responsive paddings) |
| `--kpc-col-gap` / `--kpc-stack-gap` | 1.5rem / 1rem                                | Between columns / between stacked cards       |
| `--kpc-aside`                       | `minmax(22rem, 28rem)`, 22rem at 961–1199px  | Width of the answer column                    |
| `--kpc-card-radius`                 | `--sapTile_BorderCornerRadius`               | Cards and surfaces                            |
| `--kpc-inner-radius`                | `--sapButton_BorderCornerRadius`             | Elements inside cards                         |
| `--kpc-card-pad`                    | 1.25rem (answer card 1.5rem, 1rem on phones) | Card padding                                  |
| Card shadow                         | `--sapContent_Shadow0`                       | Resting elevation                             |
| `.kpc-surface`                      | white card on the canvas                     | Areas no UI5 card provides                    |

### Breakpoints

| Width      | Behaviour                                                                                                                               |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| ≥ 1440px   | Full gutters (3rem)                                                                                                                     |
| 961–1439px | 2rem gutters; aside fixed at 22rem between 961 and 1199px                                                                               |
| ≤ 960px    | One column. The answer card leaves the side: the footer shows the total and opens it in a `Dialog`. The wizard walks one step at a time |
| ≤ 600px    | Phone: mode switch becomes a `Select`, product name and button labels drop to icons, 1rem gutters                                       |

Use `useMediaQuery('(max-width: 960px)')` and `useMediaQuery('(max-width: 600px)')` for the same breakpoints in components.

## 5. Component Inventory

Pick the UI5 component that SAP uses for the job. These are the patterns already in the code; extend them before adding new ones.

| Need                     | Use                                                                                                                                                                                  | Where it lives / example                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------- |
| Product bar              | `ShellBar` + `ShellBarBranding` + `ShellBarSpacer`                                                                                                                                   | `components/Navigation/Navbar.tsx`                      |
| Switch between modes     | `SegmentedButton` (desktop), `Select` (phone)                                                                                                                                        | `PageLayout/ModeSwitch.tsx`                             |
| Guided process           | `Wizard` / `WizardStep`                                                                                                                                                              | `modes/simple/SimpleMode.tsx`                           |
| Page with sticky footer  | `DynamicPage` + `Bar design="FloatingFooter"`                                                                                                                                        | Guided, Advanced                                        |
| Jump between sections    | `TabContainer` / `Tab`                                                                                                                                                               | Advanced                                                |
| Configuration area       | `Section`: compact title bar (title `H3`/size `H4`, subtotal, `Toolbar`) ruled off from content that opens with a one-line description; node pools are bordered item cards inside it | `components/common/Section.tsx`                         |
| Collapsible detail       | `Panel` (`headerLevel`, `noAnimation`)                                                                                                                                               | `AssumptionsPanel`, `PoolPanel`, `CalculationPanel`     |
| Headline figure          | `HeaderKpi`: `Label` + large `ObjectStatus` + caption (Fiori header KPI)                                                                                                             | `PageLayout/HeaderKpi.tsx` (`hero` for the answer card) |
| Answer / summary         | `Card` with `accessibleName`                                                                                                                                                         | `Summary/Summary.tsx`, Explain answer                   |
| Numbers                  | `StepInput` via `NumberInput` (locale-aware decimal separator)                                                                                                                       | `components/common/NumberInput.tsx`                     |
| Choose one of few / many | `SegmentedButton` / `Select` + `Option`, `RadioButton`, `List`                                                                                                                       | Billing, pool type, Guided answers                      |
| Tabular detail           | `Table` (`TableHeaderRow`, `TableRow`, `TableGroupRow`)                                                                                                                              | Explain charges, Examples, Guided apps                  |
| Status / tags            | `ObjectStatus`, `Tag`                                                                                                                                                                | Explain status, pool tags                               |
| Secondary action set     | `Menu` / `MenuItem` (export, overflow)                                                                                                                                               | `Summary/ExportButtons.tsx`, Guided footer              |
| Modal task               | `Dialog` with a `Bar design="Footer"` and one `Emphasized` button                                                                                                                    | CF import, narrow-screen breakdown                      |
| Link to SAP Help         | `HelpLink`: `Link`, new tab, `endIcon="action"`                                                                                                                                      | `components/common/HelpLink.tsx`                        |
| Copy link / copy figure  | `Button design="Transparent"` + `Toast`                                                                                                                                              | `CopyLinkButton`, `CopyCuButton`                        |
| Undoable action          | `Snackbar` (custom, because `Toast` has no action button)                                                                                                                            | Start Over, Reset                                       |
| Page-level warning       | `MessageStrip design="Critical"`                                                                                                                                                     | Link problems, Guided drift, bill mismatch              |
| Nothing to show          | `IllustratedMessage` (`UnableToLoad`) with one `Emphasized` way out                                                                                                                  | Explain with a refused link                             |
| End-of-page notice       | `LegalDisclaimer` (`Label` + `Text`, not a dialog)                                                                                                                                   | Guided result, Advanced, Explain                        |

### Buttons

- One **`Emphasized`** button per area: the next step (`Next Step`, `Review`, `Copy Parameters`, `Close`).
- Everything else is **`Transparent`** (or `Default` in toolbars). No `Positive`/`Negative` designs for navigation.
- The way back to nothing (**Start Over**, **Reset**) is always last and is undoable.
- On phones, icon-only buttons keep their name in `tooltip` and `accessibleName`.

## 6. Colour and Data Visualisation

All chart colours are SAP chart parameters; nothing is calculated or hard-coded.

| Meaning                                   | Token                                                                                       |
| ----------------------------------------- | ------------------------------------------------------------------------------------------- |
| Cost categories: nodes, storage, services | `--sapChart_OrderedColor_1/2/3` (`state/breakdown/categoryColors.ts`)                       |
| Items within a category                   | Shades of the same sequence, darkest first: `--sapChart_Sequence_n_Minus2 … _Plus3`         |
| Applications (cluster picture)            | `--kpc-app-1..9`: SAP Blue "Blue Categories" order, alternating dark and light shades       |
| Platform and system parts                 | IBCS neutrals, `--sapChart_Sequence_Neutral*`                                               |
| Text on chart colours                     | white on dark shades, `--sapTextColor` on light ones                                        |
| Accent text                               | `--sapInformativeTextColor`                                                                 |
| States                                    | `ObjectStatus` / `MessageStrip` designs (`Critical`, `Negative`, `Positive`, `Information`) |

```mermaid
flowchart LR
  Total["Total (hero)"] --> Nodes["Nodes · OrderedColor_1"]
  Total --> Storage["Storage · OrderedColor_2"]
  Total --> Services["Services · OrderedColor_3"]
  Nodes --> N1["Pool A · Sequence_1_Minus2"]
  Nodes --> N2["Pool B · Sequence_1_Minus1"]
```

Rules:

- A category keeps its colour on every chart (Sankey cost flow, cost bar, range, Explain share bars, legend dots).
- Colour is never the only carrier of meaning: rows have labels and values, the cost flow has a screen-reader description (`state/breakdown/costFlow.ts`), and machines added at busy times are outlined, not just tinted.
- Charts print in colour (`print-color-adjust: exact` in `print.css`).

## 7. Typography

| Role          | How                                                               |
| ------------- | ----------------------------------------------------------------- |
| Page heading  | `Title` (one `h1` per page)                                       |
| Section title | `Title level="H3" size="H4"`; group titles `level="H4" size="H6"` |
| Labels        | `Label`                                                           |
| Body          | `Text` or plain text at `--sapFontSize`                           |
| Helper text   | `.helper`: `--sapFontSize`, `--sapContent_LabelColor`             |
| Caption       | `.caption`: `--sapFontSmallSize`                                  |
| Hero figure   | `HeaderKpi hero`: value at 2rem                                   |

Keep the heading levels semantic (`level`) and choose the visual size separately (`size`).

## 8. Content and Wording

- **Titles and buttons use Title Case** (SAP UI text guidelines): "Copy Link", "Start Over", "Next Step", "Assumptions and Notes", "Legal Disclaimer".
- **Descriptions and messages use sentence case**, one sentence where possible: what the section is for and how it is billed.
- Say what happened, one sentence per problem: "The configuration in the link could not be read."
- Use the product's terms consistently: Capacity Units (CU), node pool, machine type, running hours, conversion rate, estimated load.
- **Numbers and dates follow the browser locale**; the currency stays that of the price list (`utils/format.ts`). Percentages are written with a space ("12 %"). Dates are UTC calendar days.
- Toasts confirm briefly ("Link copied") and offer a fallback when an action fails ("Copy the link from the address bar to share this page").
- Every estimate ends with the legal disclaimer; Explain states that the invoice is the reference.

## 9. Feedback and Messaging

```mermaid
flowchart TD
  E{What happened?}
  E -->|Action done, nothing to undo| T[Toast]
  E -->|Action done, can be undone| SB[Snackbar with Undo]
  E -->|Page shown, but something is off| MS[MessageStrip Critical, at the top of the main column]
  E -->|Nothing can be shown| IM[IllustratedMessage + one Emphasized way out]
  E -->|Total changed far from the control| AN[Polite announcement via InvisibleMessage]
```

## 10. Accessibility

Target: WCAG 2.2 AA, in line with SAP's accessibility standard.

- **Landmarks and names.** Sections are `<section aria-labelledby>`; cards, toolbars and the mode switch have `accessibleName`; the legal notice is a `<footer>`.
- **Announcements.** `utils/announcer.ts` and `useAnnounceTotal` speak a changed total politely once it settles, never on page load, through UI5's `InvisibleMessage`.
- **Focus.** Jumping to a field focuses it (`utils/scrollTo`). The Guided wizard's focus handling is patched so scrolling never throws focus back (see `SimpleMode.tsx`); keep that guard when upgrading UI5.
- **Text alternatives.** Charts have text equivalents; decorative icons use `mode="Decorative"`; `.visually-hidden` names groups that have no visible label.
- **Motion.** Respect `prefers-reduced-motion`; panels use `noAnimation`.
- **Keyboard.** Everything reachable by Tab; use UI5 components rather than clickable `div`s.

## 11. Print and Export

- `src/print.css` lets the floorplan flow so the browser paginates; the shell bar stays as a static masthead; colours print exactly.
- Exports (`Summary/ExportButtons.tsx`, `xlsx`) reuse the on-screen wording, including the legal disclaimer.

## 12. Do and Don't

| Do                                                                                        | Don't                                            |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Use a UI5 component and its `design` prop                                                 | Rebuild buttons, dialogs or tables in plain HTML |
| Use `--sap*` parameters or `--kpc-*` tokens                                               | Hard-code colours, fonts, radii or shadows       |
| Reuse `Section`, `HeaderKpi`, `HelpLink`, `CopyLinkButton`, `Snackbar`, `LegalDisclaimer` | Create a second version of an existing pattern   |
| Keep one `Emphasized` action per area                                                     | Put several primary buttons side by side         |
| Keep the answer card beside the inputs, or in the footer and a dialog on narrow screens   | Push the total below the fold                    |
| Give every chart a text equivalent and a stable category colour                           | Encode meaning in colour alone                   |
| Scroll through `pageScroller` / `scrollTo`                                                | Call `window.scrollTo` inside a floorplan        |
| Say why a link was refused                                                                | Silently fall back to defaults                   |

## 13. Gaps and Open Items

SAP patterns the app does not support yet:

- **Other themes.** Only `sap_horizon` is set. Dark (`sap_horizon_dark`) and high-contrast (`sap_horizon_hcb`/`_hcw`) themes should work because only theme parameters are used, but they are untested and there is no theme switch.
- **Internationalisation.** UI text is English and inline; there are no i18n resource bundles and no RTL testing.
- **Content density.** Only the default (cozy) density is used; compact density for desktop is not offered.
- **SAP Fiori launchpad / Cockpit embedding.** The shell bar is the app's own; embedding in the BTP cockpit would need the host's shell instead.
- **Accessibility audit.** The patterns above are in place, but no formal audit is recorded.
