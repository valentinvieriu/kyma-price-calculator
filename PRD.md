# Kyma Cost Estimator: Product Requirements (Draft)

> Status: draft for discussion. Describes the product as it exists today and the intent behind it; open questions are listed at the end.
>
> Related: [DESIGN.md](DESIGN.md) (UI and SAP design patterns) · [AGENTS.md](AGENTS.md) (contributor and agent guide) · [docs/](docs/README.md)

## 1. Problem Space

Kyma runtime is billed in **Capacity Units (CU)**, metered hour by hour for worker nodes, storage blocks and services, then converted to a currency at a contract rate. That model is accurate but hard to reason about:

- **People know their applications, not their cluster.** A team moving from Cloud Foundry knows its apps, instances and memory quotas. It does not know which VM size, how many nodes or what autoscaler limits it needs, nor how much of each node Kubernetes, Istio and Kyma modules keep for themselves.
- **Autoscaling makes cost a range, not a number.** The same cluster can cost its minimum in a quiet month and several times more in a busy one. A single figure misleads; the range and where a month is likely to land matter.
- **Bills are hard to trace back.** An invoice lists node-hours and block-hours. Relating them to the cluster that was configured, and judging whether a bill is "normal", needs the pricing rules and the configuration side by side.
- **Estimates travel.** Estimates are shared between customers, architects, sales and support, and between tools (migration tools, AI assistants, billing pages). They need to be reproducible from a link, without accounts or a backend.

The Cost Estimator answers three questions with one shared pricing model:

| Question                                         | Mode     |
| ------------------------------------------------ | -------- |
| What will my applications cost on Kyma?          | Guided   |
| What does this exact cluster configuration cost? | Advanced |
| Where does this cost or this bill come from?     | Explain  |

```mermaid
mindmap
  root((Kyma Cost Estimator))
    Sizing
      Apps to cluster
      System reserves per node
      Module overhead
    Pricing
      Capacity Units
      Price per CU
      Storage in 32 GiB blocks
    Variability
      Autoscaling min to max
      Expected load
      Running hours
    Sharing
      State in URL hash
      No backend
      Prefilled links from tools
```

## 2. Goals and Non-Goals

**Goals**

- Give a non-Kubernetes user a credible monthly cost, with its range, in a few minutes.
- Let experts model any supported configuration exactly, with prices from `src/config.json`.
- Explain any estimate or metered bill line by line, with the same prices and rules.
- Make every estimate shareable and reproducible through the URL. Send nothing to a server.
- Let other tools open the calculator with answers or bills already filled in.

**Non-Goals**

- Not an invoice. The invoice remains the reference; Explain says so.
- No accounts or server-side storage. Estimate links reproduce the configuration. Display preferences stay in local storage and the Examples builder retains a draft for the tab.
- No live metering or connection to a customer's subaccount.
- No guessing on bad input: unreadable or out-of-range links are refused, not repaired.

## 3. Application Modes

```mermaid
flowchart LR
    Landing([Home]) -- "Open Guided" --> Guided["Guided<br/>#mode=simple"]
    Landing -- "Open Advanced" --> Advanced["Advanced<br/>#mode=advanced"]
    Guided -. "Fine-Tune in Advanced" .-> Advanced
    Guided -- "Share link" --> Link[(URL hash)]
    Advanced -- "Share link" --> Link
    Tools["Migration tool / AI assistant"] -- "#mode=simple&guide=" --> Guided
    Billing["Billing / cockpit"] -- "#mode=explain&usage=&config=" --> Explain["Explain<br/>read-only"]
    Link -- "#mode=explain&config=" --> Explain
    Advanced -. "Share (prototype)" .-> Examples["Explain Examples<br/>internal"]
    Examples --> Explain

    subgraph Core["Shared core"]
        Pricing["config.json prices"]
        Calc["calculatorFunctions"]
    end
    Guided -.-> Core
    Advanced -.-> Core
    Explain -.-> Core
```

On supporting browsers, WebMCP exposes the visible controls and formatted answer through `snapshot`, `query` and `act`. Agents use the same controls and state transitions as people. Reset, removal, clipboard, exports, imports and private data remain manual. The calculator also works without WebMCP.

### Home

The bare address asks **What Are You Starting With?** **Open Guided** leads directly to an application list. **Open Advanced** leads directly to node pools.

The Kyma logo leads home. Browser Back restores the previous estimate. Bookmarks and shared estimates open their destination directly.

### 3.1 Guided

