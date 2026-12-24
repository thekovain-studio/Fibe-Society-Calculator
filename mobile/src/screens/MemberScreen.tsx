import { View } from "react-native";
import { longDate, monthYear, t } from "../i18n";
import { monthIndex } from "../loanEngine";
import type { Screen } from "../LoanApp";
import { today } from "../loanForm";
import { knowsBalances, type Member, type MemberLoan } from "../server/data";
import { daysUntil } from "../server/calendar";
import { readStatus } from "../server/desk";
import { mayOpen } from "../server/session";
import { usePage } from "../server/usePage";
import type { ServerState } from "../server/useServer";
import { Button, Card, Line, Problems, SearchField, Section } from "../ui/controls";
import { FoundNames, Retry, TYPES, Unclear, useFinder, Waiting } from "../ui/MemberFinder";
import { MemberHead, type Picked } from "../ui/MemberPicker";
import { Money, T } from "../ui/Text";
import { Way } from "../ui/Way";

/** Finds a member on the society's server and puts one of their loans into the calculator. */
export const MemberScreen = ({ server, picked, go, onFill, onSignIn }: { server: ServerState; picked: Picked; go: (screen: Screen) => void; onFill: (member: Member, loan: MemberLoan) => void; onSignIn: () => void }) => {
  const { words, setWords, asked, names, open, setOpen, member, problem, retry: again, close } = useFinder(server, picked);
  // Its own page on the server. Without it the rest is still shown.
  const status = usePage(server, open ? `status-${open.memberNo}` : "", (signal) => readStatus(open!.memberNo, signal)).data;

  if (!server.signedIn)
    return (
      <>
        <Problems items={server.problem ? [t(server.problem)] : []} />
        <Card style={{ gap: 12 }}>
          <T center color="muted">
            {t("Sign in to the society's server to find a member")}
          </T>
          <View style={{ flexDirection: "row" }}>
            <Button kind="main" label={t("Sign in")} onPress={onSignIn} />
          </View>
        </Card>
      </>
    );

  const retry = !!problem && <Retry onPress={again} />;

  if (open)
    return (
      <>
        <MemberHead member={open} note={member?.joinedOn ? t("Joined {date}", { date: longDate(member.joinedOn) }) : ""} onOther={close} />
        {status && (!status.active || (status.retiresOn && (status.retired || daysUntil(status.retiresOn, today()) <= 365))) && (
          <Problems items={[!status.active ? t("This member is inactive") : t(status.retired ? "Retired on {date}" : "Retires on {date}", { date: longDate(status.retiresOn) })]} />
        )}
        <Problems items={problem ? [t(problem)] : []} />
        {retry}
        {!member && !problem && <Waiting text={t("Getting the loans")} />}
        {member && (
          <>
            {(member.rd || member.shares !== null) && (
              <Card style={{ paddingVertical: 8 }}>
                {member.rd && <Line label={t("RD balance")} value={<Money value={member.rd.balance} />} />}
                {member.rd && member.rd.locked > 0 && <Line label={t("RD locked for loans")} value={<Money value={member.rd.locked} />} />}
                {member.shares !== null && <Line label={t("Share balance")} value={<Money value={member.shares} />} />}
              </Card>
            )}
            {member.loans.some((loan) => !knowsBalances(member, loan)) && (
              <Problems items={[t("The RD or share figures are not complete, so what the member pays after them is left out")]} />
            )}
            {member.loans.map((loan) => (
              <LoanCard key={`${loan.type}-${loan.caseNo}`} loan={loan} onFill={() => onFill(member, loan)} />
            ))}
            {member.unclear.length > 0 && <Unclear member={member} />}
            {!member.loans.length && !member.unclear.length && <Waiting text={t("No running loans")} />}
            <Section title={t("More about this member")}>
              {mayOpen(server.session, "eligibility") && <Way icon="check" title="Can this member borrow?" about="Loan limit, RD and shares, by the society's rules" onPress={() => go("canBorrow")} />}
              {mayOpen(server.session, "saakh") && <Way icon="gauge" title="Member's Saakh score" about="How well a member has repaid and saved" onPress={() => go("score")} />}
              {mayOpen(server.session, "ledger") && <Way icon="statement" title="Member statement" about="Every entry in a member's accounts" onPress={() => go("ledger")} />}
            </Section>
          </>
        )}
      </>
    );

  return (
    <>
      <SearchField label={t("Find a member")} placeholder={t("Name or member number")} value={words} onChange={setWords} />
      <Problems items={problem ? [t(problem)] : []} />
      {retry}
      {!asked ? (
        <Waiting text={t("Type at least 2 letters or numbers")} />
      ) : names?.length ? (
        <FoundNames names={names} onOpen={setOpen} />
      ) : (
        !problem && <Waiting text={t(names ? "No member found" : "Searching")} />
      )}
      <T size={12} color="muted" center>
        {t("The society keeps a record of which members you open")}
      </T>
    </>
  );
};

const LoanCard = ({ loan, onFill }: { loan: MemberLoan; onFill: () => void }) => {
  const months = loan.unpaidMonths.map((m) => monthYear(monthIndex(m.month)));
  return (
    <Section title={`${t(TYPES[loan.type])} · ${loan.caseNo}`}>
      <Card style={{ paddingVertical: 8 }}>
        <Line label={t("Loan amount")} value={<Money value={loan.amount} />} />
        <Line label={t("Principal still owed")} value={<Money value={loan.principalOwed} weight={600} />} />
        <Line label={t("Monthly principal")} value={<Money value={loan.monthlyPrincipal} />} />
        <Line
          label={t("Unpaid months")}
          note={months.length > 4 ? undefined : months.join(", ")}
          value={
            <T weight={600} color={months.length ? "redText" : "ink"}>
              {String(months.length)}
            </T>
          }
        />
        {loan.closing && (
          <Line
            strong
            label={t("Amount to close")}
            note={t("As on the desktop, for {date}", { date: longDate(loan.closing.date) })}
            value={<Money value={loan.closing.amount} size={17} weight={600} />}
          />
        )}
        <View style={{ flexDirection: "row", marginTop: 8, marginBottom: 4 }}>
          <Button kind="main" icon="loan" label={t(loan.closing ? "Open this loan" : "Work out the closing amount")} onPress={onFill} />
        </View>
      </Card>
    </Section>
  );
};
