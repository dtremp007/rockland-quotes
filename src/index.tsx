import { ZodError } from "zod";
import { quoteRequestSchema, type QuoteRequest } from "./quote-schema";
import { renderSimpleQuotePdf } from "./simple-pdf";
import type { Env } from "./env";

const jsonHeaders = {
  "content-type": "application/json; charset=utf-8",
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET,POST,OPTIONS",
  "access-control-allow-headers": "authorization,content-type"
};

export default {
  async fetch(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: jsonHeaders });
    }

    if (request.method === "GET" && url.pathname === "/health") {
      return json({ ok: true, service: "rockland-quotes" });
    }

    if (request.method === "POST" && url.pathname === "/quotes/pdf") {
      const authError = requireBearerToken(request, env);
      if (authError) {
        return authError;
      }

      return createQuotePdf(request);
    }

    return json({
      error: "not_found",
      message: "Use GET /health or POST /quotes/pdf."
    }, 404);
  }
};

function requireBearerToken(request: Request, env: Env): Response | null {
  if (!env.PDF_API_TOKEN) {
    console.error("PDF_API_TOKEN is not configured.");
    return json({
      error: "server_misconfigured",
      message: "PDF API token is not configured."
    }, 500);
  }

  const authorization = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${env.PDF_API_TOKEN}`;

  if (authorization !== expected) {
    return json({
      error: "unauthorized",
      message: "Provide a valid bearer token in the Authorization header."
    }, 401);
  }

  return null;
}

async function createQuotePdf(request: Request): Promise<Response> {
  try {
    const payload = await request.json();
    const quote = quoteRequestSchema.parse(payload);
    const pdfBody = await renderQuotePdf(quote);
    const filename = buildFilename(quote.proposal.folio, quote.preparedFor);

    return new Response(pdfBody, {
      headers: {
        "content-type": "application/pdf",
        "content-disposition": `inline; filename="${filename}"`,
        "cache-control": "no-store",
        "access-control-allow-origin": "*"
      }
    });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return json({
        error: "invalid_json",
        message: "Request body must be valid JSON."
      }, 400);
    }

    if (error instanceof ZodError) {
      return json({
        error: "invalid_quote",
        message: "Quote payload is missing required fields or contains invalid values.",
        issues: error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message
        }))
      }, 400);
    }

    console.error(error);
    return json({
      error: "pdf_generation_failed",
      message: "The quote PDF could not be generated."
    }, 500);
  }
}

async function renderQuotePdf(quote: QuoteRequest): Promise<Blob | ArrayBuffer> {
  const pdfBytes = await renderSimpleQuotePdf(quote);
  const body = new ArrayBuffer(pdfBytes.byteLength);
  new Uint8Array(body).set(pdfBytes);
  return body;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body, null, 2), {
    status,
    headers: jsonHeaders
  });
}

function buildFilename(folio: string, preparedFor: string): string {
  const safeFolio = slugPart(folio) || "quote";
  const safeRecipient = slugPart(preparedFor);
  return `${safeFolio}${safeRecipient ? `-${safeRecipient}` : ""}.pdf`;
}

function slugPart(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}