Guided starts with two editable applications. Each section has defaults and can be edited in any order. The estimate updates as answers change. A configuration link without answers keeps its estimate until the user chooses to start with applications.

```mermaid
flowchart LR
    G["Guided form"] --- A["Applications"]
    G --- B["Busy Times"]
    G --- P["What Matters Most?"]
    G --- D["Optional Settings"]
    G -- "Updates" --> R["Live estimate<br/>cluster layout,<br/>monthly cost and range,<br/>Why This Cluster"]
```

- Enter CPU, memory and optional persistent storage per application. **Import** reads Cloud Foundry input and offers simulated suggestions for free text, a repository URL or a sample transcript. Review and accept before replacing applications. Back restores the previous estimate.
- **Lower Cost** shares the base nodes and starts with the SAP BTP Operator alone. **Higher Resilience** separates the minimum Kyma base pool from a three-zone HA application pool. The estimator plans at least one replica in each zone. Placement and data replication require deployment configuration.
- Compare both prices at the same hours and rate. Show estimated CPU and memory use, node placement, always-on and peak node costs, storage charges and exclusions.
- Busy Times models peak demand automatically. Imported instance counts set each baseline. Advanced users can adjust peak demand and Kyma modules under **Optional Settings**. Each app's storage rounds independently to 32 GiB blocks.
- **Fine-Tune in Advanced** at the end of the estimate opens the same configuration, running hours and price per CU. Back returns to the Guided estimate. Choose a different starting point from Home.
- **Provision This Cluster** previews the recommended pools and module choice as [Kyma creation parameters](docs/provisioning.md). It stays hidden while the estimate differs from the Guided answers.

Guided and Advanced share **Settings → Pricing**. The estimate shows running hours and price per CU with an **Edit Pricing** shortcut. The preview updates as inputs change. Both values travel with the estimate, survive edits to Guided answers and reset with the estimate. **Display** precision stays local to the browser.

- Prefill contract: `#mode=simple&guide=<base64url GuidedAnswers>` ([guided-links.md](docs/guided-links.md)).

### 3.2 Advanced

One scrolling configuration page has three section jumps for **Node Pools**, **Storage** and **Services**. All sections stay mounted while the current location changes.

- Guided and Advanced start with **All Providers**. **Settings → Cloud & Region** lets people explore provider and service coverage with a map or list. Choosing a region applies its provider across all pools. Switching location preserves every pool and storage item. A machine without a match stays visible as **Estimate only**.
- In Advanced the first card (**Application Description**) carries an inline provider picker, and the pool header shows the current location and opens the full picker. Shared file storage and volume snapshots open **Check Availability** for the relevant service. **View Rollout** illustrates the planned AWS-first WAF rollout. Availability uses a static catalog and cannot verify subaccount access.
- Each worker pool has one **Machine** picker for the type and VM size. The base pool uses General Purpose machines. Additional pools let people compare families at a given vCPU count by RAM, processor, included disk and estimated hourly rate. Where documented, the machine details show the Kyma name, architecture and possible processor models.
- Under **Availability Zones**, Kyma manages the base pool. Each new additional pool starts in **1 Zone** and can scale down to zero. **3 Zones (HA)** requires at least three nodes. Explain how a zone outage can affect the app and how spreading replicas across zones can help. Update the node limits and estimated cost as soon as the user selects a zone option. Switching back preserves capacity. Share the choice and use it in provisioning.
- Equal minimum and maximum node counts give a fixed size. A higher maximum enables autoscaling. Each machine includes its default disk. Supported targets accept 0–100 GiB of extra disk per node in whole GiB.
- Autoscaling pools show **Estimated Load** separately from the configuration. People can compare illustrated weekly patterns or enter their own share of running hours at the maximum node count. The estimate uses the minimum for the remaining hours. Choosing a profile closes the list and leaves autoscaling settings unchanged.
- Storage lists volumes, NFS shares and snapshots. Additional Services lists network services and legacy Redis caches. Add and remove individual storage items and Redis caches to see their prices.
- The answer card opens on **Estimated Cost**, with the total, pricing assumptions, minimum, estimated and maximum costs, breakdown and cost flow. **Architecture** uses the full panel for the diagram of pools, scaling limits, local disk per node, shared NFS and Redis access, volumes and snapshots. The same read-only view expands to full screen.
- Changing availability zones, WAF or VPC Peering keeps the selected **Estimated Cost** or **Architecture** tab open. The architecture diagram shows single-zone and three-zone pools side by side, with an example distribution of minimum and scale-out nodes across the zones. The actual zones are selected by Kyma.
- **Services** shows **Free** for Web Application Firewall (WAF) and VPC Peering. Turn each on to try 1–10 policies or 1–10 peerings. These are illustrative limits. **Estimated Cost** lists the enabled services at no charge. Architecture shows one firewall with its policy count and a connection for each peer VPC. These settings stay local to Advanced, outside shared links, exports and provisioning.
- **Cluster Setup** in the **Export** menu opens the provisioning handoff: people name the cluster, review the [JSON for the SAP BTP cockpit or CLI](docs/provisioning.md) and copy it manually. The dialog links to **Cloud & Region**, and the cluster JSON includes Kyma's default OpenID Connect settings. Guided keeps the same content as a **Provision This Cluster** panel below its inputs, hidden while the estimate differs from the Guided answers. These choices leave prices and links unchanged. Withhold the JSON until a region is selected and every pool can be represented. Warn about unavailable storage configured outside the cluster JSON. The estimator never creates a cluster.
- Share and Reset; legacy `#config=` links open here.

