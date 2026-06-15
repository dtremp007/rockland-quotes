# Contributing

Thanks for helping improve Rockland Quotes.

## Workflow

This project is deployed by the maintainer. If you want to contribute without
self-hosting it:

1. Fork the GitHub repository.
2. Create a branch for your change.
3. Make the change locally.
4. Run the checks listed below.
5. Open a pull request.

After the pull request is reviewed and merged, the maintainer will deploy the
change to Cloudflare.

## Local Setup

Install dependencies:

```sh
npm install
```

Create a local `.dev.vars` file with a token for the PDF endpoint:

```sh
PDF_API_TOKEN=dev-token
```

Start the Worker locally:

```sh
npm run dev
```

Generate a sample PDF while the dev server is running:

```sh
PDF_API_TOKEN=dev-token npm run smoke:pdf
```

## Checks

Run TypeScript checking before opening a pull request:

```sh
npm run typecheck
```

For PDF layout changes, also run `npm run smoke:pdf` and inspect the generated
`quote.pdf`.

## Useful Docs

- [README](README.md): project overview and setup.
- [PDF endpoint](docs/pdf-endpoint.md): API contract for generating quote PDFs.
- [PDF generation guide](docs/pdf-generation.md): how the renderer works and how
  to extract it into another app.

## Secrets

Do not commit real API tokens, Cloudflare credentials, generated PDFs, or local
Wrangler state. The public repository should contain code, sample data, and docs
only.
