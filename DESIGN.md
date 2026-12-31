# Kyma Cost Estimator: Design Guidelines

See [PRD.md](PRD.md) for user journeys and [AGENTS.md](AGENTS.md) for the UI SDK workflow and a working WebMCP request.

## 1. Design Direction

Help a planner answer “What will this cost?” and an operator explain why. Keep the answer, its period and the next meaningful decision together. Use SAP Horizon for visual language and Fiori floorplans. Build controls with SAP UI5 Web Components for React. Expose supported interactions through the UI SDK. Keep one owner for each interaction and one pricing path for every reader.

### Interaction principles

- The feature owns the value. The visible control owns focus, keys and transient selection. Pointer, keyboard and WebMCP changes enter through the same callback. Derive the selected choice and estimate from Jotai on every render.
- Replace the hash for ordinary edits. Mode changes and explicit checkpoints push history. Reload, Back, Undo and an incoming link must update the visible inputs. Refuse unreadable links with the reason.
- Browser Back restores the estimate at that history entry. When a Guided link carries both answers and a configuration, preserve the configuration with `restoreGuidedAnswersAtom`. Applying new answers writes `guidedAnswersAtom`. Show the drift warning until the person explicitly reconciles them. Advanced offers Undo after Reset.
- A jump focuses the destination through the page helpers. Scrolling alone leaves focus alone. Escape dismisses the innermost surface and returns focus to its opener.
- Show a single accessible answer. Keep Advanced scenario inspection local, Explain read-only and the Examples builder's tab draft separate from the statement. Give every visual a text equivalent.

### Review before shipping

Check the action with Tab and the keyboard, then with the published tools. Confirm that choices, total and reload agree. Try a narrow container, a long label and dismissing a popup. Check one page heading, one primary action per area and one settled announcement. Review privacy for every label and value the tools return.

### Find a role

Run `npm run tokens -- focus` or `npm run tokens -- gap`. The output shows CSS aliases with their selector, media condition and source line. [tokens.css](src/components/common/tokens.css) is the catalogue. It keeps Horizon inputs and fallbacks private. `npm run check` checks missing and circular aliases.

| Purpose             | Roles                                                                                                     |
| ------------------- | --------------------------------------------------------------------------------------------------------- |
| Layout              | `--ds-space-1` through `--ds-space-6`, `--ds-gap-inline`, `--ds-gap-stack`, `.kpc-inline`, `.kpc-stack`   |
| Canvas and type     | `--ds-canvas`, `--ds-surface`, `--ds-text`, `--ds-text-muted`, `--ds-font-bold`, `--ds-size-small`        |
| Boundaries          | `--ds-rule` divides rows, `--ds-rule-group` separates groups, UI5 supplies field borders and focus states |
| States              | `--ds-hover`, `--ds-selected`, `--ds-selected-border`, `--kpc-focus-ring`, `--ds-motion-fast`             |
| Feedback and layers | `--ds-critical`, `--ds-positive`, `--ds-negative`, `--ds-radius-control`, `--ds-shadow-card`              |

Keep estimator conventions in `--kpc-*`. Leave geometry such as machine heights, marker positions and path coordinates with the drawing. Keep responsive overrides with their base roles.

## 2. Foundation

| Aspect        | Choice                                                                                                                       |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Design system | SAP Fiori, **Horizon** theme (`setTheme('sap_horizon')` in `src/App.tsx`)                                                    |
| Components    | UI5 React controls and Fiori surfaces, UI SDK primitives for agent access, Horizon tokens for application styles             |
| Icons         | SAP icon font (`@ui5/webcomponents-icons`, all icons loaded). Use icon names such as `chain-link`, `money-bills`, `database` |
| Illustrations | Fiori illustrations (`@ui5/webcomponents-fiori`), for example `UnableToLoad`                                                 |
| Fonts         | `--ds-font` (SAP 72) and `--ds-font-bold` at normal weight                                                                   |
| Canvas        | `body` on `--ds-canvas`, so cards stand out without borders                                                                  |
| State         | Jotai owns the estimate. The hash restores it. Display preferences stay in local storage. Examples saves a tab draft.        |

## 3. Page Anatomy and Floorplans

A fixed **shell bar** sits above a **floorplan** that scrolls inside `FloorplanFrame`. The frame clears `--shell-height`. Leave room for the sticky Advanced section strip when focusing a destination.

```mermaid
flowchart TB
  subgraph Shell["ShellBar (fixed, --shell-height)"]
    direction LR
    B["SAP logo and title (Home)"] --- Space["ShellBarSpacer"] --- Prefs["Settings"]
  end
  subgraph Floor["Floorplan (DynamicPage scrolls inside FloorplanFrame)"]
    direction LR
    subgraph Main["Main column"]
      M1["Message strip (link problems, drift)"]
      M2["Sections / detail cards"]
      M3["Assumptions and Notes"]
      M4["Legal Disclaimer"]
    end
    subgraph Aside["Aside (--kpc-aside)"]
      A1["Answer card (sticky): hero total, range, breakdown"]
    end
  end
  Footer["Advanced on narrow screens: total and Cost Breakdown"]
  Shell --> Floor --> Footer
```

### Floorplan per mode

| Mode                 | SAP floorplan / pattern                                       | Main column                                                                         | Aside                                    | Footer                                                         |
| -------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ---------------------------------------- | -------------------------------------------------------------- |
| **Home**             | `DynamicPage`                                                 | Open Guided or Open Advanced                                                        | none                                     | none                                                           |
| **Guided**           | `DynamicPage` with a single form                              | Applications, What Matters Most?, Busy Times and Optional Settings                  | Live estimate with Fine-Tune in Advanced | none                                                           |
| **Advanced**         | `DynamicPage` with a sticky navigation strip and action group | Pools, resources, storage and services in `Section`s                                | Estimated Cost and Architecture tabs     | Floating footer with the total and a dialog, on narrow screens |
| **Explain**          | `DynamicPage` (`hidePinButton`), read-only, object-page-like  | Detail cards: charges `Table`, what changes cost, runtime info                      | Answer card (`Card`)                     | none                                                           |
| **Explain Examples** | `DynamicPage` with a scenario `Table` and a link builder form | Scenario groups (`TableGroupRow`), link builder (`Input`, `DatePicker`, `TextArea`) | none                                     | none                                                           |

### Retained Fiori surfaces

