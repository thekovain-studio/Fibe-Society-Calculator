import { useState, type ReactNode } from "react";
import { View } from "react-native";
import type { LoanType } from "../calc/rules";
import { longDate, t } from "../i18n";
import { today } from "../loanForm";
import { readEligibility, readLedger, readSaakh, type Entry } from "../server/desk";
import { usePage } from "../server/usePage";
import type { ServerState } from "../server/useServer";
import { Button, Card, Fields, Line, NumberField, Section, Segmented } from "../ui/controls";
import { Icon } from "../ui/Icon";
import { MemberHead, MemberPicker, type Picked } from "../ui/MemberPicker";
import { TYPES, Waiting } from "../ui/MemberFinder";
import { Loaded } from "../ui/Loaded";
import { Meter } from "../ui/Meter";
import { SignInFirst } from "../ui/SignInFirst";
import { Money, T } from "../ui/Text";
import { useColors } from "../ui/theme";

interface Props {
  server: ServerState;
  picked: Picked;
  onSignIn: () => void;
}

/** Shows a page about one member, and asks for the member first. */
const About = ({ server, picked, onSignIn, children }: Props & { children: (no: string) => ReactNode }) => {
  if (!server.signedIn) return <SignInFirst server={server} text="Sign in to the society's server to find a member" onSignIn={onSignIn} />;
  if (!picked.member) return <MemberPicker server={server} onPick={picked.pick} />;
  return (
    <>
      <MemberHead member={picked.member} onOther={() => picked.pick(null)} />
      {children(picked.member.memberNo)}
    </>
  );
};

/* ---------- Loan eligibility ---------- */

export const EligibilityScreen = (props: Props) => <About {...props}>{(no) => <Eligible key={no} no={no} server={props.server} />}</About>;

const Eligible = ({ no, server }: { no: string; server: ServerState }) => {
  const [type, setType] = useState<LoanType>("RLN");
  const [amount, setAmount] = useState(0);
  /** What was asked. The answer stays until something else is asked. */
  const [asked, setAsked] = useState(0);
  const page = usePage(server, `eligibility-${no}-${type}-${asked}`, (signal) => readEligibility(no, type, asked, signal));
  const x = page.data;
  return (
    <>
      <Fields>
        <Segmented<LoanType>
          label={t("Loan type")}
          value={type}
          onChange={setType}
          options={(["RLN", "ALN", "ELN"] as const).map((value) => ({ value, label: t(TYPES[value]) }))}
        />
        <NumberField wide label={t("Loan amount")} help={t("Leave it empty to see only the limit")} value={amount} onChange={setAmount} />
        <Button kind={amount !== asked ? "main" : "plain"} label={t("Check this amount")} onPress={() => setAsked(amount)} />
      </Fields>
      <Loaded page={page} waiting="Checking the rules">
        {x && (
          <>
            <Card style={{ alignItems: "center", gap: 2, paddingVertical: 20 }}>
              {!x.ruleApplies ? (
                <T weight={600} center>
                  {t("The society has no limit rule for this loan type")}
                </T>
              ) : asked ? (
                <>
                  <T testID="verdict" size={20} weight={600} color={x.allowed ? "ink" : "redText"} center aria-live="polite">
                    {t(x.allowed ? "This loan is possible" : "This loan is not possible")}
                  </T>
                  {x.allowed && (
                    <T color="muted" center>
                      {t("Paid out to the member")} <Money value={x.inHand} weight={600} />
                    </T>
                  )}
                </>
              ) : (
                <>
                  <T color="muted">{t("Most the member can take now")}</T>
                  <Money testID="most" value={x.againstRd ? x.againstRd.most : x.room} size={34} weight={600} />
                </>
              )}
              {!!x.message && (
                <T size={12} color="muted" center>
                  {x.message}
                </T>
              )}
            </Card>
            {x.ruleApplies && x.againstRd && (
              <Card style={{ paddingVertical: 8 }}>
                <Line label={t("RD balance")} value={<Money value={x.againstRd.total} />} />
                <Line label={t("RD locked for loans")} value={<Money value={x.againstRd.locked} />} />
                <Line label={t("RD still free")} value={<Money value={x.againstRd.free} weight={600} />} />
                <Line strong label={t("Most the member can take now")} value={<Money value={x.againstRd.most} weight={600} />} />
              </Card>
            )}
            {x.ruleApplies && !x.againstRd && (
              <>
                <Card style={{ paddingVertical: 8 }}>
                  <Line label={t("Running loans")} value={<Money value={x.running} />} />
                  {x.sanctioned > 0 && <Line label={t("Approved, not paid out yet")} value={<Money value={x.sanctioned} />} />}
                  <Line label={t("The society's limit")} value={<Money value={x.limit} />} />
                  <Line strong label={t("Still fits under the limit")} value={<Money value={x.room} weight={600} />} />
                </Card>
                {asked > 0 && (
                  <Section title={t("RD and shares for this loan")}>
                    <Holding name="RD" x={x.rd} />
                    <Holding name="Shares" x={x.shares} />
                  </Section>
                )}
              </>
            )}
          </>
        )}
      </Loaded>
      <T size={12} color="muted" center>
        {t("The same check as the loan application on the desktop. Nothing is applied for here")}
      </T>
    </>
  );
};

