[![REUSE status](https://api.reuse.software/badge/github.com/kyma-project/price-calculator)](https://api.reuse.software/info/github.com/kyma-project/price-calculator)

# Kyma-Price-Calculator

## Overview

The Price Calculator for Kyma runtime service on SAP platform, available for SAP Business AI Platform. It's based on the [ReactJS](https://reactjs.org/) library.

SAP Business AI Platform brings together SAP’s AI, data, process, and AI governance capabilities. SAP Business Technology Platform (SAP BTP) capabilities continue to be developed and augmented as part of the platform. Existing SAP BTP documentation links remain valid references for Kyma runtime capabilities.

## Prerequisites

- [`npm`](https://www.npmjs.com/) in version 11.5.x or higher
- [`node`](https://nodejs.org/en/) in version 22.22.1 or higher, 24.x LTS recommended (see `.nvmrc`)

## Installation

To install dependencies for the project run the following command:

```bash
npm install
```

## Development

Use the following command to run the Kyma-Price-Calculator locally:

```bash
npm run dev
```

After a while, open the [http://localhost:3000/kyma/kyma-price-calculator](http://localhost:3000/kyma/kyma-price-calculator) address in your browser.

## Modes and links

The calculator has three modes over one shared configuration. The mode and configuration live in the URL hash, so you can share an estimate without sending anything to a server.

Use the dropdown beside the title to switch between Guided and Advanced. Open **Settings → Pricing** or select **Edit Pricing** beside the estimate to set running hours and the price per CU. Both values are included in shared links.

**Settings → Display** shows estimates to the nearest euro by default. Choose 5 EUR, 10 EUR or **Full precision** for two decimal places. The browser remembers this preference locally. Shared links, calculations, metered bills and exports keep their original precision.

| Mode     | Link                                                           | For                                                                                                                                           |
| -------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Guided   | none (the bare address), or `#mode=simple`                     | The front door: a few questions that produce a cluster and its price. A tool can prefill it, see [docs/guided-links.md](docs/guided-links.md) |
| Advanced | `#mode=advanced`, or just `#config=<configuration>`            | Every option, for experimenting. Links from before modes existed open here                                                                    |
| Explain  | `#mode=explain&config=<configuration>`                         | Read-only: where the cost of one estimate comes from. Link only, for other services such as billing                                           |
| Explain  | `#mode=explain&usage=<usage statement>`                        | Read-only: how a real bill adds up from metered usage. See [docs/explain-links.md](docs/explain-links.md)                                     |
| Explain  | `#mode=explain&usage=<usage statement>&config=<configuration>` | The same bill, with the cluster's pools: the bill against what the period could have cost at the minimum and the maximum                      |

The mode switch lists Guided and Advanced. Explain has no entry point in the app: it is only reached through a link from another service. For those who build or test such links, `#mode=explain-examples` lists example Explain links with a link builder; it is not linked from the app either, and lives in the explain folder, see [docs/explain-links.md](docs/explain-links.md#examples-and-link-builder).

`<configuration>` is a `ConfigSnapshot` (see [configSnapshot.ts](src/state/configSnapshot.ts)) as URL-safe Base64 JSON. A guided link may carry the answers instead, as `guide=<answers>`, and opens the estimate they produce. Each mode is a folder under [src/modes](src/modes); [modes.ts](src/modes/modes.ts) lists them and where links without a mode open: the bare address opens Guided, a link with only a configuration opens Advanced.

Why three modes: visitors arrive with different questions. "What will my applications cost on Kyma?" is answered by Guided, in terms of applications and memory rather than node pools. "What happens to the price if I change this?" is answered by Advanced. "Why is my bill this number?" is answered by Explain, opened from the billing service. A mode only decides what is asked and shown; the configuration and the price model are shared, and modes never import from each other, so each loads on first use.

## Run tests

Run the unit and component tests with `npm test`. For an end-to-end check, install Google Chrome with WebMCP support and run the following command from the project root.

```bash
npm run test:e2e
```

This builds the app, starts a local preview on a free port, and runs four flows in isolated tabs in one headless Chrome session. The [browser tests](tests/webmcp.test.mjs) use the UI SDK tools available to agents to configure estimates, then check the results on screen. Playwright Core handles keyboard input, downloads and Reset. The preview and browser close automatically. No model key is needed.

To skip the build and use a running dev server, run `E2E_BASE_URL=http://localhost:3000 node --test tests/webmcp.test.mjs`.

## Adjust Values

To adjust prices or other values used for the calculations, go to the [config.json](src/config.json) file and update the corresponding entry.

## How Pricing Works

For a plain-language explanation of how the calculator arrives at a price, see [Kyma pricing, explained simply](docs/pricing-explained.md).

## Contributing

See the [Contributing Rules](CONTRIBUTING.md).

## Code of Conduct

See the [Code of Conduct](CODE_OF_CONDUCT.md) document.

## Licensing

See the [license](./LICENSE) file.
