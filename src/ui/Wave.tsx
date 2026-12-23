import { t } from "../i18n";

type State = "paid" | "unpaid" | "left";

/** The most marks that stay separate lines on a small phone. */
const MOST = 72;

/**
 * The whole loan as tick marks, one per instalment (or an even group of them on
 * long loans). A mark is as tall as the principal still owed at that point.
 */
export const Wave = ({ paid, unpaid, left }: { paid: number; unpaid: number; left: number }) => {
  const total = Math.max(1, paid + unpaid + left);
  const count = Math.min(MOST, total);
  const due = paid + unpaid;

  const marks = Array.from({ length: count }, (_, k) => {
    const from = (k * total) / count;
    const to = ((k + 1) * total) / count;
    let state: State = "left";
    if (unpaid > 0 && from < due && to > paid) state = "unpaid";
    else if (to <= paid + 0.001) state = "paid";
    return { state, height: Math.max(5, (1 - from / total) * 100) };
  });
  const now = (due / total) * 100;

  return (
    <div>
      <div
        className="wave"
        role="img"
        aria-label={t("{paid} instalments paid, {unpaid} unpaid, {left} left", { paid, unpaid, left })}
      >
        {marks.map((mark, i) => (
          <span key={i} className={`mark mark-${mark.state}`} style={{ height: `${mark.height}%` }} />
        ))}
        <span className="now" style={{ left: `${now}%` }}>
          <span style={{ transform: `translateX(${-Math.min(90, Math.max(10, now))}%)` }}>{t("Now")}</span>
        </span>
      </div>
      <div className="wave-key" aria-hidden="true">
        <span>{t("{n} paid", { n: paid })}</span>
        {unpaid > 0 && <span className="key-unpaid">{t("{n} unpaid", { n: unpaid })}</span>}
        <span>{t("{n} left", { n: left })}</span>
      </div>
    </div>
  );
};