### 3.3 Explain (read-only, link-only)

A link from a tool or from Examples carries an estimate, a bill, or both ([explain-links.md](docs/explain-links.md)).

| Link carries         | Shows                                                                         |
| -------------------- | ----------------------------------------------------------------------------- |
| `config`             | An estimate: each charge, its calculation and share, and the cost range       |
| `usage`              | A bill: metered quantities priced line by line, compared to the charged total |
| `usage` and `config` | The bill, plus where it landed between the cluster's minimum and maximum      |

Refuses links that are cut short, use unknown VM sizes, negative quantities, inverted periods, out-of-range rates or newer statement versions.

### 3.4 Explain Examples (internal)

**Explain Examples** in the Advanced Share menu (More Actions on phones) opens `#mode=explain-examples`. The **Application Migrations in Guided** group opens realistic sample workloads in Guided. The other scenarios exercise the Explain parser and configuration editor. The link builder restores its tab-scoped draft on Back or reload when session storage is available.

## 4. Personas

```mermaid
quadrantChart
    title Personas by Kubernetes knowledge and cost focus
    x-axis Plans ahead --> Looks back at a bill
    y-axis Knows apps only --> Knows Kubernetes
    quadrant-1 Bill analysts with cluster know-how
    quadrant-2 Cluster designers
    quadrant-3 Application planners
    quadrant-4 Bill payers
    CF Migrator: [0.2, 0.25]
    New Project Lead: [0.25, 0.4]
    Kyma Expert: [0.3, 0.85]
    Presales Advisor: [0.45, 0.6]
    Support Engineer: [0.8, 0.75]
    Finance Owner: [0.85, 0.15]
```

| Persona                               | Who                                                   | Needs                                                         | Primary mode             |
| ------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------- | ------------------------ |
| **Cloud Foundry Migrator**            | Developer or ops lead running apps on SAP BTP CF      | "What will my current apps cost on Kyma?" from data they have | Guided (Import)          |
| **New Project Lead**                  | Architect or tech lead planning a new workload        | A credible budget figure and range before anything exists     | Guided                   |
| **Kyma Expert**                       | Platform engineer who thinks in pools and VM sizes    | Exact modelling of a known configuration; compare variants    | Advanced                 |
| **Presales / Account Advisor**        | SAP sales, presales or partner                        | Fast, defensible quotes that a customer can open themselves   | Guided → Advanced, Share |
| **Finance / Cost Owner**              | Controller, budget or subaccount owner                | Understand a bill and whether it is in the expected range     | Explain (bill)           |
| **Support Engineer**                  | SAP support or customer success                       | Answer "why is my bill this high?" with a traceable breakdown | Explain (bill + config)  |
| **Integrating Tool** (system persona) | CF migration tool, AI assistant, billing/cockpit page | A stable link contract to open prefilled estimates or bills   | Guided / Explain links   |

## 5. User Journeys

### 5.1 Cloud Foundry Migrator estimates a move

```mermaid
journey
    title CF Migrator: from cf apps to a Kyma budget
    section Start
      Open calculator: 4: Migrator
      Choose Open Guided and Import: 5: Migrator
    section Describe apps
      Paste output from Cloud Foundry: 5: Migrator
      Review CPU, memory and storage: 4: Migrator
    section Busy times and data
      Compare Lower Cost and Higher Resilience: 5: Migrator
      Choose when demand peaks: 4: Migrator
    section Result
      See cluster layout and range: 5: Migrator
      Read Why This Cluster: 4: Migrator
      Share link with manager: 5: Migrator
```

