# Kyma pricing, explained simply

_How the Kyma Price Calculator for Kyma runtime service on SAP platform, available for SAP Business AI Platform, turns "what I need" into "what I pay" — no cloud expertise required._

---

## 1. The idea in one minute

Think of Kyma like **renting a small workshop**:

- You rent **workstations** (computers) to do the work.
- You rent **storage lockers** to keep your stuff.
- Optionally, you hire a **ready-made service** (a managed Redis cache) instead of building it yourself.

Everything runs on a **meter**, like electricity: you pay **per hour** for whatever you have switched on. At the end of the billing period (a month by default) the meter total is multiplied by how many hours you ran, and converted into euros.

```mermaid
flowchart LR
    A["🖥️ Workstations<br/>(compute)"] --> SUM
    B["💾 Lockers<br/>(storage)"] --> SUM
    C["☁️ Ready-made service<br/>(Redis)"] --> SUM
    SUM["Add up<br/>cost per hour"] --> H["× hours you run<br/>(default 720)"]
    H --> R["× price of one token<br/>(default 1 EUR)"]
    R --> BILL["💶 Your estimate for the period"]
```

> **Estimated cost = (compute + storage + services per hour) × hours × price per CU**

### The "arcade token" model

Every resource is priced in **tokens called Capacity Units (CU)**. A CU is not a CPU, a GB, or a euro — it's just a common currency so different things can be added together, like arcade tokens that work on every machine.

The last step multiplies your Capacity Units by the **price per CU**. The calculator starts at **1.00 EUR**. Enter the price you pay for one CU in **Settings → Pricing**.

**Starting point:** the default cluster (3 small machines of 2 vCPU · 8 GiB, autoscaling up to 20) is **777.60 CU = 777.60 EUR a month** with the default _Steady_ load profile (0 % of the time at maximum). The range runs up to **5,184.00 CU** if every pool sat at its maximum all month.

---

## 2. Three things you can rent

| What you rent           | Analogy                                             | In Kyma                         | You choose                | You pay for            |
| ----------------------- | --------------------------------------------------- | ------------------------------- | ------------------------- | ---------------------- |
| 🖥️ **Compute**          | Workstations in the workshop                        | Worker nodes (virtual machines) | Machine size and count    | Size × count × hours   |
| 💾 **Storage**          | Lockers, shelves and archives                       | Disks, shared drives, backups   | How many GiB of each kind | Lockers rented × hours |
| ☁️ **Managed services** | Hiring a ready-made kitchen instead of building one | Redis cache                     | A tier (size) per cache   | Tier size × hours      |

**Running hours** and **price per CU** apply to every charge.

```mermaid
flowchart TD
    BILL(["Your bill"])
    BILL --> COMPUTE["🖥️ COMPUTE<br/>run your applications"]
    BILL --> STORAGE["💾 STORAGE<br/>keep your data"]
    BILL --> SERVICES["☁️ MANAGED SERVICES<br/>ready-made extras"]

    COMPUTE --> C1["Worker node pools"]
    STORAGE --> S1["Application data"]
    STORAGE --> S2["Backups"]
    STORAGE --> S3["Machine extras"]
    S1 --> S1a["Persistent volumes<br/>one app at a time"]
    S1 --> S1b["Shared files NFS<br/>many apps at once"]
    S2 --> S2a["Volume snapshots"]
    S3 --> S3a["Extra node disk"]
    SERVICES --> R1["Redis cache"]
```

---

## 3. Compute — the workstations

A **worker node** is one machine. A **pool** is a group of identical machines. You always have a **Base Pool** (3 machines by default); you can add more pools (**Additional Pool 1**, **Additional Pool 2** and so on) with different machine types. Each pool is either **Fixed size** (always the same number of machines) or **Autoscaling** (between a minimum and a maximum).