const Holding = ({ name, x }: { name: "RD" | "Shares"; x: { percent: number; needed: number; has: number; short: number } }) => (
  <Card style={{ gap: 8 }}>
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
      <T weight={600}>{t(name)}</T>
      <T size={13} color="muted">
        {t("{n}% of all loans", { n: x.percent })}
      </T>
    </View>
    <Meter part={x.needed ? x.has / x.needed : 1} alert={x.short > 0} />
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
      <T size={13} color="muted">
        <Money size={13} value={x.has} /> {t("of")} <Money size={13} value={x.needed} />
      </T>
      <T size={13} weight={600} color={x.short > 0 ? "redText" : "ink"}>
        {x.short > 0 ? (
          <>
            {t("Short by")} <Money size={13} weight={600} color="redText" value={x.short} />
          </>
        ) : (
          t("Enough")
        )}
      </T>
    </View>
  </Card>
);

/* ---------- Saakh score ---------- */

const VERDICTS = { YES: "Good for a new loan", CONDITIONAL: "The committee should decide", NO: "Not advised for a new loan", "": "" };

export const SaakhScreen = (props: Props) => <About {...props}>{(no) => <Score key={no} no={no} server={props.server} />}</About>;

const Score = ({ no, server }: { no: string; server: ServerState }) => {
  const page = usePage(server, `saakh-${no}`, (signal) => readSaakh(no, signal));
  const x = page.data;
  return (
    <Loaded page={page} waiting="Working out the score">
      {x && (
        <>
          <Card style={{ alignItems: "center", gap: 6, paddingVertical: 20 }}>
            <T color="muted">{t("Saakh score")}</T>
            <View style={{ flexDirection: "row", alignItems: "baseline", gap: 4 }}>
              <T testID="score" size={42} weight={600}>
                {x.score.toFixed(1)}
              </T>
              <T color="muted">{t("out of 10")}</T>
            </View>
            <T weight={600} color={x.score < 3 ? "redText" : "ink"}>
              {t(x.tier)}
            </T>
            <View style={{ alignSelf: "stretch", marginTop: 8 }}>
              <Meter part={x.score / 10} alert={x.score < 3} />
            </View>
          </Card>
          {!!x.verdict && (
            <Card style={{ paddingVertical: 8 }}>
              <Line label={t("What the score says")} value={t(VERDICTS[x.verdict])} />
              {x.suggested > 0 && <Line label={t("Amount it suggests")} note={t("For {n} months", { n: x.months })} value={<Money value={x.suggested} weight={600} />} />}
            </Card>
          )}
          <Section title={t("What the score is made of")}>
            {x.factors.map((f) => (
              <Card key={f.name} style={{ gap: 8 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
                  <T weight={600} style={{ flex: 1 }}>
                    {t(f.name)}
                  </T>
                  <T weight={600} color={f.poor ? "redText" : "ink"}>
                    {t("{a} of {b}", { a: f.score.toFixed(1), b: f.most })}
                  </T>
                </View>
                <Meter part={f.score / (f.most || 1)} alert={f.poor} />
                {!!f.about && (
                  <T size={12} color="muted">
                    {f.about}
                  </T>
                )}
              </Card>
            ))}
          </Section>
          {x.tips.length > 0 && (
            <Section title={t("How to raise it")}>
              <Card style={{ gap: 8 }}>
                {x.tips.map((tip) => (
                  <T key={tip}>{tip}</T>
                ))}
              </Card>
            </Section>
          )}
          <T size={12} color="muted" center>
            {t("A guide only. The loan rules and the committee decide")}
          </T>
        </>
      )}
    </Loaded>
  );
};

/* ---------- Member statement ---------- */

type Span = "month" | "quarter" | "year" | "twelve";
export const spanFrom = (span: Span, now: string) => {
  const [y, m, d] = now.split("-").map(Number);
  const first = (year: number, month: number) => {
    const at = new Date(Date.UTC(year, month - 1, 1));
    return at.toISOString().slice(0, 10);
  };
  if (span === "month") return first(y, m);
  if (span === "quarter") return first(y, m - 2);
  // The society's year starts in April.
  if (span === "year") return first(m >= 4 ? y : y - 1, 4);
  // One year back; the last day of February gives way in a year that is not a leap year.
  return new Date(Date.UTC(y - 1, m - 1, d) + 86_400_000).toISOString().slice(0, 10);
};

export const LedgerScreen = (props: Props) => <About {...props}>{(no) => <Entries key={no} no={no} server={props.server} />}</About>;

const AT_FIRST = 30;
const Entries = ({ no, server }: { no: string; server: ServerState }) => {
  const now = today();
  const [span, setSpan] = useState<Span>("quarter");
  const [shown, setShown] = useState(AT_FIRST);
  const from = spanFrom(span, now);
  const page = usePage(server, `ledger-${no}-${from}-${now}`, (signal) => readLedger(no, from, now, signal));
  const x = page.data;
  const days = [...new Set(x?.entries.slice(0, shown).map((e) => e.date))];
  return (
    <>
      <Fields>
        <Segmented<Span>
          label={t("Period")}
          help={t("{from} to {to}", { from: longDate(from), to: longDate(now) })}
          value={span}
          onChange={(next) => {
            setSpan(next);
            setShown(AT_FIRST);
          }}
          options={[
            { value: "month", label: t("Month") },
            { value: "quarter", label: t("3 months") },
            { value: "year", label: t("This year") },
            { value: "twelve", label: t("12 months") },
          ]}
        />
      </Fields>
      <Loaded page={page} waiting="Getting the entries">
        {x && (
          <>
            <Card style={{ paddingVertical: 8 }}>
              <Line label={t("Put into the accounts")} value={<Money value={x.credit} weight={600} />} />
              <Line label={t("Taken from the accounts")} value={<Money value={x.debit} weight={600} />} />
            </Card>
            {!x.entries.length && <Waiting text={t("No entries in this period")} />}
            {days.map((date) => (
              <Section key={date} title={date ? longDate(date) : t("No date")}>
                <Card style={{ paddingVertical: 4 }}>
                  {x.entries.slice(0, shown).flatMap((e, i) => (e.date === date ? [<OneEntry key={i} entry={e} />] : []))}
                </Card>
              </Section>
            ))}
            {x.entries.length > shown && (
              <View style={{ flexDirection: "row" }}>
                <Button label={t("Show {n} more", { n: Math.min(60, x.entries.length - shown) })} onPress={() => setShown(shown + 60)} />
              </View>
            )}
          </>
        )}
      </Loaded>
    </>
  );
};

const OneEntry = ({ entry }: { entry: Entry }) => {
  const c = useColors();
  const into = entry.credit > 0;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 }}>
      <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: into ? c.strong : c.well }}>
        <Icon name={into ? "plus" : "minus"} size={14} color={into ? c.onStrong : c.ink} />
      </View>
      <View style={{ flex: 1 }}>
        <T weight={500}>{entry.head}</T>
        {!!(entry.about || entry.voucher) && (
          <T size={12} color="muted">
            {[entry.about, entry.voucher].filter(Boolean).join(" · ")}
          </T>
        )}
      </View>
      <View style={{ alignItems: "flex-end" }}>
        <Money value={into ? entry.credit : entry.debit} weight={600} />
        <T size={11} color="muted">
          {t(into ? "Put in" : "Taken out")}
        </T>
      </View>
    </View>
  );
};