[Navbar](src/components/Navigation/Navbar.tsx) uses the [UI5 ShellBar](https://ui5.github.io/webcomponents/components/fiori/ShellBar/). ShellBarBranding links home. ShellBarSpacer keeps Settings at the end of the bar. Let the shell condense the brand on phones. Entry choices belong on Home and the handoff closes the live Guided estimate.

DynamicPage owns scrolling and Bar lays out footer content.

Keep UI5 Table and its row, cell, group and header parts for responsive application and charge data. Use Card, Title, Text, Tag, Icon, ObjectStatus, MessageStrip and IllustratedMessage for presentation and feedback. Keep UI5 part overrides beside the owning view. Commands inside these surfaces use the shared controls below.

- **One `h1` per page.** The shell bar uses the branding slot (not `primaryTitle`, which renders an `h1`); each mode renders its own page heading.
- **Loading mirrors the floorplan.** Each calculator loads on demand. `PageSkeleton` in `App.tsx` follows the incoming page’s heading, columns and cards. Skeleton animation stops under `prefers-reduced-motion`.
- **Scroll through the helpers.** Never scroll `window` directly: use `utils/pageScroller` and `utils/scrollTo` (they handle the floorplan's own scroller), and give jump targets `scroll-margin-top`.
- **Browser tab title** is `"<page title> — Kyma Cost Estimator"` (`useDocumentTitle`).

### UI5 controls and UI SDK adapters

Use the shared compositions below. For a new control, start with the [UI5 React wrapper](https://github.com/UI5/webcomponents-react) and its typed events. Let UI5 handle rendering, focus, keyboard behaviour and transient edits. Keep semantic HTML for layout and text. Charts, formulas and the cluster diagram keep their own geometry and text equivalents.

| UI5 rendering                                                | Shared composition                                                                       | Browser action                                          |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `SegmentedButton`, `SegmentedButtonItem`                     | [SegmentedChoice](src/ui/fields/SegmentedChoice.tsx)                                     | `setValue` with an enabled string                       |
| `List`, `ListItemStandard`                                   | [ListChoice](src/ui/fields/ListChoice.tsx)                                               | `setValue` with a listed choice                         |
| `RadioButton` with text or a linked `Label`                  | [RadioChoice](src/ui/fields/RadioChoice.tsx)                                             | One `setValue` for the group                            |
| `Select`, `Option`, `OptionCustom`                           | [Select](src/ui/fields/Select.tsx)                                                       | `setValue`, `setOpen`                                   |
| `StepInput`                                                  | [NumberInput](src/components/common/NumberInput.tsx)                                     | `setValue` with a finite number                         |
| `Button`, `Link`                                             | [useCommand](src/ui/actions/useCommand.ts)                                               | `press` on approved commands                            |
| `Panel`, `Dialog`                                            | [Disclosure](src/components/common/Disclosure.tsx), [Dialog](src/ui/overlays/Dialog.tsx) | `setOpen` for panels, `setOpen(false)` for open dialogs |
| `Label`, `ObjectStatus` or compact footer text               | [EstimateOutput](src/ui/EstimateOutput.tsx)                                              | Read with `query` and `kind: "estimate"`                |
| `Input`, `TextArea`, `DatePicker`, `Menu`, `Toast`, Undo bar | Private drafts, manual commands and feedback                                             | Omitted                                                 |

Use [public SDK primitives](src/ui/fields/choicePrimitive.ts) through `usePrimitive` and `usePart` on the visible control or radio group. Expose one named entry with the current value and enabled options. Keep UI5’s own roles and Tab stops. Pass UI5 events and agent changes to the same validated callback. Keep agent permissions in the [policy](src/ui/agent/policy.ts) and verify new behaviour with [Chrome WebMCP](tests/webmcp.test.mjs).

Use Horizon's native control styles. Apply [shared tokens](src/components/common/tokens.css) to layout, text and estimator-specific visuals. Keep styling on the host or documented CSS parts. Avoid private UI5 stylesheets and shadow DOM selectors in application code.

## 4. Layout and Spacing Tokens

The shared design language lives in `src/components/common/tokens.css`. Use these tokens instead of new magic numbers.

| Token                               | Value                                        | Use                                           |
| ----------------------------------- | -------------------------------------------- | --------------------------------------------- |
| `--kpc-page-max`                    | 90rem                                        | Content width, letterboxed beyond it          |
| `--kpc-gutter`                      | 3rem · 2rem below 1440px · 1rem at ≤600px    | Page side padding (Fiori responsive paddings) |
| `--kpc-col-gap` / `--kpc-stack-gap` | 1.5rem / 1rem                                | Between columns / between stacked cards       |
| `--kpc-aside`                       | `minmax(22rem, 28rem)`, 22rem at 961–1199px  | Width of the answer column                    |
| `--kpc-card-radius`                 | `--ds-radius-card`                           | Cards and surfaces                            |
| `--kpc-inner-radius`                | `--ds-radius-control`                        | Elements inside cards                         |
| `--kpc-card-pad`                    | 1.25rem (answer card 1.5rem, 1rem on phones) | Card padding                                  |
| `--kpc-card-shadow`                 | `--ds-shadow-card`                           | Resting elevation                             |
| `.kpc-surface`                      | card on the canvas                           | Areas no UI5 card provides                    |

### Breakpoints

| Width      | Behaviour                                                                                                                                                     |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ≥ 1440px   | Full gutters (3rem)                                                                                                                                           |
| 961–1439px | 2rem gutters; aside fixed at 22rem between 961 and 1199px                                                                                                     |
| ≤ 960px    | Guided and Explain lead with the estimate. Advanced moves the total into a footer with Cost Breakdown.                                                        |
| ≤ 600px    | Keep the logo and Settings. Use a Select for multiple settings sections. Shorten labels and use 1rem gutters. Move secondary commands into the overflow menu. |

Use `useMediaQuery('(max-width: 960px)')` and `useMediaQuery('(max-width: 600px)')` for the same breakpoints in components.

## 5. Composition Recipes

### Short choices

[SegmentedChoice](src/ui/fields/SegmentedChoice.tsx) renders SAP's [SegmentedButton](https://ui5.github.io/webcomponents/components/SegmentedButton/) and `SegmentedButtonItem`. Pass an accessible name, string options, the current value and `onChange`. UI5 supplies Horizon styling, equal widths and a single Tab stop. Arrows move focus and Space or Enter selects.

The SDK exposes a single `segmented-control` with `setValue`. Its enabled options are the same ones the UI5 selection handler validates. UI5's event omits the original input event, so use the SDK's `sourceOf()` for user changes. The SDK identifies agent changes itself.

[Running Hours](src/components/Settings/PricingSettings.tsx) controls both the segments and number from `timeConsumptionState`. Pass a string for a preset or `null` for custom hours. UI5's `Single` mode always selects an item. Use `Multiple` only for the empty state so custom hours leave every preset clear. The first choice restores `Single`. WebMCP, a click and keyboard activation of **1 Week** all write 168.

### Fields and longer choices

[Field](src/components/common/Field.tsx) pairs a UI5 `Label` with its input ID. The [field context](src/ui/fields/fieldContext.ts) associates the short note, persistent description and any expanded hint with that input. Give each version of a changing description its own ID so UI5 refreshes the accessible text on keyboard edits. Name repeated fields with row context. An **About** button toggles its hint with Enter, Space or `press`. Keep hints below the field and let units wrap.

- [NumberInput](src/components/common/NumberInput.tsx) lets UI5 `StepInput` keep unfinished text local. Commit with Enter or blur. It accepts both decimal separators, clamps and snaps. Arrows and the buttons step by the configured increment. Use `snapStep` for typed precision. A storage request of 33 GiB stays 33 when buttons step by 32. Publish `setValue` with a finite number.
- [Select](src/ui/fields/Select.tsx) takes a controlled string and named options. UI5 `Option` lacks a disabled state, so omit unavailable items from both the picker and its agent options. Arrows change selection, F4 opens and Escape closes. The adapter toggles the public focus target and listens for UI5 open and close events. Use `setOpen` with a boolean or `setValue` with an enabled option.
- For mutually exclusive form answers use [RadioChoice](src/ui/fields/RadioChoice.tsx). Give the UI5 radio buttons a common name within a labelled group. Use a linked `Label` for descriptions such as the load profiles.

### Select with previews

For a short list of settings that benefit from an example, keep the current value and its effect in one row. Opening the [Select](src/ui/fields/Select.tsx) gives each option room for a visual, its label, a comparable value (`additionalText`) and a short `description`. Pass a [micro chart](#micro-charts) or icon as `preview`. UI5 `OptionCustom` uses the label alone as `displayText`. Keep previews noninteractive and explain them in the text. Place any follow-up input beside the closed control or below it on a phone.

This applies [object page progressive disclosure](https://www.sap.com/design-system/fiori-design-web/v1-154/page-types/floorplans/object-page) to one field. Following [Fiori selection guidance](https://www.sap.com/design-system/fiori-design-web/v1-154/foundations/best-practices/ui-elements/which-selection-control-to-use), use a [Select](https://www.sap.com/design-system/fiori-design-web/v1-96/ui-elements/select) when one value distinguishes the choices. In Estimated Load the example week illustrates the percentage. UI5 handles the popover on desktop and the full-screen list on phones. WebMCP sees one control with the same short labels in either layout.

For aligned comparisons, pass the whole noninteractive row as `content`. Keep the identifying text first. Use `displayText` when the closed field needs a shorter label and place any omitted detail in the adjacent note. The machine picker exceeds Fiori’s usual short list. It keeps seven distinct CPU counts in numeric order so typing a count jumps to that group. Revisit a searchable value help dialog if the catalog grows or users need to filter by several attributes.

### Commands and feedback

[Button](src/ui/actions/Button.tsx) takes Default, Transparent or Emphasized. Use one primary action per area. On phones keep the accessible name and tooltip on icon-only commands. [Link](src/ui/actions/Link.tsx) is an inline command. [HelpLink](src/components/common/HelpLink.tsx) renders a real anchor for documentation. Allow `press` on named safe commands only. The SDK’s built-in `press` looks for a DOM button inside the component. UI5 renders that button in a shadow root. The browser policy translates `press` to the adapter’s `activate` method, which calls the same command as `onClick`. Keep clipboard actions, exports and removal manual. Put Reset last in Advanced.

[Disclosure](src/components/common/Disclosure.tsx) uses a collapsible UI5 `Panel` with `headerText` so the entire header toggles. Keep long supporting text outside the header to allow wrapping. Use local open state or pass the parent's open state for external jumps. Enter, Space or `setOpen` toggle the panel. Keep focus on the trigger. [AssumptionsPanel](src/components/PageLayout/AssumptionsPanel.tsx) opens **Pricing Settings** in Advanced. Keep the notes read-only in Explain.

[Dialog](src/ui/overlays/Dialog.tsx) accepts the feature's open state, title, initial focus ID and optional footer. Tab stays inside. Narrow screens use the available viewport. Close with Escape, Close or `setOpen(false)`. [Menu](src/ui/overlays/Menu.tsx) owns its trigger, list and keyboard movement. Both restore focus on dismissal. Use the shared [Toast](src/ui/overlays/Toast.tsx) for status or a copy fallback, [Snackbar](src/components/common/Snackbar.tsx) with a state-backed Undo for reversible resets. Render text-only notifications with UI5 `Toast` and a temporary Undo command with `Bar` and `Button`.

### Settings

Follow the [SAP Fiori Settings pattern](https://www.sap.com/design-system/fiori-design-web/v1-154/ui-elements/settings/component). The gear opens **Display**. The pencil next to the estimate opens **Pricing** in the same dialog. Both apply changes immediately. **Cloud & Region** lets people browse before choosing a location. Close or Escape returns focus to the opener, including inside **Cost Breakdown** and **Your Estimate** on phones.

Add a section to [SettingsDialog](src/components/Settings/SettingsDialog.tsx) with its value, label, description, icon and panel. One section opens directly. With multiple sections, **Settings section** uses a list beside the active panel on desktop and a Select above it on phones. Only the active panel mounts. Each panel owns its values and persistence. The dialog owns navigation. Closing it clears the selected section.

[Display](src/components/Settings/DisplaySettings.tsx) writes [costPrecisionAtom](src/state/displaySettings.ts). Local storage remembers the preference across visits and tabs. If storage is unavailable, the choice lasts until reload. Reset, shared links and exports leave the preference alone.

[Pricing](src/components/Settings/PricingSettings.tsx) edits `timeConsumptionState` and `applyConversionRateState` in Guided and Advanced. Shared links retain both values. Guided sizing edits keep pricing, and a pricing edit alone leaves the cluster in sync. The preview follows the active scenario and display precision. Expose the visible estimate once to WebMCP. The main card shows the hours and price per CU next to **Edit Pricing**, including both decimals of the unit price. Custom hours already appear in the period. Explain and Examples offer only Display in Settings.

Use `press` on **Edit Pricing** or choose **Pricing** in **Settings section**. Set **Running time presets**, **Running Hours** or **Price per CU**. Query the preview, dismiss Settings and check that the estimate and its shared link agree.

In Guided or Advanced, `press` **Settings**, query **Estimate precision**, and `setValue` to the returned value (`full`, `1`, `5` or `10`). Dismiss **Settings** with `setOpen(false)`. Confirm the URL stays unchanged and the visible answer agrees with the estimate query after reload. Explain and Examples keep their existing limits on agent actions.

#### Cloud & Region

Start with **All Providers** in Guided and Advanced. [Cloud & Region](src/components/Settings/CloudSettings.tsx) shares one in-memory [provisioningTargetAtom](src/state/nodes/provisioningState.ts) with the machine picker, storage, pool menus and provisioning preview. Show the current location in Settings, in the Advanced first card (**Application Description**) as an inline provider `Select`, and beside the **Worker Node Pools** title. The Home on-ramp offers the same vendor `Select` plus a region list once a vendor is chosen, writing the shared atom so Advanced opens pinned to it. Reserve the right edge of each priced [section](src/components/common/Section.tsx) for its subtotal so the figures stay aligned as the location changes. **Check Availability** and **View Rollout** open the same panel filtered to the relevant service.

Group nearby locations as in the [SAP GeoMap clustering example](https://ui5.sap.com/test-resources/sap/ui/vbm/sapapi_geomap_cluster.html). A pin explores one area. **Map Area** offers the same choices with text for keyboard and agent access. **Cloud Provider** filters the map and recalls the area of that provider’s last selection. **Availability For** highlights matches. Keep incompatible locations visible and explain the conflict in each row. Give planned coverage its own legend. Only choosing a **Cluster Region** row or **Use All Providers** applies a change and closes Settings. Escape discards browsing.

In Advanced, `press` **Check NFS Availability** and query **Availability For**. Use **Map Area** or a pin to explore Australia. Escape and verify the original location. Reopen, select Central Europe and press Enter on the Frankfurt Azure row, or use WebMCP `setValue` on **Cluster Region**. Confirm that the NFS warning appears, the total and URL stay unchanged and **Use All Providers** restores the unrestricted picker.

### Answer

[HeaderKpi](src/components/PageLayout/HeaderKpi.tsx) shows a label, status value, caption and optional action or note. Its `estimate` prop uses [EstimateOutput](src/ui/EstimateOutput.tsx) to publish the same formatted figure with no actions or additional Tab stop. Use `formatEstimate` for a scenario or range. Keep a single visible KPI on each surface, including the compact footer and foreground dialog.

### Choosing a starting point

[Home](src/modes/home/Home.tsx) uses a [freestyle dynamic page](https://www.sap.com/design-system/fiori-design-web/v1-148/discover/sap-products/sap-s4hana-only/best-practices-for-designing-sap-fiori-apps). Visitors choose a task. The [initial page floorplan](https://www.sap.com/design-system/fiori-design-web/v1-154/page-types/floorplans/initial-page-floorplan) serves object lookup. Put the two paths side by side and stack them at 760px, shrinking the decorative illustrations beside the headings so both paths stay easy to find. Settings offers Display here.

Enter or WebMCP `press` on **Open Guided** calls `startApplicationsAtom` and opens Applications in one history entry. **Open Advanced** opens the default configuration. Shared links bypass Home.

### Guided form and live estimate

The [cluster diagram](src/components/Cluster/ClusterPicture.tsx) illustrates one possible placement. Show the total spare memory across the nodes at normal load only when the workload fits. Explain the even split for total-only sizing. Keep the diagram out of Advanced, where the configuration has no application placement. Show [Your Cluster](src/components/Configurator/ClusterResources.tsx) totals below the worker pools instead.

A bare `#mode=simple` starts with applications. A configuration without answers or a refused link shows [GuidedStart](src/modes/simple/GuidedStart.tsx). Keep any supplied configuration until the user chooses to replace it. Legacy memory totals remain editable through old links.

Use [GuidedChoice](src/modes/simple/GuidedChoice.tsx) for weekly load profiles and short settings. The two pricing priorities use [radio buttons](https://www.sap.com/design-system/fiori-design-web/v1-136/ui-elements/radio-button) with full labels. Select **Higher Resilience** via `setValue` on **Sizing priority**, verify the HA pool and price, then use ArrowLeft to return to **Lower Cost**. Both routes set `guidedAnswersAtom`. Explicit module changes apply to the active preset.

Keep [ImportDialog](src/modes/simple/ImportDialog.tsx) and its trigger manual. Follow the [Fiori AI button](https://www.sap.com/design-system/fiori-design-web/v1-154/ui-elements/ai-button) pattern with the UI5 `ai` icon and **Import** label. Cloud Foundry, Description and Repository URL fill the same editable input. The microphone supplies a simulated transcript. Keep the prompt local and out of shared state. Confirming the preview calls `importApplicationsAtom` and creates a Back checkpoint. Check keyboard activation, Escape, Back and an empty tool snapshot while open.

[GuidedForm](src/modes/simple/GuidedForm.tsx) groups Applications, What Matters Most?, Busy Times and Optional Settings on one scrolling page, following the [object page](https://www.sap.com/design-system/fiori-design-web/v1-154/page-types/floorplans/object-page) approach to independently editable sections. A [responsive table](https://www.sap.com/design-system/fiori-design-web/v1-148/foundations/best-practices/ui-elements/tables/table-overview) moves CPU, memory and storage under the name on phones. Application names and removal stay private. Use `setValue` on **CPU for application 1** or **Storage for application 1 in GiB**. Verify that a keyboard step adds 32 GiB and a subsequent external value of 16 survives reload and Advanced. Running counts are calculated outputs.

[SimpleMode](src/modes/simple/SimpleMode.tsx) keeps the live estimate beside the form on desktop. On narrow screens the price sits above Applications and opens **Your Estimate**. Put [Provision This Cluster](src/components/common/Provisioning.tsx) below the inputs. Hide it when the current configuration differs from the Guided answers.

Fine-tuning is optional, so **Fine-Tune in Advanced** is a Transparent button, not the area's emphasized action. On desktop it closes the estimate card as a footer after the layout and notes. On narrow screens it sits beside the compact price. Enter or WebMCP `press` changes only `modeAtom`. Check the same total, hours and price per CU in Advanced. Browser Back restores the Guided answers and price. Home starts a fresh estimate.

### Provisioning JSON

Guided shows the [creation parameters](docs/provisioning.md) in a **Provision This Cluster** [disclosure](src/components/common/Provisioning.tsx) below its inputs, collapsed to start and mounted only while open. Advanced reaches the same form as a **Cluster Setup** dialog from the **Export** menu, where the provisioning JSON reads as a handoff artifact beside the cost exports rather than a panel on the page. The dialog stays mounted so the cluster name survives a close, and it is agent-visible only while open, since the menu that opens it is manual like the other exports.

Put **Copy JSON** beside the label of a read-only [UI5 text area](https://www.sap.com/design-system/fiori-design-web/v1-145/ui-elements/text-area-web-component) so the exact clipboard text can also be selected by hand. Stack the fields on phones. Clear invalid output, disable copying and show a message strip with the reason. Verify the draft name, plan and region survive a close and the preview reflects the latest estimate.

In both modes **Provider Settings** opens **Cloud & Region** from the preview; from the Advanced dialog it stacks over the modal so the page picker behind it is not needed. Require an explicit provider and region before generating JSON. A machine or extra disk conflict blocks cluster export. If an estimated NFS share or snapshot is unavailable, warn that the JSON covers the cluster only. These services are configured separately.

Keep the name draft local and keep the name, JSON and clipboard controls hidden from agents. **Copy JSON** includes SAP's default OIDC list. **Copy Pool JSON** includes only the pool. Without a target it opens Settings. Copying still requires a separate manual action after selection.

### Advanced configuration and scenarios

[AdvancedMode](src/modes/advanced/AdvancedMode.tsx) follows [Fiori anchor bar navigation](https://www.sap.com/design-system/fiori-design-web/v1-154/page-types/floorplans/object-page#anchor-bar-navigation). Give **Node Pools**, **Storage** and **Services** one anchor each. Keep all sections mounted. [Tabs](src/ui/fields/Tabs.tsx) uses a collapsed UI5 `TabContainer` with text-only `Tab` items. UI5 draws the selection indicator and handles overflow. Use [Select](src/ui/fields/Select.tsx) on phones. Scrolling updates the current section without moving focus. Activating an anchor scrolls to the destination and focuses it below the sticky bar, leaving the estimate hash intact. On both layouts, query **Configuration section** in WebMCP and use `setValue` with the returned section ID.

[Pool actions](src/state/nodes/poolActions.ts) preserve pool identity. Add Pool sits below the last pool, where the list ends. Add and Clone focus the new pool’s **Machine** selector. Give repeated controls distinct names with the pool title.

Keep each [pool](src/components/Configurator/PoolPanel.tsx) directly editable. Follow [Fiori label placement](https://www.sap.com/design-system/fiori-design-web/v1-145/ui-elements/label) for short labels beside controls in a wide card. Give the help buttons their own space so the labels line up. Align the two control columns across rows, centre the stepper values and put the results in the final column. Move labels above the fields in narrower cards, as in [object page forms](https://www.sap.com/design-system/fiori-design-web/v1-154/page-types/floorplans/object-page). Stack controls and place results below them on phones when they no longer fit together.

- **[Machine](src/components/Configurator/MachineField.tsx)** uses one [Select with previews](#select-with-previews) for family and size. The base pool offers General Purpose only. Additional pools compare families at each vCPU count in ascending RAM order. Show the series, processor and architecture when known, RAM per vCPU, included disk and estimated CU/h per node. Put the Kyma identifier, possible processor models and source in **About**. Filter choices by [provider and region](docs/provisioning.md#comparing-processors). Retain an incompatible selection as **Estimate only** until the user replaces it or switches back. On phones the family moves below the closed field alongside the rate.
- **[Availability Zones](src/components/Configurator/AvailabilityZonesField.tsx)** follows Machine. Show **Managed by Kyma** on the base pool. Use a [segmented button](https://www.sap.com/design-system/fiori-design-web/v1-154/ui-elements/segmented-button) for the two choices on each additional pool. Keep the node limit beside the choice and explain below it what a zone outage means for the app. In the hint, distinguish Kyma’s distribution of nodes from the user’s placement of app replicas. Apply the selection immediately without a confirmation dialog. [setPoolZonesAtom](src/state/nodes/poolActions.ts) commits placement and limits together without changing the selected estimate view. Retain the range when returning to **1 Zone**.
- **Nodes** always shows two [step inputs](https://www.sap.com/design-system/fiori-design-web/v1-148/ui-elements/step-input) named **Minimum Nodes** and **Maximum Nodes** with the pool name. Display the resulting mode beside the range, or beside the label on phones. Equal counts mean **Fixed size**. Editing the minimum then moves both counts together. A higher maximum means **Autoscaling**. A single-zone pool can have zero minimum nodes. Other pools need at least three. The maximum must be at least one and at least the minimum.
- **Extra Disk** uses a [step input](https://www.sap.com/design-system/fiori-design-web/v1-148/ui-elements/step-input) named **Extra Disk per Node** with the pool name. Accept whole GiB from 0 to 100. Buttons and arrows move by 32 GiB with a final step from 96 to 100 and back. Show the machine's included disk and the resulting capacity alongside the request. Keep rounded blocks in the cost breakdown. A target without extra disk support disables the field at zero. If a request already exists, preserve it and explain how to clear it.
- **[Estimated Load](src/components/Configurator/LoadProfileField.tsx)** sits below a rule after Extra Disk. Show it only while the pool can scale out and keep the saved share when the range closes. Use [Select with previews](#select-with-previews) to compare a typical week for each [profile](src/state/nodes/loadProfiles.ts). Show the selected share or **Custom** percentage input alongside the hours and node count. The **About** hint explains the average across the chosen running hours. The weekly patterns are examples. Only the share of time at maximum enters the estimate.

Choose AWS, then **Add Pool**. Open **Additional Pool 1 Machine** with Alt+Down. Move with the arrows and press Escape. The URL must stay unchanged. Query that control with WebMCP and use `setValue` with the value for **8 vCPU · 16 GiB RAM · Compute Optimized**. Switching to Google Cloud in `europe-west3` should change the series from C7i to C2D while preserving the choice, estimate and URL. In `me-west1` the same pool should show **Estimate only**. Switch back to AWS to verify the region and JSON return.

On **Base Pool Estimated Load**, open with Alt+Down, move with the arrows and press Escape. Verify the estimate and URL stay unchanged. Reopen and choose **Daily peaks** with Enter. The picker closes and the default pool shows 86 h at 20 nodes. Use WebMCP `setOpen(true)`, then `setValue` with the returned value for **Business hours**. Check the picker closes and the result changes to 216 h at 20 nodes.

To check the range, add a pool. Press Arrow Up and Enter on **Additional Pool 1 Minimum Nodes**. Both counts should read 2. Use WebMCP `setValue` on **Additional Pool 1 Maximum Nodes** to set 4, choose a load, then set the maximum to 2. Reload and raise the maximum to 4 again. The load and estimate should return.

To check placement, add a pool and set its maximum to 6. Select **3 Zones (HA)** with the right arrow and Space. Verify that **Estimated Cost** stays selected, the visible and accessible descriptions change, the range becomes 3–6, and the URL and price update immediately. Reload and switch to **1 Zone**. The range and price should stay the same. On phones open **Cost Breakdown** and select **Architecture** to see the diagram. Close it, set the range to 0–1 and use `setValue` on **Additional Pool 1 Availability Zones** to select **3 Zones (HA)**. Both limits should rise to 3.

With AWS selected, use WebMCP to set **Base Pool Extra Disk per Node** to 96 on the default base pool. Press Arrow Up and Enter. Verify 180 GiB per node and `additionalVolumeSizeGi` of 100. Arrow Down and Enter should return to 96. Choose Shanghai on Alibaba Cloud in **Cloud & Region**. The request should stay at 96 and copying should be disabled. Setting the disk to zero restores the preview.

The pool header keeps its title, resource summary and cost. Collapsing the pool adds its machine type to the summary. The toggle uses `aria-expanded` and the open adapter. Keep collapse state local and use `hidden` so fields keep their drafts. A shared column width lines up pool prices. A second price line shows the maximum only when the pool can scale. On phones the summary and price share a row below the title.

Following [Fiori overflow menus](https://www.sap.com/design-system/fiori-design-web/v1-154/ui-elements/menu-button), each pool's secondary actions sit in a manual overflow [Menu](src/ui/overlays/Menu.tsx) named `<Pool> Actions`: **Clone Pool** inserts a copy after its source, **Copy Pool JSON** copies that pool’s fragment for the current plan and region with a Toast, and **Delete Pool**, last after a separator, appears only for additional pools. The **Cluster Total** card below the pools summarises all pools on a canvas inset; it keeps the `cluster-resources` ID. Every tile shows the value for the sidebar cost scenario (Minimum, Estimated or Maximum), so the card always agrees with the displayed price; the caption names the scenario only when a pool can scale, and says the ranges run from the pools' minimum to maximum nodes, so they are not read as a load range: Estimated Load only picks the point inside them. Each tile then adds the same `min · max` range and a bar split by pool, in the pool colours of the Cost Flow chart: the segments fill up to the scenario on a track that runs to the maximum, so the empty end is headroom. A legend under the tiles names each colour with the pool's nodes in the scenario and is the text equivalent of the hidden bars; a single pool has no split, so it shows no bar. Disk is storage, so its bar uses the gold storage hue instead of the pool colours: each pool adds its included disk in the darker shade, then its extra node disk in the lighter Extra Node Disk shade of the Cost Flow, with a 1 px gap marking each pool. Two legend entries name the shades with their GiB: Included Disk is in the node price, Extra Node Disk is billed as storage. The platform node limit appears only when it is exceeded, so it is never mistaken for a pool maximum. **Storage Total** in the storage section uses the same card; each tile's share bar shows its part of the storage cost and the detail gives the cost in the currency, as the storage cards and the section subtotal do, not a percentage that would only repeat the bar. Both render through [StatSummary](src/components/common/StatSummary.tsx): segmented tiles with a label, a large value, an optional unit, a sentence-case detail and an optional coloured parts bar or share bar, and an optional legend.

**Every priced card carries a kind badge.** Pools, the three storage kinds and the Redis caches look alike by structure, so each header starts with a [KindBadge](src/components/common/KindBadge.tsx): a square in the kind's chart colour with its SAP icon, in the theme's contrast icon colour. Shape tells kinds apart, which the storage golds alone cannot; colour ties a card to its Storage Total tile, its Cost Flow band and, for pools, the Cluster Total bars. Icons and colours live once in [kindIdentity.ts](src/state/breakdown/kindIdentity.ts): pools `business-suite/multi-container` (stacked machine units) in their pool colour, Persistent Volumes `database`, Shared File Storage `folder-full`, Volume Snapshots `camera`, Extra Node Disks `tnt/data-store` in its storage shade, Redis `cloud`. The SAP icon set has no machine, chip or disk glyph, so those come from the Business Suite and TNT collections; [index.tsx](src/index.tsx) registers only the icons used. One thing keeps one icon wherever it appears: the pool badge and the Nodes tile share `RESOURCE_ICONS.nodes`, and Extra Node Disks and the Disk tile share `RESOURCE_ICONS.disk`. The Storage Total tiles draw the same badge, small, in place of a plain swatch. The badge is decorative (`aria-hidden`); the title names the kind. Resources are not kinds, so the **Cluster Total** tiles lead their label with a plain muted icon instead: Nodes `business-suite/multi-container`, vCPU `tnt/system-2` (a chip), RAM `business-suite/container` (a module), Disk `tnt/data-store` (a disk). A coloured badge always means a priced kind with a card of its own; its legend keeps plain swatches, because Included Disk is part of the node price.

**Storage and Services list their items the way Worker Node Pools list pools.** Each storage kind (Persistent Volumes, Shared File Storage, Volume Snapshots) and the Redis caches are one [ItemGroup](src/components/common/ItemGroup.tsx): a bordered card like a pool, whose header has the title with its About button, the usage as summary, and the kind's subtotal in a cost column of the pool header's width. Every item is an `ItemRow` on one fixed grid, name | control | how it is billed | cost | Remove, so rows line up within a card, across the three storage cards and with Services; the header's cost sits in the rows' cost column. How it is billed is muted text (block rounding, then the formula), not a formula box per row, so a list stays scannable. The cluster's own 32 GiB volume is a read-only **Cluster** row marked Included, so the free block is visible where volumes are listed. The header shows the subtotal only once two or more rows are priced: with one, the row's cost is the answer, as a lone pool shows no header price. **Included** on the Cluster row is muted regular text, so bold in the cost column always means money. A group without rows says so. **Add Volume**, **Add Share**, **Add Snapshot** and **Add Redis Cache** are transparent buttons at the end of their card, where the new row appears, like Add Pool after the last pool; agents find them as `Add Persistent Volume`, `Add Shared File Storage`, `Add Volume Snapshot` and `Add Redis Cache`. Add focuses the new row's control; Remove (a transparent delete icon named `Remove <Item> N`) focuses the next row, or Add after the last. Remove stays manual for agents, like Delete Pool. Controls are named with row context: `Persistent Volume 2 Size`, `Redis Cache Tier` (`Redis Cache 2 Tier` once there are several). Below 40rem of section width a row stacks name and Remove, then the control, then how it is billed with the cost, and the header cost moves to the edge with the row costs.

**Estimated Cost and Architecture** use the [Fiori tab bar](https://www.sap.com/design-system/fiori-design-web/v1-145/ui-elements/icontabbar) at the top of the answer card. **Estimated Cost** labels the total, so omit a second heading. Show the total, **Edit Pricing**, range and breakdown only in that tab. [Tabs](src/ui/fields/Tabs.tsx) mounts only the selected panel. On narrow screens open **Cost Breakdown** first. With keyboard arrows and Enter or WebMCP `setValue` on **Estimate view**, switch to **Architecture** and back. The inspected cost scenario survives the switch.

[Architecture](src/components/Summary/Architecture.tsx) is read-only. Put the full-screen button beside the tabs. Reserve the Kyma Runtime heading and frame for full screen so the compact diagram uses the full panel width. Keep local disks inside their pool. Solid marks show the minimum and outlines show scale-out. Larger VMs get larger marks, with the exact per-node values in text. Large groups switch to proportional bars. Routes join the pools before branching to shared NFS and Redis. Illustrate one possible placement of persistent volumes on the minimum nodes. [Round-robin placement](src/components/Summary/volumePlacement.ts) visits each pool in turn, giving every node one volume before showing a second. Exclude the cluster volume, snapshots and shared resources. Each badge gives the count and names the individual volumes in its text equivalent. The [full-screen dialog](https://www.sap.com/design-system/fiori-design-web/v1-108/ui-elements/dialog) gives the same figure more columns. Use `press` on **View Architecture Full Screen** and dismiss **Cluster Architecture** with Escape or `setOpen(false)`.

[PoolDiagram](src/components/Summary/PoolDiagram.tsx) shows a single group for one zone and three labelled groups for HA. Distribute minimum and scale-out nodes in turn across Zone A, B and C. Give each zone a visible count and a text equivalent. In narrow cards, stack the groups into rows. Label the allocation as illustrative and identify unconfirmed placement from older links. Under **All Providers**, the base pool illustrates a supported three-zone plan.

Group **Web Application Firewall (WAF)** and **VPC Peering** under **Services** as [object page subsections](https://www.sap.com/design-system/fiori-design-web/v1-154/page-types/floorplans/object-page). Each shows a **Free** [tag](https://www.sap.com/design-system/fiori-design-web/v1-145/ui-elements/tag-web-component) even when off. **On** reveals a [step input](https://ui5.github.io/webcomponents/components/StepInput/) for **WAF Policies** or **VPC Peerings**. Start at one, show the count against the illustrative limit from [FreeNetworkServices](src/config.json) and show **Limit reached** at ten. On narrow screens the count and limit sit below the input.

[previewNetworkAtom](src/state/architecture.ts) preserves the selected tab when users toggle a service or change its quantity. Architecture shows one firewall with the policy count and one connection per peer VPC. **Estimated Cost** lists active services as **Free** below the billed categories or cost flow. Switching off hides the quantity and remembers it until Reset, leaving Advanced or reloading. Undo restores the counts. Links, exports and provisioning omit both services.

On a phone use Arrow Right and Space to turn on each service. In WebMCP use `setValue` to set each quantity to 9, then Arrow Up and Enter to reach 10. Check the limit message and open **Cost Breakdown**. Verify that **Estimated Cost** still shows both services as **Free**, then select **Architecture** to check the diagram. The total and URL stay unchanged, including with Redis enabled.

[CostRange](src/components/Summary/CostRange.tsx) uses [SegmentedChoice](src/ui/fields/SegmentedChoice.tsx) for **Autoscaling scenario**. Keep the [UI5 segments](https://ui5.github.io/webcomponents/components/SegmentedButton/) short. Centre each price below its segment and include the amount in its accessible name and agent label. Activation or `setValue` updates `selectedScenarioAtom`, the total and the breakdown together. This inspection ends on leaving Advanced.

[Cost Breakdown](src/components/Summary/CostBar.tsx) shows category rows for one or two charges. At three or more charges, the compact flow replaces the rows. Count billed lines in the selected scenario, including separate pools and scale-out within a category. Each charge flows into its category, which shows the share, price and CU. Keep the category figures available to screen readers. Size every band in CU, including the final band to the price. Show the unit price and amount in the caption when the values in CU and currency differ. On narrow screens **Cost Breakdown** opens the same adaptive breakdown and scenario choices in one dialog.

Explain a price where it is shown. A transparent [information button](src/components/common/HowCalculated.tsx) next to the figure opens a [Dialog](src/ui/overlays/Dialog.tsx) named after it, following the Fiori pattern of [dialogs for supplementary information](https://www.sap.com/design-system/fiori-design-web/v1-154/ui-elements/dialog). The total uses **How This Is Calculated**, beside the value rather than on the caption line, and the card has no separate heading because its accessible name and the figure already say what it is. That dialog shows the equation with running hours and the price per CU, then the full **Cost Flow** chart from two charges onward, sized in CU. It ends with **Copy Capacity Units**, which copies the total rounded up to whole CU for the SAP Discovery Center estimator, then **SAP Metering Guide** and **Assumptions and Notes**. Guided keeps the copy icon on its caption line. Each node pool uses **How … Is Priced** beside its price. Both dialogs share one layout: a one-line lead, a horizontal [Equation](src/components/common/Equation.tsx) whose terms wrap on narrow screens and end in an accented result, then a diagram. The total shows the Cost Flow chart. An autoscaling pool shows its read-only cost range, and a pool with extra disk adds a second equation for the disk blocks. A pool with two or more charges, such as minimum nodes and scale-out or nodes and extra disk, also shows its own Cost Flow chart, drawn by the same Sankey from the pool's lines, so both dialogs read alike. The copy and help row in the total dialog is manual and marked `data-agent-hidden`. One view replaces the separate Cost Flow button and the pricing disclosures. The dialog mounts at the page body, so agents see only the dialog while it is open. The period and total stay visible at the top.

Keep Share and Reset together, merged into **More Actions** on phones. [Reset and Undo](src/modes/advanced/advancedActions.ts) preserve browser history.

### Explain and Examples

[ExplainMode](src/modes/explain/ExplainMode.tsx) uses static range figures. State the period, CU, currency, charge comparison and invoice caveat where applicable. A refused link explains the problem and publishes no estimate. The read-only answer excludes bill labels, runtime details and link payloads.

The prototype keeps **Explain Examples** under Advanced’s Share menu. The **Application Migrations in Guided** group offers **Copy Link** and **Open in Guided**. Use `press` on **Open example Invoice Processing**, then query **Sizing priority** after navigation. Browser Back restores the builder draft. [ExamplesPage](src/modes/explain/examples/ExamplesPage.tsx) owns its tab-scoped draft. Use UI5 `Input` and `TextArea` for private text, plus the shared Select and NumberInput. [BillingDate](src/modes/explain/examples/BillingDate.tsx) composes DatePicker for each UTC boundary. Escape closes its calendar. Keep both dates independent so the link parser can refuse a reversed period. Only **Open example** plus a scenario title supports `press`. The builder, clipboard and embedded preview stay outside the tools.

## 6. Colour and Data Visualisation

Use roles from [tokens.css](src/components/common/tokens.css) for CSS, SVG and TypeScript. Keep the charge order and shade order in [categoryColors.ts](src/state/breakdown/categoryColors.ts).

| Meaning                     | Roles                                                                                                       |
| --------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Nodes, storage and services | `--kpc-cost-nodes`, `--kpc-cost-storage`, `--kpc-cost-services`                                             |
| Items in a category         | Append `-0` through `-5` from darkest to lightest                                                           |
| Flow totals and links       | `--kpc-cost-total`, `--kpc-cost-pay` and `--kpc-cost-pay-link`                                              |
| Cluster applications        | `--kpc-app-1` through `--kpc-app-9` alternate dark and light SAP Blue shades                                |
| Platform and system         | `--kpc-modules`, `--kpc-reserved-line`, `--kpc-reserved-base`, `--kpc-machine-border`, `--kpc-machine-peak` |
| Foreground                  | `--ds-text-contrast` on dark shades, `--ds-text` on light ones, `--kpc-accent-text` for emphasis            |
| Status                      | UI5 ObjectStatus and MessageStrip designs for critical, negative, positive and informational feedback       |

Keep a category’s colour across the Sankey flow, cost bar, range, share bars and legend dots. Give rows labels and values. Describe the flow for screen readers in [costFlow.ts](src/state/breakdown/costFlow.ts) and outline machines added at busy times. Keep chart colours in print.

### Micro charts

Use a [Fiori micro chart](https://www.sap.com/design-system/fiori-design-web/v1-71/ui-elements/micro-chart/) to answer one question at a glance. Keep the exact value and unit in text. Give comparable previews the same scale and dimensions. On narrow screens drop captions or the graphic before cutting off a value. Let the surrounding control handle selection and focus.

Choose the pattern by the relationship the reader needs to see. These SAP Fiori references include ideas for future features.

| Reader’s question                         | SAP Fiori reference                                                                                                      | Estimator example                                                   |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| When does a value change?                 | [Line Micro Chart](https://www.sap.com/design-system/fiori-design-web/v1-154/ui-elements/line-micro-chart)               | Compare the length and frequency of peaks over the same week.       |
| How close are we to a target?             | [Bullet Micro Chart](https://www.sap.com/design-system/fiori-design-web/v1-154/ui-elements/bullet-micro-chart)           | Compare actual spend with a budget, optionally adding the forecast. |
| Which items cost the most?                | [Comparison Micro Chart](https://www.sap.com/design-system/fiori-design-web/v1-154/ui-elements/comparison-micro-chart)   | Rank pools by monthly cost on a common scale.                       |
| How far apart are two values?             | [Delta Micro Chart](https://www.sap.com/design-system/fiori-design-web/v1-154/ui-elements/delta-micro-chart)             | Show the extra cost from minimum to estimated usage.                |
| How much of the total is one part?        | [Harvey Ball Micro Chart](https://www.sap.com/design-system/fiori-design-web/v1-154/ui-elements/harvey-ball-micro-chart) | Show 216 of 720 running hours at maximum.                           |
| What percentage does one value represent? | [Radial Micro Chart](https://www.sap.com/design-system/fiori-design-web/v1-154/ui-elements/radial-micro-chart)           | Show 30 % of running hours at maximum.                              |
| How do several parts add up?              | [Stacked Bar Micro Chart](https://www.sap.com/design-system/fiori-design-web/v1-154/ui-elements/stacked-bar-micro-chart) | Split the total cost into nodes, storage and services.              |
| Which steps are complete?                 | [Micro Process Flow](https://www.sap.com/design-system/fiori-design-web/v1-154/ui-elements/micro-process-flow)           | Show the status of each step in a sequential setup flow.            |

Use [ComparisonBar](src/ui/charts/ComparisonBar.tsx) for one labelled value per row. Start at zero, share a maximum across comparable lists and always include the unit in the label. **Machine** uses the catalog maximum for both base and additional pools. The bar measures GiB of RAM per vCPU. CPU generation belongs in text because vCPU counts alone cannot predict workload performance.

The shared [LineMicroChart](src/ui/charts/LineMicroChart.tsx) takes time-ordered `points` and an explicit `valueRange`. It connects points with straight lines by default. Use `interpolation="step"` when a value holds until the next change. Give it an `accessibleName` describing the pattern, or pass `null` when adjacent text already conveys it.

[Estimated Load](src/components/Configurator/LoadProfileField.tsx) and Guided share [LoadWeek](src/components/common/LoadWeek.tsx). Supply labels for seven days in the open picker and Guided radio rows. The closed picker omits captions. The Guided estimate uses ComparisonBar for CPU and memory relative to the available capacity of each resource. Give both the used and available values in text. The application placement diagram shows normal memory and dashed peak nodes, grouping small HA pools by zone.

## 7. Typography

| Role          | How                                                               |
| ------------- | ----------------------------------------------------------------- |
| Page heading  | `Title` (one `h1` per page)                                       |
| Section title | `Title level="H3" size="H4"`; group titles `level="H4" size="H6"` |
| Labels        | UI5 `Label`                                                       |
| Body          | `Text` or plain text at `--ds-size-body`                          |
| Helper text   | `.helper` uses `--ds-size-body` and `--ds-text-muted`             |
| Caption       | `.caption` uses `--ds-size-small`                                 |
| Hero figure   | `HeaderKpi hero` uses `--ds-size-hero`                            |

Keep the heading levels semantic (`level`) and choose the visual size separately (`size`).

## 8. Content and Wording

- **Titles and buttons use Title Case** (SAP UI text guidelines): "Copy Link", "Fine-Tune in Advanced", "Assumptions and Notes", "Legal Disclaimer".
- **Descriptions and messages use sentence case**, one sentence where possible: what the section is for and how it is billed.
- Say what happened, one sentence per problem: "The configuration in the link could not be read."
- Use the product's terms consistently: Capacity Units (CU), node pool, machine type, running hours, price per CU, estimated load.
- **Numbers and dates follow the browser locale.** The price list supplies the currency. Dates are UTC calendar days. Show whole shares with a space ("12 %").
- [Format estimates](src/utils/format.ts) at the nearest 1 EUR by default. Display can round to 5 or 10 EUR. All three use whole CU. Full precision shows two decimal places for EUR and CU. Show small positive values that round to zero as "<1 EUR", "<5 EUR" or "<1 %" as appropriate. Round each label independently after summing raw values. Preserve the precision of bills, formulas, rates and editable inputs.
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

- **Landmarks and names.** Give sections, cards, action groups and the home link an accessible name. Use a `<footer>` for the legal notice.
- **Announcements.** `utils/announcer.ts` and `useAnnounceTotal` speak a changed total politely once it settles, never on page load, through UI5's `InvisibleMessage`.
- **Focus.** Use `utils/scrollTo` to focus the target of an explicit jump. Scrolling alone leaves focus in place.
- **Text alternatives.** Charts have text equivalents; decorative icons use `mode="Decorative"`; `.visually-hidden` names groups that have no visible label.
- **Motion.** Respect `prefers-reduced-motion` for skeletons, transitions and jumps.
- **Keyboard.** Tab reaches each group. Use arrow keys within radio groups, segments, menus and calendars.

## 11. Print and Export

- `src/print.css` lets the browser paginate the floorplan. Keep a static masthead, the total, selected values, chart colours and legal text. Hide toolbars and transient feedback. Keep step input values visible.
- Exports (`Summary/ExportButtons.tsx`, `xlsx`) reuse the on-screen wording, including the legal disclaimer.

## 12. Do and Don't

| Do                                                                                        | Don't                                            |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Reuse UI5 controls and the shared SDK adapters                                            | Rebuild buttons, dialogs or tables in plain HTML |
| Use `--ds-*` roles or `--kpc-*` patterns                                                  | Hard-code colours, fonts, radii or shadows       |
| Reuse `Section`, `HeaderKpi`, `HelpLink`, `CopyLinkButton`, `Snackbar`, `LegalDisclaimer` | Create a second version of an existing pattern   |
| Keep one `Emphasized` action per area                                                     | Put several primary buttons side by side         |
| Keep the estimate visible near the inputs or above them on phones                         | Push the total below the fold                    |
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
