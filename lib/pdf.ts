export class PdfIssue extends Error {}
export async function readPdf(file: Blob) {
  if (file.size > 10 * 1024 * 1024) throw new PdfIssue("Choose a PDF smaller than 10 MB.");
  const data = new Uint8Array(await file.arrayBuffer());
  if (new TextDecoder().decode(data.slice(0, 5)) !== "%PDF-")
    throw new PdfIssue("This file is not a PDF.");
  const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
  if (typeof window !== "undefined") pdf.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const task = pdf.getDocument({
    data,
    isEvalSupported: false,
    disableFontFace: true,
    verbosity: 0,
  });
  try {
    const doc = await task.promise;
    if (doc.numPages > 50) throw new PdfIssue("Choose a PDF with 50 pages or fewer.");
    const pages: string[] = [];
    let length = 0;
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      const text = content.items
        .map((i) => ("str" in i ? i.str + (i.hasEOL ? "\n" : " ") : ""))
        .join("")
        .trim();
      length += text.length;
      if (length > 300000) throw new PdfIssue("Too much text. Try a shorter document.");
      pages.push(text);
      page.cleanup();
    }
    if (!pages.some(Boolean))
      throw new PdfIssue(
        "No selectable text found. Run OCR on the scan first or enter the contract manually.",
      );
    return pages;
  } catch (e) {
    if (e instanceof PdfIssue) throw e;
    if (e instanceof Error && e.name === "PasswordException")
      throw new PdfIssue("Choose an unlocked PDF.");
    throw new PdfIssue("Could not read this PDF. Try exporting a fresh copy.");
  } finally {
    await task.destroy();
  }
}