### 5.2 Presales advisor prepares a quote

```mermaid
sequenceDiagram
    actor A as Presales Advisor
    participant G as Guided
    participant Adv as Advanced
    actor C as Customer
    A->>G: Answer questions from discovery call
    G-->>A: Recommended cluster and range
    A->>Adv: Fine-tune the current estimate in Advanced
    A->>Adv: Add a pool and set hours and price per CU in Pricing
    Adv-->>A: Min / estimated / max cost
    A->>C: Send Share link in proposal
    C->>Adv: Opens the same estimate, tweaks it
```

### 5.3 AI assistant or migration tool prefills Guided

```mermaid
sequenceDiagram
    actor U as User
    participant T as Tool / AI assistant
    participant G as Guided
    U->>T: "What would my CF apps cost on Kyma?"
    T->>T: Read apps, build GuidedAnswers JSON
    T->>U: Link #mode=simple&guide=...
    U->>G: Open link
    G-->>U: Live estimate with answers filled in
    U->>G: Adjust any section and see the updated estimate
```

### 5.4 Finance owner checks a monthly bill

```mermaid
sequenceDiagram
    actor F as Finance Owner
    participant B as Billing / cockpit
    participant E as Explain
    F->>B: Open November usage for runtime
    B->>F: Link #mode=explain&usage=...&config=...
    F->>E: Open link
    E-->>F: Charges line by line, total vs charged
    E-->>F: Range for this period, bill at 89 % to max
    alt Charged differs from calculated
        E-->>F: Warning strip with both amounts
        F->>B: Raise question with Support
    else Matches
        F->>F: Accept, Copy Link for records
    end
```

### 5.5 Support engineer answers "why is my bill so high?"

```mermaid
flowchart TD
    Q["Customer: bill is higher than estimated"] --> L["Open Explain with usage + config"]
    L --> R{"Bill within configured range?"}
    R -- "Near maximum" --> A1["Autoscaler added nodes:<br/>show average nodes vs min/max"]
    R -- "Above maximum" --> A2["Limits changed during period<br/>or extra charges"]
    R -- "Below minimum" --> A3["Partial month, e.g. cluster created mid-period"]
    A1 --> S["Suggest lower max or different VM size in Advanced"]
    A2 --> S
    A3 --> D["Explain proration, no action"]
    S --> Share["Send Advanced link with proposed change"]
```

### 5.6 Kyma expert compares variants

```mermaid
flowchart LR
    Start["Advanced: default cluster"] --> V1["Variant A<br/>4 vCPU x 16 GiB, 3-6 nodes"]
    Start --> V2["Variant B<br/>8 vCPU x 32 GiB, 2-4 nodes"]
    V1 --> C1["Share link A"]
    V2 --> C2["Share link B"]
    C1 --> Decide{"Compare min / max<br/>and breakdown"}
    C2 --> Decide
    Decide --> Pick["Pick variant, hand link to team"]
```

## 6. Key Requirements

| ID  | Requirement                                                                     | Modes                     |
| --- | ------------------------------------------------------------------------------- | ------------------------- |
| R-1 | The URL hash restores the estimate. Settings keeps display precision local.     | All                       |
| R-2 | One pricing source (`src/config.json`) and one calculation core for every mode  | All                       |
| R-3 | Show minimum, estimated and maximum together in cost views with autoscaling     | Guided, Advanced, Explain |
| R-4 | Explain every figure: calculation, share of total, link to CU documentation     | All                       |
| R-5 | Accept Cloud Foundry app lists as input                                         | Guided                    |
| R-6 | Stable, versioned link contracts for `guide`, `config` and `usage`              | Guided, Explain           |
| R-7 | Refuse invalid input with a clear reason; never silently repair it              | Explain, Guided           |
| R-8 | Show the legal disclaimer on estimates; state that the invoice is the reference | All                       |

## 7. Success Measures (proposed)

- Time from landing to first Guided estimate.
- Share of sessions that produce a Share or Copy Link.
- Volume of prefilled links opened from tools and billing pages.
- Explain bills where calculated total matches charged total.
- Support tickets on Kyma billing resolved with an Explain link.

## 8. Open Questions

- Should Explain be reachable from the calculator (e.g. "Explain this estimate")?
- Should Guided support GPU workloads?
- Is a side-by-side comparison of two configurations worth a mode of its own?
- Which billing surface will generate `usage` links, and who owns that contract?
- How to measure success without sending data to a server?
