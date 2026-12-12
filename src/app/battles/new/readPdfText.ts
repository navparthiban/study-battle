const MAX_PDF_BYTES = 50 * 1024 * 1024;
const MAX_PDF_PAGES = 300;

export class PdfReadError extends Error {}

/**
 * Pulls the text out of a PDF in the browser, so large slide decks never have
 * to be uploaded to the server (Vercel rejects requests over 4.5 MB).
 */
export async function readPdfText(file: File): Promise<string> {
  if (file.size > MAX_PDF_BYTES) {
    throw new PdfReadError("That PDF is over 50 MB. Try a smaller file or paste the notes instead.");
  }

  // Loaded only when someone picks a PDF, so the page itself stays small.
  const { extractText, getDocumentProxy } = await import("unpdf");

  let pdf;
  try {
    pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
  } catch {
    throw new PdfReadError("We couldn't open that file. Make sure it's a PDF.");
  }

  if (pdf.numPages > MAX_PDF_PAGES) {
    throw new PdfReadError(
      `That PDF has ${pdf.numPages} pages. Upload ${MAX_PDF_PAGES} pages or fewer, such as one lecture at a time.`,
    );
  }

  const { text } = await extractText(pdf, { mergePages: true });
  if (text.trim().length === 0) {
    throw new PdfReadError(
      "We couldn't find any text in that PDF. It may be scanned images of pages. Try pasting the notes instead.",
    );
  }
  return text;
}