**Availability Zones** determines where the nodes run. Kyma manages the base pool. An additional pool in **1 Zone** can scale down to zero, with a maximum of at least one. **3 Zones (HA)** requires at least three nodes in total. The estimator has no separate charge for zones. Changing a 3–6 node pool to three zones leaves its cost unchanged. Moving a 1–6 node pool to three zones raises the minimum to 3, which can increase node-hours and extra disk charges. See [Kyma availability zones](https://help.sap.com/docs/btp/sap-business-technology-platform/availability-zones-in-kyma-environment) and [metering](https://help.sap.com/docs/btp/sap-business-technology-platform/service-plans-and-metering-for-kyma-runtime).

Every machine size carries a **size tag in points**. Bigger machine → more points. Each point costs **0.12 CU per hour**.

```text
Cost of a pool = number of machines × size points × 0.12 × hours
```

**Analogy:** hiring cars. The size tag is the car class (compact = 3, van = 8, truck = 64). The hourly rate per class point is fixed; you pay for _every car, for every hour_ — whether or not it is busy.

|                       vCPUs | Points | Per hour (CU) | Per month (CU) |
| --------------------------: | -----: | ------------: | -------------: |
| 2 (default General Purpose) |      3 |          0.36 |         259.20 |
|                           4 |      4 |          0.48 |         345.60 |
|                           8 |      8 |          0.96 |         691.20 |
|                          16 |     16 |          1.92 |       1,382.40 |
|                          32 |     32 |          3.84 |       2,764.80 |
|                          48 |     48 |          5.76 |       4,147.20 |
|                          64 |     64 |          7.68 |       5,529.60 |

Per **machine**, per month (720 h). The three machine types:

| Type                  | Memory per vCPU | Good for                                         |
| --------------------- | --------------- | ------------------------------------------------ |
| **General Purpose**   | 4 GiB           | Most applications (the base pool is always this) |
| **Compute Optimized** | 2 GiB           | CPU-heavy work                                   |
| **Memory Intensive**  | 8 GiB           | Memory-heavy work                                |

Today all three types use the same points-per-vCPU, so the type changes _what you get_, not the rate. One quirk: the smallest General Purpose machine (2 vCPU) is tagged **3 points**, the small Compute Optimized and Memory Intensive ones **2 points**.

**Good to know**

- A **Fixed size** pool always runs its set number of machines. An **Autoscaling** pool has a **minimum** and a **maximum** number of machines. You always pay for the minimum; every machine the autoscaler adds on busy days is billed for the hours it runs.
- Each autoscaling pool also has an **estimated load**: how much of the billing period it spends at its maximum. Pick a profile — _Steady_ (0 %, the default), _Daily peaks_ (12 %), _Business hours_ (30 %) or _Heavy use_ (60 %) — or enter your own share.
- The calculator shows three numbers: **minimum** (pools never grow), **estimated** (each pool at its estimated load — the headline total and the charts, with the scale-out striped) and **maximum** (every pool at its maximum for the whole period). With the default _Steady_ profile the estimate equals the minimum. The Cost Breakdown card lets you inspect any of the three: choose **Minimum**, **Estimated** or **Maximum**. Without an autoscaling pool there is only one number.
- Every machine **already includes a local disk** (80 GiB for small machines, up to 250 GiB for the largest). It's part of the machine price — **free**, no line on your bill.

---

## 4. Storage — the lockers

### The one rule: lockers come in 32 GiB sizes

Storage is rented in **lockers of 32 GiB**. You can't rent half a locker — a partial locker is rounded **up** to a whole one.

```text
  Need 10 GiB   →  [ 32 ]                 =  1 locker
  Need 32 GiB   →  [ 32 ]                 =  1 locker
  Need 33 GiB   →  [ 32 ][ 32 ]           =  2 lockers
  Need 100 GiB  →  [ 32 ][ 32 ][ 32 ][ 32 ]  =  4 lockers
```

A standard locker costs **0.02 CU per hour** (**14.40 CU per month**).

### Four kinds of storage

```mermaid
flowchart TD
    Q["I need to keep data…"] --> Q1{"Live data used by<br/>one application?"}
    Q1 -- Yes --> PV["📦 Persistent volumes<br/>standard locker"]
    Q1 -- "No, shared by many" --> Q2{"Many applications<br/>on many machines?"}
    Q2 -- Yes --> NFS["🏢 Shared files NFS<br/>premium locker: 3× price"]
    Q --> Q3{"A saved copy to<br/>restore from?"} -- Yes --> SNAP["🗄️ Volume snapshots<br/>standard locker"]
    Q --> Q4{"Machines need more<br/>local disk room?"} -- Yes --> ND["🧰 Extra node disk<br/>standard locker, per machine"]
```

| Kind                      | Analogy                                     |   Price per locker | Free allowance       | How the count works                    |
| ------------------------- | ------------------------------------------- | -----------------: | -------------------- | -------------------------------------- |
| 📦 **Persistent volumes** | A personal locker for one app               |          0.02 CU/h | Cluster's own locker | Round **each volume** up to lockers    |
| 🏢 **Shared files (NFS)** | A shared warehouse everyone can walk into   | **0.06 CU/h** (3×) | None                 | Round **each share** up to lockers     |
| 🗄️ **Volume snapshots**   | Photocopies in the archive                  |          0.02 CU/h | None                 | Round **each snapshot** up to lockers  |
| 🧰 **Extra node disk**    | A bigger drawer built into each workstation |          0.02 CU/h | None                 | Round **per machine**, then × machines |

> ⚠️ **Persistent volumes:** the cluster keeps one 32 GiB locker of its own for operations, free; Advanced shows it as the **Cluster** row. Enter just the **application data**, one row per volume. If your apps need 64 GiB, that is 2 paid lockers.
>
> **Every volume, share and snapshot is rented on its own.** Two volumes of 16 GiB are two lockers, not one. Add one row per volume claim, NFS share or retained snapshot; if you believe they share lockers, enter the total in one row (see the [discrepancy tracker](./pricing-discrepancies.md), D08).

### Extra node disk: why it's different

Enter the amount **above the disk included with each machine** in the worker pool. The estimator and [Kyma provisioning](./provisioning.md#how-much-extra-disk-to-request) accept 0–100 GiB extra per node in whole GiB on supported targets. The cluster's own 32 GiB volume stays separate.

The estimator counts the extra disk once under **Storage**. It currently rounds each node's extra disk to 32 GiB blocks before adding up the pool. For four nodes with 10 GiB extra each, that gives 128 GiB in the estimate. [SAP's metering example](https://help.sap.com/docs/btp/sap-business-technology-platform/service-plans-and-metering-for-kyma-runtime) adds the four requests first and rounds 40 GB to 64 GB. This [rounding discrepancy](./pricing-discrepancies.md#d01--extra-node-disk-rounding) can increase the estimate. Both calculations leave the requested capacity unchanged.

### Per-locker price cheat-sheet

| Per month (720 h)                                              |    CU |
| -------------------------------------------------------------- | ----: |
| Standard locker (32 GiB) — volumes, snapshots, extra node disk | 14.40 |
| Shared-files locker (32 GiB) — NFS                             | 43.20 |

---

## 5. Additional services

### Redis

Redis is a ready-made cache that Kyma runs for you. You don't pick a machine; you pick a **tier** (Standard 1–8 or Premium 1–6) for each cache, and a cluster can have several. Each tier has a fixed size and is priced **like storage, by size — without rounding up**:

```text
Redis cost = tier size ÷ 32 × 0.02 × hours   (per cache, then added up)
```

**Analogy:** buying a ready-made dish by weight instead of renting a kitchen — you pay for exactly the portion, not for whole lockers.

| Tier       | Size (GiB) | CU per month |
| ---------- | ---------: | -----------: |
| None       |          0 |            0 |
| Standard 1 |        182 |        81.90 |
| Standard 2 |        364 |       163.80 |
| Standard 3 |        953 |       428.85 |
| Standard 4 |      1,915 |       861.75 |
| Premium 1  |      1,903 |       856.35 |
| Premium 2  |      3,828 |     1,722.60 |

_(Larger Standard and Premium tiers continue the same way: size × 0.45 CU per GiB per month.)_

Standard vs Premium adds **no extra multiplier**; only the tier's size differs.

### Free network services in Advanced

The estimator treats Web Application Firewall (WAF) and VPC peering as free. You can try up to 10 policies on one firewall and 10 peerings. Both limits are illustrative. Neither service adds CU or changes the price of a Redis cache. Shared links and exports omit these settings.

---

## 6. Time and money

Open **Settings → Pricing** or choose **Edit Pricing** next to the estimate. Shared links include both settings.

| Setting           | Default         | What it does                                                                                                                                                             |
| ----------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Running hours** | 720 (= 30 days) | Multiplies every charge. Use 24 for one day, 168 for one week, or fewer hours if you switch the cluster off. Labels follow it: "monthly", "weekly", "daily" or "per N h" |
| **Price per CU**  | 1.00 EUR        | Multiplies the final CU total. Enter a price from 0.01 to 1.20 EUR.                                                                                                      |

Changing the hours changes **every** charge proportionally. Changing the price per CU changes **only the amount in euros**.

---

## 7. A complete example, step by step

**Meet Sam's team.** They run for a full month (720 h) at **0.80 EUR per token**:

- 3 default machines (2 vCPU, Base Pool)
- 10 GiB extra disk on every machine
- one 64 GiB persistent volume (plus the cluster's own free 32 GiB)
- 40 GiB shared files (NFS)
- 33 GiB of snapshots
- Redis Standard 1

| Step | What Sam adds         | Calculation                         |     CU |  Running total |
| ---- | --------------------- | ----------------------------------- | -----: | -------------: |
| 1    | 🖥️ 3 machines         | 3 × 3 points × 0.12 × 720           | 777.60 |         777.60 |
| 2    | 📦 Persistent volumes | 64 GiB = 2 lockers → 2 × 0.02 × 720 |  28.80 |         806.40 |
| 3    | 🏢 Shared files       | 40 GiB = 2 lockers × 3 × 0.02 × 720 |  86.40 |         892.80 |
| 4    | 🗄️ Snapshots          | 33 GiB = 2 lockers × 0.02 × 720     |  28.80 |         921.60 |
| 5    | 🧰 Extra node disk    | 1 locker × 3 machines × 0.02 × 720  |  43.20 |         964.80 |
| 6    | ☁️ Redis Standard 1   | 182 ÷ 32 × 0.02 × 720               |  81.90 |   **1,046.70** |
| 7    | 💶 Convert to euros   | 1,046.70 × 0.80 EUR                 |        | **837.36 EUR** |

### Where the tokens go

Each charge flows into its category and then into total usage. Band widths show CU throughout. At 0.80 EUR per CU, 1,046.70 CU costs 837.36 EUR.

```mermaid
sankey-beta

Base Pool 3 nodes,Compute,777.60
Persistent volumes,Storage,28.80
NFS,Storage,86.40
Snapshots,Storage,28.80
Extra node disk,Storage,43.20
Redis Standard1,Managed services,81.90
Compute,Total usage CU,777.60
Storage,Total usage CU,187.20
Managed services,Total usage CU,81.90
Total usage CU,You pay 837.36 EUR,1046.70
```

<details>
<summary>Same diagram for <a href="https://sankeymatic.com/build/">SankeyMATIC</a> (paste into the Inputs box to export an image)</summary>

```text
// Charges -> categories
Base Pool (3 nodes) [777.60] Compute
Persistent volumes [28.80] Storage
NFS [86.40] Storage
Snapshots [28.80] Storage
Extra node disk [43.20] Storage
Redis Standard1 [81.90] Managed services

// Categories -> total
Compute [777.60] Total usage (CU)
Storage [187.20] Total usage (CU)
Managed services [81.90] Total usage (CU)

// Total -> what you pay
Total usage (CU) [1046.70] You pay 837.36 EUR at 0.80 EUR per CU

// Optional colours
:Compute #4c78a8
:Base Pool (3 nodes) #4c78a8
:Storage #f58518
:Persistent volumes #f58518
:NFS #f58518
:Snapshots #f58518
:Extra node disk #f58518
:Managed services #54a24b
:Redis Standard1 #54a24b
```

</details>

**What the picture tells you**

- **Compute is the bulk** (about three-quarters) of this bill — machines are usually the biggest lever.
- **NFS is the biggest storage band** even though it's only 40 GiB, because its lockers cost 3×.
- All 1,046.70 CU contribute to the final amount. The price per CU changes the amount in euros while usage stays the same.

---

## 8. What moves your bill

| If you…                                            | The bill…                                                         |
| -------------------------------------------------- | ----------------------------------------------------------------- |
| Add a machine or a pool                            | Goes up by that machine's size points × 0.12 × hours              |
| Choose a bigger machine size                       | Goes up with its points (the local disk included grows too, free) |
| Add 1 GiB of storage inside a locker that has room | **Doesn't change**                                                |
| Cross a 32 GiB boundary (32 → 33 GiB)              | Goes up by **one whole locker**                                   |
| Put data in NFS instead of persistent volumes      | Costs **3×** per locker (but no free locker)                      |
| Add Redis                                          | Goes up in proportion to the tier size                            |
| Run fewer hours                                    | Drops proportionally — every item                                 |
| Lower the price per CU                             | Drops in euros only                                               |

Three quick ways to cut cost: **right-size machines**, **run fewer hours** for non-production clusters, and **keep sizes just below a 32 GiB boundary**.

---

## 9. Good to know

This is an **estimate**, not an invoice. SAP's official billing is the final word.

- **Linear load approximation.** Each autoscaling pool is modelled with a single share of running hours at its maximum node count (`min + (max − min) × share`), rather than a minute-by-minute scaling trace. Fixed-size pools bill at their constant node count.
- **What isn't priced.** The calculator has no separate lines for network traffic, taxes or other cloud services. That doesn't mean they are free in reality.
- **Application sizing.** Guided estimates the node pools required for the selected priority and demand. Apps and Kyma modules affect the resources needed. Pricing uses those pools, storage and selected services. See [Guided sizing assumptions](./guided-links.md#what-the-answers-become).
- **Storage rounds per item.** Each persistent volume, NFS share and snapshot rounds up independently to a whole block. The included operational volume is separate from application storage.
- **Some rules are still being validated** against SAP's documentation (for example, how extra node disk, snapshots and Redis are rounded or priced). These are tracked in the [pricing discrepancy tracker](./pricing-discrepancies.md).
