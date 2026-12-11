"use client";

// Presentational pieces for the RejectProof screen.
import { useEffect, useRef, useState } from "react";
import type { CheckResult, Rule, StudentDoc } from "@/lib/types";
import {
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  Check,
  CirclePlay,
  CircleAlert,
  CircleCheck,
  CircleX,
  Clock,
  Eye,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Info,
  Languages,
  Lightbulb,
  Lock,
  Plus,
  Printer,
  Quote,
  RefreshCw,
  ScanText,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  Upload,
  X,
  type LucideIcon,
} from "lucide-react";

export const ACCEPT = "application/pdf,image/jpeg,image/png,image/webp";

export function fmtDate(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00");
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
}

/* ---------- Icons (Lucide SVG icon set) ---------- */
const ICONS = {
  upload: Upload,
  file: FileText,
  image: ImageIcon,
  check: Check,
  alert: TriangleAlert,
  x: X,
  eye: Eye,
  quote: Quote,
  lock: Lock,
  clock: Clock,
  globe: Languages,
  sparkle: Sparkles,
  print: Printer,
  refresh: RefreshCw,
  plus: Plus,
  shield: ShieldCheck,
  arrow: ArrowRight,
  ok: CircleCheck,
  bad: CircleX,
  warn: CircleAlert,
  info: Info,
  play: CirclePlay,
  folder: FolderOpen,
  bulb: Lightbulb,
  scan: ScanText,
  badge: BadgeCheck,
  calendar: CalendarClock,
} satisfies Record<string, LucideIcon>;
export type IconName = keyof typeof ICONS;
export function Icon({ name, size = 18, className }: { name: IconName; size?: number; className?: string }) {
  const C = ICONS[name];
  return <C className={className} size={size} strokeWidth={2} aria-hidden="true" />;
}

/* ---------- Upload ---------- */
export function DropZone({ label, hint, multiple, disabled, onFiles, big }: { label: string; hint?: string; multiple?: boolean; disabled?: boolean; onFiles: (f: File[]) => void; big?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <div
      role="button"
      tabIndex={0}
      className={`drop ${big ? "big" : ""} ${over ? "over" : ""} ${disabled ? "off" : ""}`}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && !disabled && input.current?.click()}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (!disabled && e.dataTransfer.files.length) onFiles([...e.dataTransfer.files]);
      }}
      onClick={() => !disabled && input.current?.click()}
    >
      <input
        ref={input}
        type="file"
        hidden
        accept={ACCEPT}
        multiple={multiple}
        onChange={(e) => {
          if (e.target.files?.length) onFiles([...e.target.files]);
          e.target.value = "";
        }}
      />
      <span className="drop-icon">
        <Icon name="upload" size={26} />
      </span>
      <strong>{label}</strong>
      <span className="muted small">{hint ?? "or drag files here. PDF, JPG or PNG, up to 4 MB each."}</span>
    </div>
  );
}

export type Progress = { name: string; state: "reading" | "done" | "error" };
export function ProgressList({ title, items }: { title: string; items: Progress[] }) {
  return (
    <div className="busy" aria-live="polite">
      <div className="busy-head">
        <span className="spinner" /> <strong>{title}</strong>
      </div>
      {items.length > 0 && (
        <ul className="plist">
          {items.map((p, i) => (
            <li key={i} className={p.state}>
              {p.state === "reading" ? <span className="dot" /> : <Icon name={p.state === "done" ? "check" : "x"} size={16} />}
              {p.name}
            </li>
          ))}
        </ul>
      )}
      <div className="shimmer" />
    </div>
  );
}

export function Verified({ v }: { v: boolean | null }) {
  if (v === true)
    return (
      <span className="badge ok">
        <Icon name="check" size={12} /> Line found in notice
      </span>
    );
  if (v === false)
    return (
      <span className="badge warn">
        <Icon name="alert" size={12} /> Line not found in notice. Check it
      </span>
    );
  return null;
}

export function Deadline({ lastDate, days }: { lastDate: string | null; days: number | null }) {
  if (!lastDate || days === null) return null;
  const cls = days < 0 ? "past" : days <= 7 ? "soon" : "ok";
  return (
    <span className={`deadline ${cls}`}>
      <Icon name="calendar" size={15} />
      {days < 0 ? (
        `Last date ${fmtDate(lastDate)} has passed`
      ) : days === 0 ? (
        `Last date is today`
      ) : (
        <>
          <b>
            {days} day{days === 1 ? "" : "s"} left
          </b>
          <span className="sep" />
          {fmtDate(lastDate)}
        </>
      )}
    </span>
  );
}

/* ---------- Rules ---------- */
const RULE_TYPES: Rule["type"][] = ["name", "date", "required_document", "other"];
const TYPE_LABEL: Record<Rule["type"], string> = { name: "Name", date: "Date", required_document: "Document", other: "Other" };

