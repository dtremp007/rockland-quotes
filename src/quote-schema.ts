import { z } from "zod";

const moneySchema = z.number().finite().nonnegative();

export const quoteRequestSchema = z.object({
  proposal: z.object({
    folio: z.string().min(1),
    validUntil: z.string().min(1),
    priceChangeNote: z.string().min(1).optional(),
    title: z.string().min(1).default("PROPUESTA DE PROYECTO")
  }),
  preparedFor: z.string().min(1),
  event: z.object({
    type: z.string().min(1),
    serviceTitle: z.string().min(1),
    serviceSubtitle: z.string().min(1).optional(),
    date: z.string().min(1),
    time: z.string().min(1),
    venue: z.string().min(1),
    rehearsal: z.string().min(1).optional()
  }),
  includedItems: z.array(z.string().min(1)).min(1),
  lineItems: z.array(
    z.object({
      description: z.string().min(1),
      amount: moneySchema
    })
  ).min(1),
  tax: z.object({
    label: z.string().min(1).default("IMPUESTOS (16% IVA)"),
    rate: z.number().finite().min(0).max(1).optional(),
    amount: moneySchema.optional()
  }).default({ label: "IMPUESTOS (16% IVA)", rate: 0.16 }),
  totals: z.object({
    subtotal: moneySchema.optional(),
    tax: moneySchema.optional(),
    total: moneySchema.optional()
  }).optional(),
  paymentTerms: z.object({
    depositPercent: z.number().finite().min(0).max(100).default(50),
    note: z.string().min(1).optional()
  }).default({ depositPercent: 50 }),
  company: z.object({
    name: z.string().min(1),
    phone: z.string().min(1),
    email: z.string().email()
  }),
  locale: z.string().min(2).default("es-MX"),
  currency: z.string().length(3).default("MXN")
});

export type QuoteRequest = z.infer<typeof quoteRequestSchema>;

export type QuoteTotals = {
  subtotal: number;
  tax: number;
  total: number;
};

export function calculateTotals(quote: QuoteRequest): QuoteTotals {
  const lineSubtotal = quote.lineItems.reduce((sum, item) => sum + item.amount, 0);
  const subtotal = quote.totals?.subtotal ?? lineSubtotal;
  const tax = quote.totals?.tax ?? quote.tax.amount ?? subtotal * (quote.tax.rate ?? 0);
  const total = quote.totals?.total ?? subtotal + tax;

  return {
    subtotal: roundMoney(subtotal),
    tax: roundMoney(tax),
    total: roundMoney(total)
  };
}

export function formatMoney(value: number, quote: QuoteRequest): string {
  return new Intl.NumberFormat(quote.locale, {
    style: "currency",
    currency: quote.currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(value);
}

function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
