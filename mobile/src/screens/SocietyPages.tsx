import { useState } from "react";
import { View } from "react-native";
import { longDate, t } from "../i18n";
import type { Screen } from "../LoanApp";
import { asLocalDate, today } from "../loanForm";
import { daysUntil } from "../server/calendar";
import type { MemberName } from "../server/data";
import { readAlerts, readFigures, readInsurance, readNotices, readRetirees, type Alert, type Leaving, type Notice, type Retiree } from "../server/desk";
import { usePage } from "../server/usePage";
import type { ServerState } from "../server/useServer";
import { Card, Fields, Line, Press, Problems, Section, Segmented } from "../ui/controls";
import { Icon } from "../ui/Icon";
import { Loaded } from "../ui/Loaded";
import { Waiting } from "../ui/MemberFinder";
import { Meter } from "../ui/Meter";
import { SignInFirst } from "../ui/SignInFirst";
import { Row } from "../ui/Table";
import { Money, T } from "../ui/Text";
import { useColors } from "../ui/theme";
import { Way } from "../ui/Way";

interface Props {
  server: ServerState;
  go: (screen: Screen) => void;
  /** Opens a member's own page. */
  onMember: (member: MemberName) => void;
}
const onDay = (at: string) => (at && !Number.isNaN(Date.parse(at)) ? longDate(asLocalDate(new Date(at))) : "");

/* ---------- Notices and alerts ---------- */

export const NoticesScreen = ({ server, go, onMember }: Props) => {
  const [tab, setTab] = useState<"notices" | "alerts">("notices");
  if (!server.signedIn) return <SignInFirst server={server} text="Sign in to the society's server to see its notices and alerts" onSignIn={() => go("server")} />;
  return (
    <>
      <Fields>
        <Segmented<"notices" | "alerts">
          label={t("Show")}
          value={tab}
          onChange={setTab}
          options={[
            { value: "notices", label: t("Notices") },
            { value: "alerts", label: t("Alerts") },
          ]}
        />
      </Fields>
      {tab === "notices" ? <Notices server={server} /> : <Alerts server={server} onMember={onMember} />}
    </>
  );
};

const Notices = ({ server }: { server: ServerState }) => {
  const page = usePage(server, "notices", (signal) => readNotices(signal));
  return (
    <Loaded page={page} waiting="Getting the notices">
      {page.data && !page.data.length && <Waiting text={t("No notices")} />}
      {page.data?.map((x) => <OneNotice key={x.id} notice={x} />)}
    </Loaded>
  );
};
const OneNotice = ({ notice }: { notice: Notice }) => (
  <Card style={{ gap: 4 }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      {notice.important && <Tag text={t("Important")} />}
      {notice.own && <Tag text={t("Only you see this")} quiet />}
      <T weight={600} style={{ flex: 1 }}>
        {notice.title}
      </T>
    </View>
    <T>{notice.message}</T>
    <T size={12} color="muted">
      {[notice.by, onDay(notice.at)].filter(Boolean).join(" · ")}
    </T>
  </Card>
);
const Tag = ({ text, quiet }: { text: string; quiet?: boolean }) => {
  const c = useColors();
  return (
    <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, backgroundColor: quiet ? c.well : c.strong }}>
      <T size={11} weight={600} color={quiet ? "ink" : "onStrong"}>
        {text}
      </T>
    </View>
  );
};

const Alerts = ({ server, onMember }: { server: ServerState; onMember: (member: MemberName) => void }) => {
  const page = usePage(server, "alerts", (signal) => readAlerts(signal));
  const x = page.data;
  return (
    <Loaded page={page} waiting="Getting the alerts">
      {x && !x.items.length && <Waiting text={t("Nothing needs attention")} />}
      {x?.items.map((a) => <OneAlert key={a.id} alert={a} onMember={onMember} />)}
      {x && x.total > x.items.length && <More shown={x.items.length} total={x.total} />}
    </Loaded>
  );
};
const OneAlert = ({ alert, onMember }: { alert: Alert; onMember: (member: MemberName) => void }) => {
  const c = useColors();
  const inside = (
    <Card style={{ flexDirection: "row", gap: 12 }}>
      <Icon name="alert" color={alert.urgent ? c.red : c.muted} />
      <View style={{ flex: 1, gap: 2 }}>
        <T weight={600}>{alert.title}</T>
        {!!alert.about && (
          <T size={13} color="muted">
            {alert.about}
          </T>
        )}
      </View>
      {!!alert.memberNo && <Icon name="next" color={c.muted} />}
    </Card>
  );
  if (!alert.memberNo) return inside;
  return (
    <Press
      aria-label={`${alert.title}. ${t("Open the member")}`}
      onPress={() => onMember({ memberNo: alert.memberNo, name: alert.memberName || `${t("Member")} ${alert.memberNo}` })}
    >
      {inside}
    </Press>
  );
};
const More = ({ shown, total }: { shown: number; total: number }) => (
  <T size={12} color="muted" center>
    {t("The first {n} of {total}. See the rest on the desktop", { n: shown, total })}
  </T>
);

