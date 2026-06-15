# Rockland Quotes

Rockland Quotes is a Cloudflare Worker that turns structured quote JSON into a
branded Rockland-style PDF using [`pdf-lib`](https://pdf-lib.js.org/).

The app exposes a small HTTP API:

- `GET /health` for service checks.
- `POST /quotes/pdf` for authenticated PDF generation.

The deployed Worker is maintained by the project owner. Contributors can send
pull requests; after a PR is merged, the maintainer deploys the change.

## Project Structure

- `src/index.tsx`: Worker routes, authentication, validation, and PDF response.
- `src/simple-pdf.ts`: low-level PDF drawing code.
- `src/quote-schema.ts`: request validation, defaults, totals, and currency
  formatting.
- `src/logo-data.ts`: bundled PNG logo data used by the renderer.
- `fixtures/sample-quote.json`: sample request body.
- `docs/pdf-endpoint.md`: API details for consumers.
- `docs/pdf-generation.md`: guide to extracting the PDF renderer into another
  app.

## Local Development

Install dependencies:

```sh
npm install
```

Create `.dev.vars` for local Wrangler secrets:

```sh
PDF_API_TOKEN=dev-token
```

Start Wrangler locally:

```sh
npm run dev
```

Generate a PDF from the sample payload:

```sh
npm run smoke:pdf
```

The smoke command writes `quote.pdf` in the project root.

Run the TypeScript checker:

```sh
npm run typecheck
```

## Deployment

Deployment is handled with Wrangler:

```sh
npm run deploy
```

The production Worker needs a `PDF_API_TOKEN` secret:

```sh
wrangler secret put PDF_API_TOKEN
```

Contributors who do not self-host should open a pull request instead of
deploying. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Endpoints

### `GET /health`

Returns a simple JSON health response.

### `POST /quotes/pdf`

Accepts a quote payload and returns the generated PDF directly:

```sh
curl -X POST http://localhost:8787/quotes/pdf \
  -H 'content-type: application/json' \
  --data-binary @fixtures/sample-quote.json \
  -o quote.pdf
```

Successful responses use:

- `Content-Type: application/pdf`
- `Content-Disposition: inline; filename="<folio>-<prepared-for>.pdf"`
- `Cache-Control: no-store`

## Quote Payload

See [`fixtures/sample-quote.json`](fixtures/sample-quote.json) for a complete example.
For the full API contract, see [`docs/pdf-endpoint.md`](docs/pdf-endpoint.md).

Required high-level sections:

- `proposal`: folio, valid-until text, optional price-change note, optional title.
- `preparedFor`: recipient/client name.
- `event`: event type, service title, date, time, venue, optional rehearsal.
- `includedItems`: list of included services/equipment.
- `lineItems`: billable rows with description and amount.
- `tax`: tax label plus either a rate or explicit amount.
- `paymentTerms`: deposit percent and optional custom note.
- `company`: legal name, phone, and email.

`locale` and `currency` default to `es-MX` and `MXN`.

Totals are computed server-side from `lineItems` and tax settings. You can override displayed totals with:

```json
{
  "totals": {
    "subtotal": 5300,
    "tax": 848,
    "total": 6148
  }
}
```

## Logo

The Rockland logo lives at [`assets/rockland-logo.png`](assets/rockland-logo.png). [`src/logo-data.ts`](src/logo-data.ts) bundles that PNG for the PDF renderer.

## Reusing the PDF Renderer

If you want to extract the PDF generation into another app, start with
[`docs/pdf-generation.md`](docs/pdf-generation.md). The renderer is concentrated
in `src/simple-pdf.ts` and only needs the quote data model plus logo bytes.