export function RuleEditor({ rule, onChange, onDelete }: { rule: Rule; onChange: (p: Partial<Rule>) => void; onDelete: () => void }) {
  const needsDoc = rule.type === "required_document" || rule.type === "date";
  return (
    <div className={`rule t-${rule.type}`}>
      <div className="rule-head">
        <select className="type" value={rule.type} onChange={(e) => onChange({ type: e.target.value as Rule["type"] })} aria-label="Rule type">
          {RULE_TYPES.map((t) => (
            <option key={t} value={t}>
              {TYPE_LABEL[t]}
            </option>
          ))}
        </select>
        <input className="grow plain" value={rule.rule} placeholder="The rule in simple words" onChange={(e) => onChange({ rule: e.target.value })} aria-label="Rule" />
        <button className="icon-btn" onClick={onDelete} aria-label="Remove rule" title="Remove rule">
          <Icon name="x" size={16} />
        </button>
      </div>
      {needsDoc && (
        <div className="rule-fields">
          <label>
            Document
            <input value={rule.document ?? ""} placeholder="e.g. Income certificate" onChange={(e) => onChange({ document: e.target.value || null })} />
          </label>
          {rule.type === "date" && (
            <>
              <label>
                Issued on or after
                <input type="date" value={rule.issued_on_or_after ?? ""} onChange={(e) => onChange({ issued_on_or_after: e.target.value || null })} />
              </label>
              <label>
                Valid until at least
                <input type="date" value={rule.valid_on ?? ""} onChange={(e) => onChange({ valid_on: e.target.value || null })} />
              </label>
            </>
          )}
        </div>
      )}
      {rule.quote && (
        <blockquote>
          <Icon name="quote" size={14} className="q" />
          {rule.quote}
          {rule.page ? <span className="pg">Page {rule.page}</span> : null} <Verified v={rule.verified} />
        </blockquote>
      )}
    </div>
  );
}

/* ---------- Documents ---------- */
export function DocEditor({ doc, required, disabled, onChange, onDelete, onReplace }: { doc: StudentDoc; required: string[]; disabled: boolean; onChange: (p: Partial<StudentDoc>) => void; onDelete: () => void; onReplace: (f: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const field = (key: "name" | "date_of_birth" | "issue_date" | "expiry_date", lbl: string, type = "text") => (
    <label>
      {lbl}
      <input type={type} value={doc[key] ?? ""} placeholder="Not found" onChange={(e) => onChange({ [key]: e.target.value || null })} />
    </label>
  );
  return (
    <div className="doc">
      <div className="thumb">{doc.preview ? <img src={doc.preview} alt="" /> : <Icon name={doc.isPdf ? "file" : "image"} size={30} />}</div>
      <div className="doc-body">
        <div className="doc-head">
          <div>
            <strong>{doc.matchedAs || doc.doc_type}</strong>
            <div className="muted small">
              <span className="fname">{doc.fileName}</span>
              <span className="sep" />
              Read as <span className="tag">{doc.doc_type}</span>
            </div>
          </div>
          <span className="grow" />
          {doc.readability !== "clear" && <span className="badge warn">{doc.readability === "unreadable" ? "Can't be read" : "Partly unclear"}</span>}
          <input ref={input} type="file" hidden accept={ACCEPT} onChange={(e) => e.target.files?.[0] && onReplace(e.target.files[0])} />
          <button className="icon-btn" disabled={disabled} onClick={() => input.current?.click()} title="Replace file" aria-label="Replace file">
            <Icon name="refresh" size={16} />
          </button>
          <button className="icon-btn" onClick={onDelete} title="Remove" aria-label="Remove document">
            <Icon name="x" size={16} />
          </button>
        </div>
        <div className="doc-fields">
          <label>
            This file is
            <select value={doc.matchedAs ?? ""} onChange={(e) => onChange({ matchedAs: e.target.value || null })}>
              <option value="">Something else</option>
              {required.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
          {field("name", "Name as written")}
          {field("date_of_birth", "Date of birth", "date")}
          {field("issue_date", "Issue date", "date")}
          {field("expiry_date", "Expiry date", "date")}
        </div>
      </div>
    </div>
  );
}

/* ---------- Results ---------- */
export function ScoreRing({ score }: { score: number }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / 900);
      const eased = 1 - Math.pow(1 - k, 3);
      setShown(Math.round(a + (score - a) * eased));
      if (k < 1) raf = requestAnimationFrame(tick);
      else from.current = score;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [score]);
  const r = 52;
  const c = 2 * Math.PI * r;
  const color = shown >= 90 ? "var(--green)" : shown >= 60 ? "var(--yellow)" : "var(--red)";
  return (
    <div className="ring" aria-label={`Readiness ${score} out of 100`}>
      <svg width="132" height="132" viewBox="0 0 132 132">
        <circle cx="66" cy="66" r={r} stroke="var(--line)" strokeWidth="12" fill="none" />
        <circle cx="66" cy="66" r={r} stroke={color} strokeWidth="12" fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - shown / 100)} transform="rotate(-90 66 66)" style={{ transition: "stroke .4s" }} />
      </svg>
      <div className="ring-num">
        <b style={{ color }}>{shown}</b>
        <span>ready</span>
      </div>
    </div>
  );
}

const STATUS_TEXT = { red: "Fix this", yellow: "Check this", green: "OK", grey: "Check yourself" } as const;
const STATUS_ICON = { red: "bad", yellow: "warn", green: "ok", grey: "eye" } as const;

export type Shown = { title: string; message: string; fix: string | null };

export function ResultCard({ r, shown, flash, compact }: { r: CheckResult; shown: Shown; flash: boolean; compact?: boolean }) {
  return (
    <div className={`result s-${r.status} ${flash ? "flash" : ""} ${compact ? "compact" : ""}`}>
      <div className="result-icon">
        <Icon name={STATUS_ICON[r.status]} size={20} />
      </div>
      <div className="result-body">
        <div className="result-head">
          <strong>{shown.title}</strong>
          {!compact && <span className={`pill p-${r.status}`}>{STATUS_TEXT[r.status]}</span>}
        </div>
        <p>{shown.message}</p>
        {shown.fix && (
          <p className="fix">
            <b>How to fix:</b> {shown.fix}
          </p>
        )}
        {r.quote && !compact && (
          <blockquote>
            <Icon name="quote" size={14} className="q" />
            {r.quote}
            {r.page ? <span className="pg">Page {r.page}</span> : null} <Verified v={r.verified} />
          </blockquote>
        )}
      </div>
    </div>
  );
}
