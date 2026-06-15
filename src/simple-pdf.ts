import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { rocklandLogoPngDataUri } from "./logo-data";
import { calculateTotals, formatMoney, type QuoteRequest } from "./quote-schema";

const pageWidth = 612;
const pageHeight = 792;

const colors = {
  ink: rgb(0.18, 0.18, 0.18),
  muted: rgb(0.45, 0.45, 0.45),
  rule: rgb(0.65, 0.65, 0.65),
  header: rgb(0.18, 0.18, 0.18),
  tableLight: rgb(0.80, 0.80, 0.80),
  tableMid: rgb(0.65, 0.65, 0.65),
  white: rgb(1, 1, 1)
};

const priceTable = {
  x: 328,
  splitX: 494,
  width: 256,
  rowHeight: 36,
  separator: 0.75
};

type Fonts = {
  regular: PDFFont;
  bold: PDFFont;
};

export async function renderSimpleQuotePdf(quote: QuoteRequest): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([pageWidth, pageHeight]);
  const fonts = {
    regular: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold)
  };
  const logo = await doc.embedPng(dataUriToBytes(rocklandLogoPngDataUri));
  const totals = calculateTotals(quote);

  page.drawRectangle({ x: 0, y: 720, width: pageWidth, height: 72, color: colors.header });
  page.drawImage(logo, { x: 36, y: 731, width: 188, height: 47 });
  text(page, fonts, "FOLIO DE PROPUESTA", 430, 756, 8, true, colors.white);
  text(page, fonts, quote.proposal.folio, 430, 744, 8.5, false, colors.white);

  text(page, fonts, quote.proposal.title, 32, 648, 32, true);
  line(page, 32, 618, 580, 618, colors.ink, 1.25);
  textCentered(page, fonts, `Propuesta valida hasta ${quote.proposal.validUntil}`, 306, 596, 12, true);
  if (quote.proposal.priceChangeNote) {
    textCentered(page, fonts, quote.proposal.priceChangeNote, 306, 578, 7.5, false, colors.muted);
  }

  const headerRuleY = 526;
  sectionLabel(page, fonts, "EVENTO", 30, 536);
  text(page, fonts, quote.event.type, 30, 500, 17, true);
  text(page, fonts, quote.event.serviceTitle, 30, 480, 9.5);
  sectionLabel(page, fonts, "DETALLES DEL EVENTO", 30, 448);
  detailBox(page, fonts, 30, 350, quote);
  sectionLabel(page, fonts, "INCLUIDO", 30, 296);
  line(page, 30, 286, 286, 286, colors.rule, 0.75);
  quote.includedItems.forEach((item, index) => text(page, fonts, item, 30, 266 - index * 20, 11.5));

  textCentered(page, fonts, "DESCRIPCION", (priceTable.x + priceTable.splitX) / 2, 536, 8, true);
  textCentered(page, fonts, "PRECIO", (priceTable.splitX + priceTable.x + priceTable.width) / 2, 536, 8, true);
  line(page, 30, headerRuleY, 306, headerRuleY, colors.rule, 0.75);
  line(page, 306, headerRuleY, 584, headerRuleY, colors.rule, 0.75);
  let rowY = 486;
  quote.lineItems.forEach((item) => {
    priceRow(page, fonts, rowY, item.description, formatMoney(item.amount, quote));
    rowY -= priceTable.rowHeight;
  });
  priceRow(page, fonts, rowY, "SUBTOTAL", formatMoney(totals.subtotal, quote), true);
  rowY -= priceTable.rowHeight;
  priceRow(page, fonts, rowY, quote.tax.label, formatMoney(totals.tax, quote), true);
  rowY -= priceTable.rowHeight;
  totalRow(page, fonts, rowY, formatMoney(totals.total, quote));

  const paymentNote = quote.paymentTerms.note
    ?? `Una vez aceptada la propuesta, se solicita un anticipo del ${quote.paymentTerms.depositPercent}% para apartar la fecha. El saldo restante se liquida el día del evento.`;
  wrapText(page, fonts, paymentNote, 360, rowY - 38, 190, 10, 13, true);

  text(page, fonts, quote.company.name, 32, 70, 9);
  text(page, fonts, quote.company.phone, 32, 54, 9);
  text(page, fonts, quote.company.email.toUpperCase(), 32, 38, 9);
  textRightAligned(page, fonts, "PROPUESTO A:", priceTable.x + priceTable.width, 76, 13, true);
  textRightAligned(page, fonts, quote.preparedFor, priceTable.x + priceTable.width, 46, 9);
  line(page, 360, 38, pageWidth, 38, colors.muted, 2);

  return doc.save();
}

function detailBox(page: PDFPage, fonts: Fonts, x: number, y: number, quote: QuoteRequest) {
  line(page, x, y + 80, x + 256, y + 80, colors.rule, 0.75);
  line(page, x + 128, y, x + 128, y + 80, colors.rule, 0.75);
  line(page, x, y + 40, x + 256, y + 40, colors.rule, 0.75);
  detail(page, fonts, "FECHA", quote.event.date, x + 64, y + 54);
  detail(page, fonts, "HORARIO", quote.event.time, x + 192, y + 54);
  detail(page, fonts, "ENSAYO", quote.event.rehearsal ?? "N/A", x + 64, y + 14);
  detail(page, fonts, "LUGAR", quote.event.venue, x + 192, y + 14);
}

