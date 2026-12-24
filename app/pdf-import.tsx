"use client";
import { useRef, useState } from "react";
import { FileUp, X } from "lucide-react";
import { extract, type Draft, type Finding } from "../lib/extract";
import { readPdf, PdfIssue } from "../lib/pdf";

export type Review = { name: string; draft: Draft; missingPages: number[] };
export function Evidence({ items }: { items?: Finding[] }) {
  return (
    <span className="source">
      {!items?.length ? (
        "No reliable match. Enter this manually."
      ) : (
        <>
          {items.length > 1 && <b>Conflicting values. Check the original.</b>}
          {items.map((item) => (
            <span key={item.value + item.unit}>
              Page {item.page} · “{item.quote}”
            </span>
          ))}
        </>
      )}
    </span>
  );
}

export function ImportPdf({
  disabled,
  review,
}: {
  disabled: boolean;
  review: (data: Review) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const run = useRef(0);
  async function analyze(file?: File) {
    const id = ++run.current;
    setReading(true);
    setError("");
    try {
      const source = file ? file : await (await fetch("/pactlens-sample.pdf")).blob();
      const pages = await readPdf(source);
      if (run.current !== id) return;
      const draft = extract(pages);
      dialog.current?.close();
      review({
        draft,
        name: file?.name ?? "pactlens-sample.pdf",
        missingPages: pages.flatMap((p, i) => (p ? [] : [i + 1])),
      });
    } catch (e) {
      if (id === run.current)
        setError(
          e instanceof PdfIssue ? e.message : "Could not open this document. Try another PDF.",
        );
    } finally {
      if (id === run.current) setReading(false);
    }
  }
  return (
    <>
      <button
        className="switch"
        disabled={disabled}
        onClick={() => {
          setError("");
          dialog.current?.showModal();
        }}
      >
        <FileUp size={18} />
        Import PDF
      </button>
      <dialog
        aria-label="Import PDF"
        ref={dialog}
        onClose={() => {
          run.current++;
          setReading(false);
        }}
      >
        <section>
          <h2>Import a contract</h2>
          <button className="icon" aria-label="Close" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </section>
        <p>Your PDF stays in this browser. Check the suggested fields before saving.</p>
        <label className="pdfpick">
          <FileUp />
          <span>Choose a PDF</span>
          <input
            aria-label="Choose a PDF"
            type="file"
            accept=".pdf,application/pdf"
            disabled={reading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void analyze(file);
            }}
          />
        </label>
        <p>English or German · Selectable text · Up to 10 MB and 50 pages</p>
        {reading && <p role="status">Reading pages and matching clauses…</p>}
        {error && <p role="alert">{error}</p>}
        <button className="switch" disabled={reading} onClick={() => analyze()}>
          Try a sample PDF
        </button>
      </dialog>
    </>
  );
}
