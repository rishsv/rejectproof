"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { daysUntil, readinessScore, runChecks } from "@/lib/checks";
import { LANGUAGES } from "@/lib/languages";
import { bestMatch, requiredDocNames } from "@/lib/match";
import { postFile } from "@/lib/upload";
import type { CheckResult, DocFields, Rule, StudentDoc } from "@/lib/types";
import { ACCEPT, Deadline, DocEditor, DropZone, Icon, ProgressList, ResultCard, RuleEditor, ScoreRing, fmtDate, type Progress, type Shown } from "./ui";

type NoticeResponse = { title: string; issuer: string | null; lastDate: string | null; canVerify: boolean; rules: Rule[] };
type Step = 1 | 2 | 3 | 4;
type Translation = Shown & { src: string };

const STEPS = ["Notice", "Rules", "Documents", "Result"];

// Made-up demo files served from /public/samples.
const SAMPLE_NOTICE = "01_notice_sample_scholarship_2027.pdf";
const SAMPLE_DOCS = ["02_college_id_card.png", "03_marksheet.pdf", "04_income_certificate.pdf"];
const SAMPLE_FIXES = [
  { file: "04_income_certificate_NEW.pdf", label: "New income certificate", replaces: "income" },
  { file: "03_marksheet_CORRECTED.pdf", label: "Corrected marksheet", replaces: "mark" },
  { file: "05_bonafide_certificate.pdf", label: "Bonafide certificate", replaces: null },
];

async function sampleFile(name: string): Promise<File> {
  const res = await fetch(`/samples/${name}`);
  if (!res.ok) throw new Error(`Couldn't load the sample file ${name}.`);
  const blob = await res.blob();
  return new File([blob], name, { type: name.endsWith(".pdf") ? "application/pdf" : "image/png" });
}

let idCounter = 0;
const newId = (p: string) => `${p}${Date.now().toString(36)}${idCounter++}`;
const srcKey = (r: CheckResult) => `${r.title}|${r.message}|${r.fix ?? ""}`;

