"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, FilePlus2, BookOpen, MessagesSquare, X } from "lucide-react";
import { answer, chunks, citedDraft, type Answer, type DocumentText } from "../lib/retrieval";
import { loadModel, generate } from "../lib/local-model";
import { readPdf, PdfIssue } from "../lib/pdf";
import type { Contract } from "../db/store";

type Turn = Answer & { question: string; ai?: string; note?: string };
type Model = Awaited<ReturnType<typeof loadModel>>;
export function Assistant({
  rows,
  today,
  demo,
}: {
  rows: Contract[];
  today: string;
  demo: boolean;
}) {
  const [docs, setDocs] = useState<DocumentText[]>([]);
  const [scope, setScope] = useState("records");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<number>();
  const [ready, setReady] = useState(false);
  const engine = useRef<Model | null>(null);
  const request = useRef<AbortController | null>(null);
  const chat = useRef<HTMLDivElement>(null);
  const pdf = scope === "pdf" || scope.startsWith("doc:");
  const sources = useMemo(
    () => chunks(scope.startsWith("doc:") ? docs.filter((_, i) => scope === "doc:" + i) : docs),
    [docs, scope],
  );
  const suggestions = pdf
    ? ["When are invoices payable?", "What is the notice period?", "Does it renew automatically?"]
    : [
        "What is my total annual spend?",
        "Which notice deadlines are within 30 days?",
        "How much can I save on unused seats?",
        "Which contracts renew automatically?",
      ];
  useEffect(
    () => () => {
      request.current?.abort();
      void engine.current?.exit().catch(() => {});
      engine.current = null;
    },
    [],
  );
  useEffect(() => {
    if (chat.current) chat.current.scrollTop = chat.current.scrollHeight;
  }, [turns, busy]);
  function changeScope(value: string) {
    setScope(value);
    setTurns([]);
    setError("");
    setQuery("");
  }
  async function attach(file?: File) {
    setError("");
    setBusy("Reading PDF…");
    try {
      if (docs.length >= 5)
        throw new PdfIssue("Remove a document before adding another. The limit is five PDFs.");
      const name = file?.name ?? "pactlens-sample.pdf";
      if (docs.some((d) => d.name === name))
        throw new PdfIssue("This file name is already in your sources.");
      const pages = await readPdf(file ?? (await (await fetch("/pactlens-sample.pdf")).blob()));
      setDocs([...docs, { name, pages }]);
      changeScope("pdf");
      if (pages.some((p) => !p))
        setError("Some pages have no selectable text and will be skipped.");
    } catch (e) {
      setError(e instanceof PdfIssue ? e.message : "Unable to open the PDF. Please try again.");
    } finally {
      setBusy("");
    }
  }
  async function enable() {
    const abort = new AbortController();
    request.current = abort;
    setError("");
    setProgress(0);
    try {
      const model = await loadModel(abort.signal, setProgress);
      if (abort.signal.aborted) {
        await model.exit();
        return;
      }
      engine.current = model;
      setReady(true);
    } catch {
      if (!abort.signal.aborted)
        setError(
          "Local AI could not load. Check network and storage, or try a current Chrome browser. Source search still works.",
        );
    } finally {
      setProgress(undefined);
    }
  }
  async function ask(raw: string) {
    const question = raw.trim();
    if (!question || busy) return;
    setQuery("");
    setError("");
    const records = scope.startsWith("row:") ? rows.filter((r) => scope === "row:" + r.id) : rows;
    const result: Turn = {
      question,
      ...answer(question, records, today, sources, pdf ? "pdf" : "records"),
    };
    if (result.kind === "passages" && engine.current) {
      setBusy("Drafting a local answer…");
      try {
        const text = await generate(engine.current, question, result.sources);
        result.ai = citedDraft(text, result.sources);
        if (!result.ai)
          result.note =
            "The model draft could not be verified. Showing the closest excerpt instead.";
      } catch {
        result.note = "Generation failed. The matching passages are still available.";
      } finally {
        setBusy("");
      }
    }
    setTurns((previous) => [...previous.slice(-19), result]);
  }
  return (
    <div className="assistant">
      <section>
        <div>
          <small>{demo ? "DEMO WORKSPACE" : "MY WORKSPACE"}</small>
          <h1>Contract assistant</h1>
        </div>
        <button className="switch" disabled={!!busy || !turns.length} onClick={() => setTurns([])}>
          Clear chat
        </button>
      </section>
      <p>
        Ask about saved terms or search original clauses in a PDF. Changing sources clears the
        conversation.
      </p>
      <div className="qa-grid">
        <aside className="panel">
          <h2>
            <BookOpen size={19} /> Sources
          </h2>
          <label>
            Search in
            <select disabled={!!busy} value={scope} onChange={(e) => changeScope(e.target.value)}>
              <option value="records">All saved records ({rows.length})</option>
              {rows.map((r) => (
                <option key={r.id} value={"row:" + r.id}>
                  {r.vendor} · {r.end}
                </option>
              ))}
              {!!docs.length && <option value="pdf">All attached PDFs ({docs.length})</option>}
              {docs.map((d, i) => (
                <option key={d.name} value={"doc:" + i}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <label className="attach">
            <FilePlus2 size={17} />
            Attach PDF
            <input
              type="file"
              accept=".pdf,application/pdf"
              aria-label="Attach PDF"
              disabled={!!busy || docs.length >= 5}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void attach(file);
              }}
            />
          </label>
          {!docs.some((d) => d.name === "pactlens-sample.pdf") && (
            <button
              className="switch"
              disabled={!!busy || docs.length >= 5}
              onClick={() => attach()}
            >
              Try sample PDF
            </button>
          )}
          {docs.map((d, i) => (
            <div className="doc" key={d.name}>
              <span>
                {d.name} · {d.pages.length} p.
              </span>
              <button
                aria-label={"Remove " + d.name}
                className="icon"
                disabled={!!busy}
                onClick={() => {
                  setDocs(docs.filter((_, j) => j !== i));
                  changeScope(docs.length > 1 ? "pdf" : "records");
                }}
              >
                <X size={15} />
              </button>
            </div>
          ))}
          <p>
            Up to five PDFs, 10 MB each. Attachments and chat clear when you leave this view or
            switch workspaces.
          </p>
          <hr />
          <h2>Local AI</h2>
          <p>
            {ready
              ? "Qwen is ready to draft answers from PDF excerpts."
              : "Optional Qwen 2.5 0.5B model for PDF answers. Downloads about 491 MB from Hugging Face and runs in your browser."}
          </p>
          {!ready &&
            (progress === undefined ? (
              <button onClick={enable} disabled={!!busy}>
                Enable local AI
              </button>
            ) : (
              <>
                <progress max={100} value={progress} />
                <button className="switch" onClick={() => request.current?.abort()}>
                  Cancel · {progress}%
                </button>
              </>
            ))}
        </aside>
        <div className="panel conversation">
          <div className="history" ref={chat} role="log" aria-label="Answers">
            {!turns.length && (
              <div className="welcome">
                <MessagesSquare size={34} />
                <h2>{pdf ? "Ask about the attached text" : "What would you like to check?"}</h2>
                <p>
                  {pdf
                    ? ready
                      ? "Local AI uses the matching excerpts below each answer."
                      : "Search returns exact excerpts. Enable local AI to add a draft answer."
                    : "Totals and dates use your saved fields. Attach a PDF to check the original terms."}
                </p>
                {suggestions.map((q) => (
                  <button key={q} className="question" disabled={!!busy} onClick={() => ask(q)}>
                    {q}
                  </button>
                ))}
              </div>
            )}
            {turns.map((t, i) => (
              <div className="turn" key={i}>
                <div className="asked">{t.question}</div>
                <small>
                  {t.ai
                    ? "LOCAL AI · CHECK AGAINST SOURCES"
                    : t.kind === "records"
                      ? "SAVED RECORDS"
                      : t.kind === "empty"
                        ? "INSUFFICIENT EVIDENCE"
                        : "PDF SEARCH"}
                </small>
                <p>{t.ai ?? t.text}</p>
                {t.note && <p>{t.note}</p>}
                {!!t.sources.length && (
                  <details open={t.kind === "passages"}>
                    <summary>Sources ({t.sources.length})</summary>
                    {t.sources.map((s, j) => (
                      <blockquote key={j}>
                        <div>
                          [{j + 1}] {s.label}
                          {s.page ? " · Page " + s.page : ""}
                        </div>
                        {s.text}
                      </blockquote>
                    ))}
                  </details>
                )}
              </div>
            ))}
            {busy && <p role="status">{busy}</p>}
          </div>
          {error && <p role="alert">{error}</p>}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void ask(query);
            }}
          >
            <input
              aria-label="Question"
              disabled={!!busy}
              placeholder={pdf ? "Ask about these PDFs…" : "Ask about your records…"}
              maxLength={400}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button aria-label="Ask" disabled={!query.trim() || !!busy}>
              <ArrowUp size={19} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
