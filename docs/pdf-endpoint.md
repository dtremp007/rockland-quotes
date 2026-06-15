# Rockland Quote PDF Endpoint

This document explains how to use the internal Cloudflare Worker endpoint that generates Rockland quote PDFs from JSON.

## Production Endpoint

Base URL:

```text
https://rockland-quotes.ddrempti.workers.dev
```

PDF endpoint:

```text
POST https://rockland-quotes.ddrempti.workers.dev/quotes/pdf
```

Health endpoint:

```text
GET https://rockland-quotes.ddrempti.workers.dev/health
```

## Authentication

`POST /quotes/pdf` requires a bearer token. The Worker compares the request
header against the `PDF_API_TOKEN` secret configured in Cloudflare.

Send the token in the `Authorization` header:

```text
Authorization: Bearer <PDF_API_TOKEN>
```

The health endpoint does not require authentication.

## Quick Test

Generate a PDF with `curl` using a complete inline sample payload:

```sh
curl -sS -X POST 'https://rockland-quotes.ddrempti.workers.dev/quotes/pdf' \
  -H "authorization: Bearer $PDF_API_TOKEN" \
  -H 'content-type: application/json' \
  --data-binary '{
    "proposal": {
      "folio": "RM-14042026-0130",
      "validUntil": "28 de ABRIL del 2026",
      "priceChangeNote": "sujeto a cambios de precio sin previo aviso",
      "title": "PROPUESTA DE PROYECTO"
    },
    "preparedFor": "Sebastian",
    "event": {
      "type": "BODA",
      "serviceTitle": "RENTA Y MANEJO DE EQUIPO DE AUDIO",
      "date": "25 June 2026",
      "time": "5 PM",
      "venue": "Salon mirador",
      "rehearsal": "si"
    },
    "includedItems": [
      "2x Bocinas",
      "1x Mezcladora",
      "1x Micrófonos",
      "Reproducción de audio",
      "Servicio e instalación de equipo",
      "Viáticos"
    ],
    "lineItems": [
      {
        "description": "Renta de equipo de Audio",
        "amount": 3000
      },
      {
        "description": "Servicio de instalación y manejo de equipo",
        "amount": 1950
      },
      {
        "description": "Viáticos",
        "amount": 350
      }
    ],
    "tax": {
      "label": "IMPUESTOS (16% IVA)",
      "amount": 848
    },
    "paymentTerms": {
      "depositPercent": 50,
      "note": "Una vez aceptada la propuesta, se solicita un anticipo del 50% para apartar la fecha. El saldo restante se liquida el día del evento."
    },
    "company": {
      "name": "ROCKLAND MEDIA ASSOCIATES, S.A. DE C.V.",
      "phone": "+52 (625) 197 - 6088",
      "email": "info@rocklandmedia.com.mx"
    },
    "locale": "es-MX",
    "currency": "MXN"
  }' \
  -o quote.pdf
```

Expected result:

- HTTP status: `200`
- `Content-Type: application/pdf`
- `Cache-Control: no-store`
- A PDF file written to `quote.pdf`

## Request Body

Send JSON with these top-level fields:

- `proposal`: Proposal metadata.
- `preparedFor`: Client or recipient name.
- `event`: Event details.
- `includedItems`: List of included services or equipment.
- `lineItems`: Billable quote rows.
- `tax`: Tax label and either a tax rate or explicit tax amount.
- `paymentTerms`: Deposit percentage and optional payment note.
- `company`: Company name, phone, and email.
- `locale`: Optional locale for money formatting. Defaults to `es-MX`.
- `currency`: Optional three-letter currency code. Defaults to `MXN`.

Complete example:

```json
{
  "proposal": {
    "folio": "RM-14042026-0130",
    "validUntil": "28 de ABRIL del 2026",
    "priceChangeNote": "sujeto a cambios de precio sin previo aviso",
    "title": "PROPUESTA DE PROYECTO"
  },
  "preparedFor": "Sebastian",
  "event": {
    "type": "BODA",
    "serviceTitle": "RENTA Y MANEJO DE EQUIPO DE AUDIO",
    "date": "25 June 2026",
    "time": "5 PM",
    "venue": "Salon mirador",
    "rehearsal": "si"
  },
  "includedItems": [
    "2x Bocinas",
    "1x Mezcladora",
    "1x Micrófonos",
    "Reproducción de audio",
    "Servicio e instalación de equipo",
    "Viáticos"
  ],
  "lineItems": [
    {
      "description": "Renta de equipo de Audio",
      "amount": 3000
    },
    {
      "description": "Servicio de instalación y manejo de equipo",
      "amount": 1950
    },
    {
      "description": "Viáticos",
      "amount": 350
    }
  ],
  "tax": {
    "label": "IMPUESTOS (16% IVA)",
    "amount": 848
  },
  "paymentTerms": {
    "depositPercent": 50,
    "note": "Una vez aceptada la propuesta, se solicita un anticipo del 50% para apartar la fecha. El saldo restante se liquida el día del evento."
  },
  "company": {
    "name": "ROCKLAND MEDIA ASSOCIATES, S.A. DE C.V.",
    "phone": "+52 (625) 197 - 6088",
    "email": "info@rocklandmedia.com.mx"
  },
  "locale": "es-MX",
  "currency": "MXN"
}
```