export default function Home() {
  const [step, setStep] = useState<Step>(1);
  const [notice, setNotice] = useState<Omit<NoticeResponse, "rules"> | null>(null);
  const [rules, setRules] = useState<Rule[]>([]);
  const [docs, setDocs] = useState<StudentDoc[]>([]);
  const [busy, setBusy] = useState<{ title: string; items: Progress[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<CheckResult[] | null>(null);
  const [changed, setChanged] = useState<Set<string>>(new Set());
  const [sampleMode, setSampleMode] = useState(false);
  const [lang, setLang] = useState("English");
  const [tr, setTr] = useState<Record<string, Record<string, Translation>>>({});
  const [translating, setTranslating] = useState(false);

  const required = useMemo(() => requiredDocNames(rules), [rules]);
  const days = daysUntil(notice?.lastDate ?? null);
  const top = useRef<HTMLDivElement>(null);

  function go(s: Step) {
    setStep(s);
    top.current?.scrollIntoView({ behavior: "smooth" });
  }

  /* ----- Notice ----- */
  async function uploadNotice(file: File) {
    setError(null);
    setBusy({ title: "Claude is reading the rules in the notice…", items: [{ name: file.name, state: "reading" }] });
    try {
      const data = await postFile<NoticeResponse>("/api/rules", file);
      const { rules: found, ...meta } = data;
      setNotice(meta);
      setRules(found);
      setDocs([]);
      setResults(null);
      go(2);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function trySample() {
    setSampleMode(true);
    try {
      await uploadNotice(await sampleFile(SAMPLE_NOTICE));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  /* ----- Documents ----- */
  async function readDoc(file: File, requiredNow = required): Promise<StudentDoc> {
    const fields = await postFile<DocFields>("/api/extract", file);
    const isPdf = file.type === "application/pdf";
    return { ...fields, id: newId("d"), fileName: file.name, isPdf, preview: isPdf ? null : URL.createObjectURL(file), matchedAs: bestMatch(fields.doc_type, requiredNow) };
  }

  // Reads all files at the same time, so three documents take about as long as one.
  async function uploadDocs(files: File[]): Promise<StudentDoc[]> {
    setError(null);
    const items: Progress[] = files.map((f) => ({ name: f.name, state: "reading" }));
    const title = `Claude is reading ${files.length} document${files.length > 1 ? "s" : ""}…`;
    setBusy({ title, items: [...items] });
    const settled = await Promise.allSettled(
      files.map(async (f, i) => {
        try {
          return await readDoc(f);
        } finally {
          items[i] = { ...items[i], state: "done" };
          setBusy((b) => (b ? { ...b, items: [...items] } : b));
        }
      }),
    );
    const added = settled.flatMap((s) => (s.status === "fulfilled" ? [s.value] : []));
    const failed = settled.flatMap((s) => (s.status === "rejected" ? [(s.reason as Error).message] : []));
    setDocs((d) => [...d, ...added]);
    if (failed.length) setError([...new Set(failed)].join(" "));
    setBusy(null);
    return added;
  }

  async function loadSampleDocs() {
    try {
      await uploadDocs(await Promise.all(SAMPLE_DOCS.map(sampleFile)));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function replaceDoc(id: string, file: File) {
    setError(null);
    setBusy({ title: "Claude is reading the new file…", items: [{ name: file.name, state: "reading" }] });
    try {
      const fresh = await readDoc(file);
      const old = docs.find((d) => d.id === id);
      const nextDocs = docs.map((d) => (d.id === id ? { ...fresh, id, matchedAs: fresh.matchedAs ?? old?.matchedAs ?? null } : d));
      setDocs(nextDocs);
      if (results) recheck(nextDocs);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function addAndRecheck(files: File[]) {
    const added = await uploadDocs(files);
    if (results && added.length) recheck([...docs, ...added]);
  }

  async function applySampleFix(fix: (typeof SAMPLE_FIXES)[number]) {
    try {
      const file = await sampleFile(fix.file);
      const target = fix.replaces ? docs.find((d) => `${d.matchedAs ?? ""} ${d.doc_type}`.toLowerCase().includes(fix.replaces!)) : null;
      if (target) await replaceDoc(target.id, file);
      else await addAndRecheck([file]);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  /* ----- Checks ----- */
  function recheck(currentDocs = docs) {
    const before = new Map((results ?? []).map((r) => [r.id, r.status]));
    const after = runChecks(rules, currentDocs);
    // Cards whose colour changed since the last check get a short highlight.
    setChanged(new Set(before.size ? after.filter((r) => before.get(r.id) !== r.status).map((r) => r.id) : []));
    setResults(after);
    if (step !== 4) go(4);
  }

  /* ----- Translation of the fix list ----- */
  useEffect(() => {
    if (!results || lang === "English") return;
    const have = tr[lang] ?? {};
    const todo = results.filter((r) => have[r.id]?.src !== srcKey(r));
    if (todo.length === 0) return;
    let cancelled = false;
    setTranslating(true);
    fetch("/api/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ language: lang, items: todo.map((r) => ({ id: r.id, title: r.title, message: r.message, fix: r.fix })) }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Translation failed.");
        return data as { items: (Shown & { id: string })[] };
      })
      .then((data) => {
        if (cancelled) return;
        const byId = new Map(todo.map((r) => [r.id, r]));
        setTr((all) => {
          const next = { ...(all[lang] ?? {}) };
          for (const it of data.items) {
            const src = byId.get(it.id);
            if (src) next[it.id] = { title: it.title, message: it.message, fix: it.fix, src: srcKey(src) };
          }
          return { ...all, [lang]: next };
        });
      })
      .catch((e) => !cancelled && setError((e as Error).message))
      .finally(() => !cancelled && setTranslating(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results, lang]);

  function shownFor(r: CheckResult): Shown {
    const t = lang !== "English" ? tr[lang]?.[r.id] : undefined;
    return t && t.src === srcKey(r) ? t : { title: r.title, message: r.message, fix: r.fix };
  }

  const updateRule = (id: string, patch: Partial<Rule>) => setRules((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const updateDoc = (id: string, patch: Partial<StudentDoc>) => setDocs((ds) => ds.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  const missingNow = required.filter((n) => !docs.some((d) => (d.matchedAs ?? "").toLowerCase() === n.toLowerCase()));

  return (
    <div className="page" ref={top}>
      <nav className="nav">
        <button className="brand" onClick={() => go(1)}>
          <span className="logo">
            <Icon name="shield" size={18} />
          </span>
          Reject<span>Proof</span>
        </button>
        {step > 1 && (
          <ol className="steps">
            {STEPS.map((s, i) => (
              <li key={s} className={step === i + 1 ? "on" : step > i + 1 ? "done" : ""}>
                <span>{step > i + 1 ? <Icon name="check" size={12} /> : i + 1}</span>
                <em>{s}</em>
              </li>
            ))}
          </ol>
        )}
      </nav>

      <main className="wrap">
        {error && (
          <div className="alert" role="alert">
            <Icon name="alert" /> <span className="grow">{error}</span>
            <button className="icon-btn" onClick={() => setError(null)} aria-label="Dismiss">
              <Icon name="x" size={16} />
            </button>
          </div>
        )}
        {busy && <ProgressList title={busy.title} items={busy.items} />}

        {step === 1 && (
          <>
            <section className="hero">
              <div className="hero-copy">
                <span className="eyebrow">
                  <Icon name="badge" size={14} /> Built with Claude
                </span>
                <h1>
                  Don&apos;t get rejected <span className="grad">for a typo.</span>
                </h1>
                <p className="lead">
                  Scholarships, internships and exam forms get rejected over small mistakes: a name spelled differently, an old certificate, a
                  missing file. Upload the official notice and your documents. RejectProof finds the problems before you apply.
                </p>
                <div className="hero-actions">
                  <DropZone big disabled={!!busy} label="Upload the official notice" hint="PDF or photo of any notice, up to 4 MB" onFiles={(fs) => fs[0] && uploadNotice(fs[0])} />
                  <button className="sample-btn" disabled={!!busy} onClick={trySample}>
                    <span className="sample-ico">
                      <Icon name="play" size={22} />
                    </span>
                    <span className="sample-txt">
                      Try the sample case
                      <small>A made-up student with 3 hidden mistakes</small>
                    </span>
                    <Icon name="arrow" size={18} className="sample-arrow" />
                  </button>
                </div>
              </div>
              <HeroPreview />
            </section>
            <section className="features">
              <div>
                <span className="f-icon">
                  <Icon name="scan" />
                </span>
                <b>Reads any notice</b>
                <p>Not built for one scheme. Claude learns the rules from whatever notice you upload.</p>
              </div>
              <div>
                <span className="f-icon">
                  <Icon name="quote" />
                </span>
                <b>Shows its proof</b>
                <p>Every warning quotes the exact line of the notice, and the app checks that line really exists.</p>
              </div>
              <div>
                <span className="f-icon">
                  <Icon name="globe" />
                </span>
                <b>Your language</b>
                <p>Get the fix list in Hindi, Tamil, Telugu, Bengali and more.</p>
              </div>
              <div>
                <span className="f-icon">
                  <Icon name="lock" />
                </span>
                <b>Saves nothing</b>
                <p>Files go to Claude to be read and are never stored. Cover ID numbers before you upload.</p>
              </div>
            </section>
          </>
        )}

        {step === 2 && notice && (
          <section className="card">
            <div className="card-head">
              <div>
                <span className="kicker">Step 2 of 4</span>
                <h2>{notice.title}</h2>
                <p className="muted">
                  {notice.issuer && <>From {notice.issuer}. </>}Claude found {rules.length} rule{rules.length === 1 ? "" : "s"}. Fix anything that looks wrong.
                </p>
              </div>
              <Deadline lastDate={notice.lastDate} days={days} />
            </div>
            {!notice.canVerify && <p className="note">This notice is a photo or scanned PDF, so I couldn&apos;t confirm the quoted lines against its text. Compare them with the notice yourself.</p>}
            <div className="rules">
              {rules.map((r) => (
                <RuleEditor key={r.id} rule={r} onChange={(p) => updateRule(r.id, p)} onDelete={() => setRules((rs) => rs.filter((x) => x.id !== r.id))} />
              ))}
            </div>
            <div className="row">
              <button
                className="ghost"
                onClick={() => setRules((rs) => [...rs, { id: newId("r"), rule: "", type: "required_document", quote: "", page: null, document: "", issued_on_or_after: null, valid_on: null, verified: null }])}
              >
                <Icon name="plus" size={16} /> Add a rule
              </button>
              <span className="grow" />
              <button className="ghost" onClick={() => go(1)}>
                Back
              </button>
              <button onClick={() => go(3)} disabled={rules.length === 0}>
                These rules look right
              </button>
            </div>
          </section>
        )}

        {step === 3 && (
          <section className="card">
            <div className="card-head">
              <div>
                <span className="kicker">Step 3 of 4</span>
                <h2>Upload your documents</h2>
                <p className="muted">Claude reads each one. Check what it read and fix any mistake before the check.</p>
              </div>
              <Deadline lastDate={notice?.lastDate ?? null} days={days} />
            </div>
            {required.length > 0 && (
              <div className="needs">
                <span className="muted small">The notice asks for</span>
                {required.map((n) => {
                  const ok = !missingNow.includes(n);
                  return (
                    <span key={n} className={`chip ${ok ? "chip-ok" : ""}`}>
                      {ok && <Icon name="check" size={12} />} {n}
                    </span>
                  );
                })}
              </div>
            )}
            <div className="upload-row">
              <DropZone multiple disabled={!!busy} label="Choose documents" onFiles={uploadDocs} />
              {sampleMode && docs.length === 0 && (
                <button className="sample-btn small" disabled={!!busy} onClick={loadSampleDocs}>
                  <Icon name="folder" /> Load the sample student&apos;s documents
                </button>
              )}
            </div>
            <p className="privacy">
              <Icon name="lock" size={14} /> Files are sent to Claude (Anthropic&apos;s AI) to be read and are not saved. Cover ID numbers like Aadhaar first.
            </p>
            {docs.length > 0 && (
              <div className="docs">
                {docs.map((d) => (
                  <DocEditor key={d.id} doc={d} required={required} disabled={!!busy} onChange={(p) => updateDoc(d.id, p)} onDelete={() => setDocs((ds) => ds.filter((x) => x.id !== d.id))} onReplace={(f) => replaceDoc(d.id, f)} />
                ))}
              </div>
            )}
            <div className="row">
              <span className="grow" />
              <button className="ghost" onClick={() => go(2)}>
                Back
              </button>
              <button onClick={() => recheck()} disabled={docs.length === 0 || !!busy}>
                Check my application
              </button>
            </div>
          </section>
        )}

        {step === 4 && results && (
          <Results
            results={results}
            changed={changed}
            docs={docs}
            busy={!!busy}
            sampleMode={sampleMode}
            lang={lang}
            translating={translating}
            setLang={setLang}
            shownFor={shownFor}
            notice={notice}
            days={days}
            onEdit={() => go(3)}
            onReplace={replaceDoc}
            onAdd={addAndRecheck}
            onSampleFix={applySampleFix}
          />
        )}

        <footer className="foot">Green means no problem was found. It does not promise your application will be accepted. Always check the official site too.</footer>
      </main>
    </div>
  );
}

function Results(props: {
  results: CheckResult[];
  changed: Set<string>;
  docs: StudentDoc[];
  busy: boolean;
  sampleMode: boolean;
  lang: string;
  translating: boolean;
  setLang: (l: string) => void;
  shownFor: (r: CheckResult) => Shown;
  notice: { title: string; lastDate: string | null } | null;
  days: number | null;
  onEdit: () => void;
  onReplace: (id: string, f: File) => void;
  onAdd: (f: File[]) => void;
  onSampleFix: (f: (typeof SAMPLE_FIXES)[number]) => void;
}) {
  const { results, changed, docs, busy } = props;
  const reds = results.filter((r) => r.status === "red");
  const yellows = results.filter((r) => r.status === "yellow");
  const greens = results.filter((r) => r.status === "green");
  const greys = results.filter((r) => r.status === "grey");
  const score = readinessScore(results);
  const [replaceId, setReplaceId] = useState(docs[0]?.id ?? "");
  const [showGrey, setShowGrey] = useState(false);
  const replaceInput = useRef<HTMLInputElement>(null);
  const addInput = useRef<HTMLInputElement>(null);

  const headline = reds.length
    ? `${reds.length} problem${reds.length > 1 ? "s" : ""} could get you rejected`
    : yellows.length
      ? `Almost there: ${yellows.length} thing${yellows.length > 1 ? "s" : ""} to check`
      : "Ready to apply";

  const section = (title: string, list: CheckResult[], compact = false) =>
    list.length > 0 && (
      <div className="group">
        <h3>
          {title} <span className="count">{list.length}</span>
        </h3>
        {list.map((r) => (
          <ResultCard key={r.id} r={r} shown={props.shownFor(r)} flash={changed.has(r.id)} compact={compact} />
        ))}
      </div>
    );

  return (
    <section className="card result-card">
      <div className="summary">
        <ScoreRing score={score} />
        <div className="summary-text">
          <span className="kicker">{props.notice?.title}</span>
          <h2 className={reds.length ? "t-red" : yellows.length ? "t-yellow" : "t-green"}>{headline}</h2>
          <div className="tally">
            <span className="chip c-red">{reds.length} to fix</span>
            <span className="chip c-yellow">{yellows.length} to check</span>
            <span className="chip c-green">{greens.length} OK</span>
          </div>
          <Deadline lastDate={props.notice?.lastDate ?? null} days={props.days} />
        </div>
      </div>

      <div className="langbar">
        <Icon name="globe" size={16} />
        <span className="small">Fix list in</span>
        <select value={props.lang} onChange={(e) => props.setLang(e.target.value)} aria-label="Language">
          {LANGUAGES.map((l) => (
            <option key={l.name} value={l.name}>
              {l.label}
            </option>
          ))}
        </select>
        {props.translating && (
          <span className="muted small">
            <span className="spinner tiny" /> Translating…
          </span>
        )}
        {props.lang !== "English" && !props.translating && <span className="muted small">Notice lines stay in the original language.</span>}
      </div>

      <div className="results">
        {section("Fix these first", reds)}
        {section("Check these", yellows)}
        {section("All good", greens, true)}
        {greys.length > 0 && (
          <div className="group">
            <button className="link" onClick={() => setShowGrey((s) => !s)}>
              {showGrey ? "Hide" : "Show"} {greys.length} rule{greys.length > 1 ? "s" : ""} to check yourself
            </button>
            {showGrey && greys.map((r) => <ResultCard key={r.id} r={r} shown={props.shownFor(r)} flash={false} />)}
          </div>
        )}
      </div>

      {props.sampleMode && reds.length > 0 && (
        <div className="samplefix">
          <span className="small">
            <Icon name="bulb" size={15} /> Sample case: try a fixed file
          </span>
          {SAMPLE_FIXES.map((f) => (
            <button key={f.file} className="ghost" disabled={busy} onClick={() => props.onSampleFix(f)}>
              {f.label}
            </button>
          ))}
        </div>
      )}

      <div className="fixbar">
        <strong>Fixed something?</strong>
        <select value={replaceId} onChange={(e) => setReplaceId(e.target.value)} aria-label="Document to replace">
          {docs.map((d) => (
            <option key={d.id} value={d.id}>
              {d.matchedAs || d.doc_type}
            </option>
          ))}
        </select>
        <input ref={replaceInput} type="file" hidden accept={ACCEPT} onChange={(e) => e.target.files?.[0] && props.onReplace(replaceId, e.target.files[0])} />
        <button disabled={busy || !replaceId} onClick={() => replaceInput.current?.click()}>
          <Icon name="upload" size={16} /> Upload fixed file
        </button>
        <input ref={addInput} type="file" hidden multiple accept={ACCEPT} onChange={(e) => e.target.files?.length && props.onAdd([...e.target.files])} />
        <button className="ghost" disabled={busy} onClick={() => addInput.current?.click()}>
          <Icon name="plus" size={16} /> Add missing document
        </button>
        <span className="grow" />
        <button className="ghost" onClick={props.onEdit}>
          Edit details
        </button>
        <button className="ghost" onClick={() => window.print()}>
          <Icon name="print" size={16} /> Print fix list
        </button>
      </div>
      <p className="muted small printed">Checked with RejectProof on {fmtDate(new Date().toISOString().slice(0, 10))}.</p>
    </section>
  );
}

/* Static preview of a result screen, drawn with HTML and SVG for the landing page. */
function HeroPreview() {
  const r = 34;
  const c = 2 * Math.PI * r;
  const rows = [
    { s: "red", icon: "bad", t: "Name doesn't match", m: "Marksheet says Priya K., college ID says Priya Kumar" },
    { s: "red", icon: "bad", t: "Income certificate is too old", m: "Issued 10 March 2026, must be on or after 1 April 2026" },
    { s: "red", icon: "bad", t: "Bonafide certificate missing", m: "The notice asks for it, no file was uploaded" },
    { s: "green", icon: "ok", t: "Date of birth matches", m: "Same on every document" },
  ] as const;
  return (
    <div className="preview" aria-hidden="true">
      <div className="preview-bar">
        <i />
        <i />
        <i />
        <span>rejectproof.app</span>
      </div>
      <div className="preview-body">
        <div className="preview-top">
          <div className="mini-ring">
            <svg width="84" height="84" viewBox="0 0 84 84">
              <circle cx="42" cy="42" r={r} stroke="var(--line)" strokeWidth="8" fill="none" />
              <circle cx="42" cy="42" r={r} stroke="var(--red)" strokeWidth="8" fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * 0.37} transform="rotate(-90 42 42)" />
            </svg>
            <b>63</b>
          </div>
          <div>
            <span className="kicker">Sample Scholarship 2027</span>
            <strong className="preview-h">3 problems could get you rejected</strong>
          </div>
        </div>
        <div className="preview-rows">
          {rows.map((x) => (
            <div key={x.t} className={`prow s-${x.s}`}>
              <span className="result-icon">
                <Icon name={x.icon} size={16} />
              </span>
              <div>
                <b>{x.t}</b>
                <span>{x.m}</span>
              </div>
            </div>
          ))}
        </div>
        <div className="preview-quote">
          <Icon name="quote" size={13} />
          <span>Income certificate must be issued on or after 1 April 2026.</span>
          <span className="badge ok">
            <Icon name="check" size={11} /> Found in notice
          </span>
        </div>
      </div>
    </div>
  );
}