function detail(page: PDFPage, fonts: Fonts, label: string, value: string, x: number, y: number) {
  textCentered(page, fonts, label, x, y + 16, 7, true, colors.muted);
  textCentered(page, fonts, value, x, y, 14, true);
}

function priceRow(page: PDFPage, fonts: Fonts, y: number, label: string, amount: string, summary = false) {
  const color = summary ? colors.tableMid : colors.tableLight;
  const labelSize = summary ? 9 : 9.5;
  page.drawRectangle({ x: priceTable.x, y, width: priceTable.width, height: priceTable.rowHeight, color });
  line(page, priceTable.x, y + priceTable.rowHeight, priceTable.x + priceTable.width, y + priceTable.rowHeight, colors.white, priceTable.separator);
  line(page, priceTable.splitX, y, priceTable.splitX, y + priceTable.rowHeight, colors.white, priceTable.separator);
  wrapTextCenteredVertically(page, fonts, label, priceTable.x + 14, y, 138, priceTable.rowHeight, labelSize, 11, summary);
  textRightAligned(page, fonts, amount, priceTable.x + priceTable.width - 14, centeredTextY(y, priceTable.rowHeight, 9.5), 9.5, true);
}

function totalRow(page: PDFPage, fonts: Fonts, y: number, total: string) {
  page.drawRectangle({ x: priceTable.x, y, width: priceTable.width, height: 42, color: colors.header });
  line(page, priceTable.x, y + 42, priceTable.x + priceTable.width, y + 42, colors.white, priceTable.separator);
  line(page, priceTable.splitX, y, priceTable.splitX, y + 42, colors.white, priceTable.separator);
  textRightAligned(page, fonts, "TOTAL", 480, centeredTextY(y, 42, 16), 16, true, colors.white);
  textRightAligned(page, fonts, total, priceTable.x + priceTable.width - 14, centeredTextY(y, 42, 16), 16, true, colors.white);
}

function textRightAligned(page: PDFPage, fonts: Fonts, value: string, x: number, y: number, size: number, bold = false, color = colors.ink) {
  const font = bold ? fonts.bold : fonts.regular;
  const cleanValue = clean(value);
  text(page, fonts, cleanValue, x - font.widthOfTextAtSize(cleanValue, size), y, size, bold, color);
}

function wrapText(page: PDFPage, fonts: Fonts, value: string, x: number, y: number, maxWidth: number, size: number, lineHeight: number, centered = false, bold = false) {
  const lines = wrapLines(value, maxWidth, size);

  lines.forEach((lineText, index) => {
    if (centered) {
      textCentered(page, fonts, lineText, x + maxWidth / 2, y - index * lineHeight, size, bold);
    } else {
      text(page, fonts, lineText, x, y - index * lineHeight, size, bold);
    }
  });
}

function wrapTextCenteredVertically(page: PDFPage, fonts: Fonts, value: string, x: number, y: number, maxWidth: number, height: number, size: number, lineHeight: number, bold = false) {
  const lines = wrapLines(value, maxWidth, size);
  const blockHeight = size + (lines.length - 1) * lineHeight;
  const firstLineY = y + (height + blockHeight) / 2 - size;

  lines.forEach((lineText, index) => {
    textCentered(page, fonts, lineText, x + maxWidth / 2, firstLineY - index * lineHeight, size, bold);
  });
}

function wrapLines(value: string, maxWidth: number, size: number): string[] {
  const words = clean(value).split(/\s+/);
  const lines: string[] = [];
  let current = "";
  const maxChars = Math.max(12, Math.floor(maxWidth / (size * 0.5)));

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }

  if (current) {
    lines.push(current);
  }

  return lines;
}

function centeredTextY(y: number, height: number, size: number): number {
  return y + (height - size) / 2;
}

function sectionLabel(page: PDFPage, fonts: Fonts, value: string, x: number, y: number) {
  text(page, fonts, spaced(value), x, y, 7.5, true);
}

function clean(value: string): string {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
}

function spaced(value: string): string {
  return value.split("").join(" ");
}

function text(page: PDFPage, fonts: Fonts, value: string, x: number, y: number, size: number, bold = false, color = colors.ink) {
  page.drawText(clean(value), {
    x,
    y,
    size,
    font: bold ? fonts.bold : fonts.regular,
    color
  });
}

function textCentered(page: PDFPage, fonts: Fonts, value: string, x: number, y: number, size: number, bold = false, color = colors.ink) {
  const font = bold ? fonts.bold : fonts.regular;
  const cleanValue = clean(value);
  text(page, fonts, cleanValue, x - font.widthOfTextAtSize(cleanValue, size) / 2, y, size, bold, color);
}

function line(page: PDFPage, x1: number, y1: number, x2: number, y2: number, color = colors.rule, thickness = 1) {
  page.drawLine({
    start: { x: x1, y: y1 },
    end: { x: x2, y: y2 },
    color,
    thickness
  });
}

function dataUriToBytes(dataUri: string): Uint8Array {
  const base64 = dataUri.split(",")[1];
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);

  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }

  return bytes;
}
