# PDF Generation Guide

This project generates quote PDFs inside a Cloudflare Worker using
[`pdf-lib`](https://pdf-lib.js.org/). The PDF code is intentionally plain
TypeScript so it can be copied into another app without taking the Worker
endpoint with it.

## Files to Copy

The PDF feature is split across these files:

- `src/simple-pdf.ts`: creates the PDF document, embeds fonts and the logo,
  draws the page layout, wraps text, and returns PDF bytes.
- `src/quote-schema.ts`: validates the quote payload with Zod, calculates
  totals, and formats money.
- `src/logo-data.ts`: exports the Rockland logo as a PNG data URI.
- `assets/rockland-logo.png`: source logo image.
- `fixtures/sample-quote.json`: complete example payload for testing.

If you only want the renderer, copy `simple-pdf.ts`, `quote-schema.ts`, and
your own logo data. If your app already validates requests elsewhere, you can
replace the Zod schema with your own `QuoteRequest` type as long as the shape
matches what `renderSimpleQuotePdf` expects.

## Data Flow

1. A JSON quote payload arrives at `POST /quotes/pdf`.
2. `src/index.tsx` checks the bearer token and parses JSON.
3. `quoteRequestSchema.parse(payload)` validates and applies defaults.
4. `renderSimpleQuotePdf(quote)` builds the PDF in memory.
5. The Worker returns the bytes with `Content-Type: application/pdf`.

The renderer does not read from disk or call external services at request time.
That makes it suitable for Workers, serverless functions, API routes, and
traditional Node servers.

## Renderer Contract

`renderSimpleQuotePdf` accepts a parsed `QuoteRequest` and returns `Uint8Array`:

```ts
import { renderSimpleQuotePdf } from "./simple-pdf";

const pdfBytes = await renderSimpleQuotePdf(quote);
```

In a web `Response`, return the bytes as an `ArrayBuffer` or `Uint8Array`:

```ts
return new Response(pdfBytes, {
  headers: {
    "content-type": "application/pdf",
    "content-disposition": "inline; filename=\"quote.pdf\"",
    "cache-control": "no-store"
  }
});
```

In Node, write the bytes to a file:

```ts
import { writeFile } from "node:fs/promises";
import { renderSimpleQuotePdf } from "./simple-pdf";

const pdfBytes = await renderSimpleQuotePdf(quote);
await writeFile("quote.pdf", pdfBytes);
```

## Layout Model

The document is a single US Letter page, defined in points:

```ts
const pageWidth = 612;
const pageHeight = 792;
```

`simple-pdf.ts` uses fixed coordinates because the Rockland quote design is a
structured one-page document. The main layout sections are:

- dark header band with embedded logo and folio
- proposal title and validity text
- event summary and detail grid
- included-items list
- price table with subtotal, tax, and total
- payment note and company footer

The helper functions near the bottom of the file keep the drawing code small:

- `text`, `textCentered`, and `textRightAligned` draw text.
- `wrapText` and `wrapTextCenteredVertically` split long labels.
- `priceRow` and `totalRow` draw the quote table.
- `detailBox` draws the event detail grid.
- `dataUriToBytes` converts the bundled logo into bytes for `pdf-lib`.

## Logo Handling

Cloudflare Workers cannot rely on normal filesystem reads during a request, so
the logo is bundled into `src/logo-data.ts` as a data URI. In another app you
can keep that pattern, or replace it with a runtime file read if your platform
supports it.

The important part is passing PNG bytes into `doc.embedPng`:

```ts
const logo = await doc.embedPng(dataUriToBytes(rocklandLogoPngDataUri));
```

For a different brand, replace `assets/rockland-logo.png` and regenerate
`src/logo-data.ts`, or export your own `logoPngDataUri`.

## Totals and Formatting

Totals are calculated in `src/quote-schema.ts`:

```text
subtotal = sum(lineItems.amount)
tax = tax.amount or subtotal * tax.rate
total = subtotal + tax
```

The payload may override displayed totals with `totals.subtotal`, `totals.tax`,
or `totals.total`. Currency display uses `Intl.NumberFormat` with the payload's
`locale` and `currency`, defaulting to `es-MX` and `MXN`.

## Adapting It

Common changes usually live in these spots:

- Colors and table sizing: top-level constants in `simple-pdf.ts`.
- Required payload fields: `quoteRequestSchema` in `quote-schema.ts`.
- Text labels: the draw calls inside `renderSimpleQuotePdf`.
- Filename behavior: `buildFilename` in `src/index.tsx`.
- Authentication and routing: `src/index.tsx`.

When changing the visual layout, run the smoke command and inspect the generated
PDF:

```sh
npm run dev
PDF_API_TOKEN=<local-token> npm run smoke:pdf
```

The smoke command writes `quote.pdf` in the project root.