/* ---------- Members who retire ---------- */

export const RetiringScreen = ({ server, go, onMember }: Props) => {
  const [which, setWhich] = useState<Leaving>("upcoming");
  const [months, setMonths] = useState(6);
  const page = usePage(server, `retiring-${which}-${which === "upcoming" ? months : 0}`, (signal) => readRetirees(which, months, signal));
  if (!server.signedIn) return <SignInFirst server={server} text="Sign in to the society's server to see who retires soon" onSignIn={() => go("server")} />;
  const x = page.data;
  return (
    <>
      <Fields>
        <Segmented<Leaving>
          label={t("Show")}
          help={t(which === "upcoming" ? "Members whose retirement date is near" : which === "retired-rd" ? "Retired, with money still in RD" : "Retired with no RD left. They can be marked inactive on the desktop")}
          value={which}
          onChange={setWhich}
          options={[
            { value: "upcoming", label: t("Soon") },
            { value: "retired-rd", label: t("RD left") },
            { value: "ready", label: t("Finished") },
          ]}
        />
        {which === "upcoming" && (
          <Segmented<number>
            label={t("Within")}
            value={months}
            onChange={setMonths}
            options={[3, 6, 12].map((n) => ({ value: n, label: t("{n} months", { n }) }))}
          />
        )}
      </Fields>
      <Loaded page={page} waiting="Getting the members">
        {x && !x.items.length && <Waiting text={t("No members here")} />}
        {!!x?.items.length && (
          <T testID="how-many" color="muted" style={{ paddingHorizontal: 4 }}>
            {t("Members: {n}", { n: x.total })}
          </T>
        )}
        {x?.items.map((m) => <OneRetiree key={m.memberNo} x={m} onPress={() => onMember({ memberNo: m.memberNo, name: m.name })} />)}
        {x && x.total > x.items.length && <More shown={x.items.length} total={x.total} />}
      </Loaded>
    </>
  );
};
const OneRetiree = ({ x, onPress }: { x: Retiree; onPress: () => void }) => {
  const left = x.date ? daysUntil(x.date, today()) : 0;
  return (
    <Press aria-label={`${x.name}, ${x.memberNo}`} onPress={onPress}>
      <Card style={{ gap: 6 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
          <View style={{ flex: 1 }}>
            <T weight={600}>{x.name}</T>
            <T size={12} color="muted">
              {[`${t("Member")} ${x.memberNo}`, x.office].filter(Boolean).join(" · ")}
            </T>
          </View>
          {!!x.date && (
            <View style={{ alignItems: "flex-end" }}>
              <T weight={600}>{longDate(x.date)}</T>
              {left > 0 && (
                <T size={12} color={left <= 30 ? "redText" : "muted"} weight={left <= 30 ? 600 : 400}>
                  {left === 1 ? t("Tomorrow") : t("In {n} days", { n: left })}
                </T>
              )}
            </View>
          )}
        </View>
        <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
          <T size={13} color="muted">
            {t("RD")} <Money size={13} value={x.rd} />
          </T>
          <T size={13} color="muted">
            {t("Loans")} <Money size={13} weight={x.loans > 0 ? 600 : 400} value={x.loans} />
          </T>
        </View>
      </Card>
    </Press>
  );
};

/* ---------- Group insurance ---------- */

export const InsuranceScreen = ({ server, go }: Props) => {
  const page = usePage(server, "insurance", (signal) => readInsurance(signal));
  if (!server.signedIn) return <SignInFirst server={server} text="Sign in to the society's server to see the group insurance" onSignIn={() => go("server")} />;
  const now = page.data?.find((x) => x.now);
  const before = page.data?.filter((x) => !x.now && x.run) ?? [];
  return (
    <>
      <Loaded page={page} waiting="Getting the group insurance">
        {page.data && !page.data.length && <Waiting text={t("No financial year is set up")} />}
        {now &&
          (now.run ? (
            <>
              <Card style={{ alignItems: "center", paddingVertical: 20 }}>
                <T color="muted">{t("For each member, {year}", { year: now.label })}</T>
                <Money testID="per-member" value={now.run.perMember} size={34} weight={600} />
              </Card>
              <Card style={{ paddingVertical: 8 }}>
                <Line label={t("Premium for the year")} value={<Money value={now.run.sum} />} />
                <Line label={t("Members charged")} value={String(now.run.members)} />
                <Line label={t("Taken from RD in all")} value={<Money value={now.run.charged} weight={600} />} />
                {!!now.run.on && <Line label={t("Posted on")} value={longDate(now.run.on)} />}
                {!!now.run.voucher && <Line label={t("Voucher")} value={now.run.voucher} />}
              </Card>
            </>
          ) : (
            <Problems items={[t("Not posted yet for {year}. It is posted on the desktop", { year: now.label })]} />
          ))}
        {before.length > 0 && (
          <Section title={t("Earlier years")}>
            <Card>
              <Row head cells={[t("Year"), t("Each member"), t("In all")]} />
              {before.map((x) => (
                <Row key={x.label} cells={[x.label, <Money key="a" value={x.run!.perMember} />, <Money key="b" value={x.run!.charged} />]} />
              ))}
            </Card>
          </Section>
        )}
      </Loaded>
      <Way icon="shield" title="Work out a member's share" about="For a member who joined during the year" onPress={() => go("insurance")} />
    </>
  );
};

/* ---------- The society's figures ---------- */

export const FiguresScreen = ({ server, go }: Props) => {
  const page = usePage(server, "figures", (signal) => readFigures(signal));
  if (!server.signedIn) return <SignInFirst server={server} text="Sign in to the society's server to see its figures" onSignIn={() => go("server")} />;
  const x = page.data;
  const cash = x?.cash.at(-1);
  return (
    <Loaded page={page} waiting="Getting the figures">
      {x && (
        <>
          {cash && (
            <Card style={{ alignItems: "center", paddingVertical: 20 }}>
              <T color="muted">{t("Cash in hand")}</T>
              <Money testID="cash" value={cash.closing} size={34} weight={600} />
              <T size={12} color="muted">
                {longDate(cash.date)}
              </T>
            </Card>
          )}
          {(x.demand || x.rd) && (
            <Section title={t("This month")}>
              {x.demand && <Collected label="Demand recovered" x={x.demand} />}
              {x.rd && <Collected label="RD instalments paid" x={x.rd} note={x.rd.unpaid ? t("Members who have not paid: {n}", { n: x.rd.unpaid }) : ""} />}
            </Section>
          )}
          {x.applications && (
            <Section title={t("Loan applications")}>
              <Card>
                <Row head cells={["", t("How many"), t("Amount")]} />
                {(
                  [
                    ["Waiting for approval", x.applications.pending],
                    ["Approved, not paid out yet", x.applications.sanctioned],
                    ["Paid out this month", x.applications.paid],
                  ] as const
                ).map(([label, v]) => (
                  <Row key={label} cells={[t(label), String(v.count), <Money key="m" value={v.amount} />]} />
                ))}
              </Card>
            </Section>
          )}
          <Section title={t("Members' money")}>
            <Card style={{ paddingVertical: 8 }}>
              {x.shares !== null && <Line label={t("Shares")} value={<Money value={x.shares} />} />}
              {x.compulsory !== null && <Line label={t("Recurring deposits")} value={<Money value={x.compulsory} />} />}
              {x.savings && <Line label={t("Savings")} note={t("Accounts: {n}", { n: x.savings.count })} value={<Money value={x.savings.amount} />} />}
              {x.newMembers && <Line label={t("New members this month")} note={t("Last month: {n}", { n: x.newMembers.before })} value={String(x.newMembers.now)} />}
            </Card>
          </Section>
          {x.cash.length > 1 && (
            <Section title={t("Cash, day by day")}>
              <Card>
                <Row head cells={[t("Date"), t("Came in"), t("Went out")]} />
                {[...x.cash].reverse().map((d) => (
                  <Row key={d.date} cells={[longDate(d.date), <Money key="a" value={d.receipts} />, <Money key="b" value={d.payments} />]} />
                ))}
              </Card>
            </Section>
          )}
        </>
      )}
    </Loaded>
  );
};
const Collected = ({ label, x, note }: { label: string; x: { asked: number; got: number }; note?: string }) => (
  <Card style={{ gap: 8 }}>
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
      <T weight={600} style={{ flex: 1 }}>
        {t(label)}
      </T>
      <T weight={600}>{x.asked > 0 ? `${Math.floor((x.got / x.asked) * 100)}%` : "–"}</T>
    </View>
    <Meter part={x.asked > 0 ? x.got / x.asked : 0} />
    <T size={13} color="muted">
      <Money size={13} value={x.got} /> {t("of")} <Money size={13} value={x.asked} />
    </T>
    {!!note && (
      <T size={12} color="muted">
        {note}
      </T>
    )}
  </Card>
);
