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

## Run tests

Use the following command to start the unit-tests for the cost calculations:

```bash
npm test
```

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