## Field Details

### `proposal`

- `folio`: Required string. Used in the generated filename.
- `validUntil`: Required string. Displayed as the quote validity date.
- `priceChangeNote`: Optional string. Displayed below the validity line.
- `title`: Optional string. Defaults to `PROPUESTA DE PROYECTO`.

### `event`

- `type`: Required string, for example `BODA`.
- `serviceTitle`: Required string.
- `date`: Required string.
- `time`: Required string.
- `venue`: Required string.
- `rehearsal`: Optional string.

### `lineItems`

Each line item requires:

- `description`: Required string.
- `amount`: Required non-negative number.

The server computes the subtotal from `lineItems`.

### `tax`

Use either an explicit amount:

```json
{
  "tax": {
    "label": "IMPUESTOS (16% IVA)",
    "amount": 848
  }
}
```

Or a rate:

```json
{
  "tax": {
    "label": "IMPUESTOS (16% IVA)",
    "rate": 0.16
  }
}
```

If omitted, tax defaults to a `16%` rate with label `IMPUESTOS (16% IVA)`.

### `totals`

Normally totals are calculated server-side:

```text
subtotal = sum(lineItems.amount)
tax = tax.amount or subtotal * tax.rate
total = subtotal + tax
```

If needed, displayed totals can be overridden:

```json
{
  "totals": {
    "subtotal": 5300,
    "tax": 848,
    "total": 6148
  }
}
```

## Response

Successful PDF responses include:

```text
HTTP/2 200
Content-Type: application/pdf
Content-Disposition: inline; filename="<folio>-<prepared-for>.pdf"
Cache-Control: no-store
```

The response body is the raw PDF. Save it directly as a `.pdf` file.

## Error Responses

Missing or invalid token:

```json
{
  "error": "unauthorized",
  "message": "Provide a valid bearer token in the Authorization header."
}
```

Invalid JSON:

```json
{
  "error": "invalid_json",
  "message": "Request body must be valid JSON."
}
```

Invalid quote payload:

```json
{
  "error": "invalid_quote",
  "message": "Quote payload is missing required fields or contains invalid values.",
  "issues": [
    {
      "path": "company.email",
      "message": "Invalid email"
    }
  ]
}
```

PDF generation failure:

```json
{
  "error": "pdf_generation_failed",
  "message": "The quote PDF could not be generated."
}
```

## JavaScript Example

```js
import { writeFile } from "node:fs/promises";

const endpoint = "https://rockland-quotes.ddrempti.workers.dev/quotes/pdf";
const token = process.env.PDF_API_TOKEN;
const payload = {
  proposal: {
    folio: "RM-14042026-0130",
    validUntil: "28 de ABRIL del 2026",
    priceChangeNote: "sujeto a cambios de precio sin previo aviso",
    title: "PROPUESTA DE PROYECTO"
  },
  preparedFor: "Sebastian",
  event: {
    type: "BODA",
    serviceTitle: "RENTA Y MANEJO DE EQUIPO DE AUDIO",
    date: "25 June 2026",
    time: "5 PM",
    venue: "Salon mirador",
    rehearsal: "si"
  },
  includedItems: [
    "2x Bocinas",
    "1x Mezcladora",
    "1x Micrófonos",
    "Reproducción de audio",
    "Servicio e instalación de equipo",
    "Viáticos"
  ],
  lineItems: [
    {
      description: "Renta de equipo de Audio",
      amount: 3000
    },
    {
      description: "Servicio de instalación y manejo de equipo",
      amount: 1950
    },
    {
      description: "Viáticos",
      amount: 350
    }
  ],
  tax: {
    label: "IMPUESTOS (16% IVA)",
    amount: 848
  },
  paymentTerms: {
    depositPercent: 50,
    note: "Una vez aceptada la propuesta, se solicita un anticipo del 50% para apartar la fecha. El saldo restante se liquida el día del evento."
  },
  company: {
    name: "ROCKLAND MEDIA ASSOCIATES, S.A. DE C.V.",
    phone: "+52 (625) 197 - 6088",
    email: "info@rocklandmedia.com.mx"
  },
  locale: "es-MX",
  currency: "MXN"
};

const response = await fetch(endpoint, {
  method: "POST",
  headers: {
    "authorization": `Bearer ${token}`,
    "content-type": "application/json"
  },
  body: JSON.stringify(payload)
});

if (!response.ok) {
  throw new Error(`PDF request failed: ${response.status} ${await response.text()}`);
}

const pdf = Buffer.from(await response.arrayBuffer());
await writeFile("quote.pdf", pdf);
```

## Current Verification

Verified on May 6, 2026:

- `GET /health` returned `200`.
- Unauthenticated `POST /quotes/pdf` returned `401`.
- Authenticated `POST /quotes/pdf` returned `200` with `Content-Type: application/pdf`.
- The authenticated sample response was a valid PDF document.
