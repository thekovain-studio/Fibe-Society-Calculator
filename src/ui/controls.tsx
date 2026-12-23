import { useId, useState, type ReactNode } from "react";
import { t } from "../i18n";
import { money } from "../loanEngine";
import { Icon } from "./Icon";

const grouped = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

/** An amount in rupees. Paise are set smaller, and left out when there are none. */
export const Money = ({ value, className = "" }: { value: number; className?: string }) => {
  const [rupees, paise] = money(value).split(".");
  return (
    <span className={`money ${className}`}>
      {rupees}
      {paise !== "00" && <span className="paise">.{paise}</span>}
    </span>
  );
};

export const Section = ({
  title,
  note,
  action,
  children,
}: {
  title?: string;
  note?: string;
  action?: ReactNode;
  children: ReactNode;
}) => (
  <section className="section">
    {title && (
      <div className="section-head">
        <h2>{title}</h2>
        {action}
      </div>
    )}
    {note && <p className="section-note">{note}</p>}
    {children}
  </section>
);

export const NumberField = ({
  label,
  help,
  value,
  onChange,
  unit = "₹",
  max = 999_999_999,
}: {
  label: string;
  help?: string;
  value: number;
  onChange: (value: number) => void;
  unit?: "₹" | "%";
  max?: number;
}) => {
  const id = useId();
  // While typing, keep exactly what was typed; otherwise show 3,00,000 style grouping.
  const [draft, setDraft] = useState<string | null>(null);

  const type = (raw: string) => {
    const [whole, ...rest] = raw.replace(/[^\d.]/g, "").split(".");
    const text = rest.length ? `${whole}.${rest.join("").slice(0, 2)}` : whole;
    const next = Number(text) || 0;
    if (next > max) return;
    setDraft(text);
    onChange(next);
  };

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="field-box">
        {unit === "₹" && <span className="unit">₹</span>}
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="done"
          placeholder="0"
          aria-describedby={help ? `${id}-help` : undefined}
          value={draft ?? (value ? grouped.format(value) : "")}
          onFocus={(e) => {
            setDraft(value ? String(value) : "");
            const input = e.currentTarget;
            requestAnimationFrame(() => input.select());
          }}
          onChange={(e) => type(e.target.value)}
          onBlur={() => setDraft(null)}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
        {unit === "%" && <span className="unit">{t("% a year")}</span>}
      </div>
      {help && (
        <p className="help" id={`${id}-help`}>
          {help}
        </p>
      )}
    </div>
  );
};

export const TextField = ({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) => {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="field-box">
        <input
          id={id}
          type="text"
          autoComplete="off"
          autoCapitalize="words"
          enterKeyHint="done"
          maxLength={60}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        />
      </div>
    </div>
  );
};

export const DateField = ({
  label,
  help,
  value,
  onChange,
}: {
  label: string;
  help?: string;
  value: string;
  onChange: (value: string) => void;
}) => {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="field-box">
        <input
          id={id}
          type="date"
          required
          value={value}
          onChange={(e) => e.target.value && onChange(e.target.value)}
        />
      </div>
      {help && <p className="help">{help}</p>}
    </div>
  );
};

/** One choice out of a few. The black bead slides to the chosen one. */
export function Segmented<T extends string | number>({
  label,
  help,
  options,
  value,
  onChange,
}: {
  label: string;
  help?: string;
  options: Array<{ value: T; label: string; note?: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  const id = useId();
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div className="field" role="radiogroup" aria-labelledby={id}>
      <span className="field-label" id={id}>
        {label}
      </span>
      <div className="segmented" style={{ gridTemplateColumns: `repeat(${options.length}, 1fr)` }}>
        <span
          className="bead"
          style={{
            width: `calc((100% - 8px) / ${options.length})`,
            transform: `translateX(${index * 100}%)`,
          }}
        />
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={option.value === value}
            onClick={() => onChange(option.value)}
          >
            <span>{option.label}</span>
            {option.note && <small>{option.note}</small>}
          </button>
        ))}
      </div>
      {help && <p className="help">{help}</p>}
    </div>
  );
}

export const Line = ({
  label,
  note,
  value,
  strong,
}: {
  label: string;
  note?: string;
  value: ReactNode;
  strong?: boolean;
}) => (
  <div className={`line ${strong ? "line-strong" : ""}`}>
    <span>
      {label}
      {note && <small>{note}</small>}
    </span>
    <span className="line-value">{value}</span>
  </div>
);

export const Problems = ({ items }: { items: string[] }) =>
  items.length ? (
    <div className="problems" role="status">
      <Icon name="alert" />
      <div>
        {items.map((item) => (
          <p key={item}>{t(item)}</p>
        ))}
      </div>
    </div>
  ) : null;
