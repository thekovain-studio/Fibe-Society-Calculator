import { useEffect, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import { t } from "../i18n";
import type { LoanForm } from "../loanForm";
import { findMembers, knowsBalances, readMember, type Member, type MemberLoan, type MemberName } from "../server/data";
import type { ServerState } from "../server/useServer";
import { Button, Card, Press, Problems, SearchField, TextButton } from "./controls";
import { Icon } from "./Icon";
import { Money, T } from "./Text";
import { useColors } from "./theme";

export const TYPES = { RLN: "Regular", ALN: "Emergency", ELN: "Against RD" };
/** Waits until the typing pauses, so not every letter is asked. */
const PAUSE = 350;

/** Looks for members while a name or number is typed, and reads the one that is opened. */
export const useFinder = ({ explain, signedIn }: ServerState, outside?: { member: MemberName | null; pick: (member: MemberName | null) => void }) => {
  const [words, setWords] = useState("");
  const [names, setNames] = useState<MemberName[] | null>(null);
  const [inside, setInside] = useState<MemberName | null>(null);
  const [open, setOpen] = outside ? [outside.member, outside.pick] : [inside, setInside];
  const [member, setMember] = useState<Member | null>(null);
  const [problem, setProblem] = useState("");
  const [again, setAgain] = useState(0);
  const wanted = words.trim();

  useEffect(() => {
    if (!signedIn) setInside(null);
  }, [signedIn]);

  useEffect(() => {
    setNames(null);
    setProblem("");
    if (!signedIn || wanted.length < 2) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const found = await findMembers(wanted, stop.signal);
        if (!stop.signal.aborted) setNames(found);
      } catch (e) {
        if (stop.signal.aborted) return;
        const text = await explain(e);
        if (!stop.signal.aborted) setProblem(text);
      }
    }, PAUSE);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [again, explain, signedIn, wanted]);

  useEffect(() => {
    setMember(null);
    if (!open) return;
    setProblem("");
    const stop = new AbortController();
    readMember(open.memberNo, stop.signal).then(
      (x) => !stop.signal.aborted && setMember(x),
      async (e) => {
        if (stop.signal.aborted) return;
        const text = await explain(e);
        if (!stop.signal.aborted) setProblem(text);
      }
    );
    return () => stop.abort();
  }, [again, explain, open]);

  return {
    words,
    setWords,
    /** Enough is typed to search. */
    asked: wanted.length >= 2,
    names,
    open,
    setOpen,
    member,
    problem,
    retry: () => setAgain((n) => n + 1),
    close: () => {
      setProblem("");
      setOpen(null);
    },
  };
};

export const Waiting = ({ text }: { text: string }) => (
  <Card style={{ paddingVertical: 20 }}>
    <T color="muted" center aria-live="polite">
      {text}
    </T>
  </Card>
);

export const Retry = ({ onPress }: { onPress: () => void }) => (
  <View style={{ flexDirection: "row" }}>
    <Button icon="renew" label={t("Try again")} onPress={onPress} />
  </View>
);

/** Why a loan of this member cannot be filled in. */
export const Unclear = ({ member }: { member: Member }) => (
  <Problems
    items={member.unclear.map(({ caseNo: n, note }) =>
      t(/repaid/i.test(note) ? "Loan {n} looks repaid in the ledger. Check it on the desktop" : "Loan {n} cannot be filled in. Check it on the desktop", { n })
    )}
  />
);

const Choice = ({ label, title, note, chosen, children, onPress }: { label: string; title: string; note: string; chosen?: boolean; children?: ReactNode; onPress: () => void }) => {
  const c = useColors();
  return (
    <Press
      aria-label={label}
      aria-selected={chosen}
      onPress={onPress}
      style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52, paddingHorizontal: 12, paddingVertical: 6 }}
    >
      <View style={{ flex: 1 }}>
        <T weight={600}>{title}</T>
        <T size={12} color="muted">
          {note}
        </T>
      </View>
      {children}
      <Icon name={chosen ? "check" : "next"} color={chosen ? c.ink : c.muted} />
    </Press>
  );
};

/** A short search can find thousands of members, and drawing them all stops the phone for a moment. */
export const FIRST_NAMES = 50;
export const FoundNames = ({ names, onOpen }: { names: MemberName[]; onOpen: (member: MemberName) => void }) => (
  <>
    <Card style={{ padding: 4 }}>
      {names.slice(0, FIRST_NAMES).map((x) => (
        <Choice key={x.memberNo} label={`${x.name}, ${x.memberNo}`} title={x.name} note={`${t("Member")} ${x.memberNo}`} onPress={() => onOpen(x)} />
      ))}
    </Card>
    {names.length > FIRST_NAMES && (
      <T size={12} color="muted" center>
        {t("Only the first {n} members are shown. Type more of the name or number", { n: FIRST_NAMES })}
      </T>
    )}
  </>
);

/**
 * The search above the loan's figures. A member's only loan is filled in at once;
 * with more loans the list stays, to go from one to the other.
 */
export const MemberFinder = ({
  server,
  form,
  onFill,
  onSignIn,
}: {
  server: ServerState;
  form: LoanForm;
  onFill: (member: Member, loan: MemberLoan) => void;
  onSignIn: () => void;
}) => {
  const finder = useFinder(server);
  const { asked, names, open, member, problem, setWords, setOpen } = finder;
  const fill = useRef(onFill);
  fill.current = onFill;

  useEffect(() => {
    if (!member || member.loans.length !== 1 || member.unclear.length || !knowsBalances(member, member.loans[0])) return;
    fill.current(member, member.loans[0]);
    setOpen(null);
    setWords("");
  }, [member, setOpen, setWords]);

  if (!server.signedIn)
    return (
      <>
        <Problems items={server.problem ? [t(server.problem)] : []} />
        <Card style={{ padding: 4 }}>
          <Choice label={t("Find a member")} title={t("Find a member")} note={t("Sign in to the society's server to find a member")} onPress={onSignIn} />
        </Card>
      </>
    );

  if (open)
    return (
      <>
        <Card style={{ padding: 4 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 12, minHeight: 48 }}>
            <View style={{ flex: 1 }}>
              <T weight={600} role="heading">
                {open.name}
              </T>
              <T size={12} color="muted" aria-live="polite">
                {member
                  ? t(member.loans.length ? "Choose the loan" : "No running loans")
                  : problem
                    ? `${t("Member")} ${open.memberNo}`
                    : t("Getting the loans")}
              </T>
            </View>
            <TextButton
              label={t("Another member")}
              onPress={() => {
                finder.close();
                setWords("");
              }}
            />
          </View>
          {member?.loans.map((x) => (
            <Choice
              key={`${x.type}-${x.caseNo}`}
              label={`${t(TYPES[x.type])} · ${x.caseNo}`}
              title={`${t(TYPES[x.type])} · ${x.caseNo}`}
              note={t(x.closing ? "Amount to close" : "Principal still owed")}
              chosen={form.memberNo === member.memberNo && form.loanNo === x.caseNo}
              onPress={() => onFill(member, x)}
            >
              <Money value={x.closing?.amount ?? x.principalOwed} weight={600} />
            </Choice>
          ))}
        </Card>
        {member?.loans.some((x) => !knowsBalances(member, x)) && (
          <Problems items={[t("The RD or share figures are not complete, so what the member pays after them is left out")]} />
        )}
        {member && member.unclear.length > 0 && <Unclear member={member} />}
        {!!problem && (
          <>
            <Problems items={[t(problem)]} />
            <Retry onPress={finder.retry} />
          </>
        )}
      </>
    );

  return (
    <>
      <SearchField label={t("Find a member")} placeholder={t("Find a member by name or number")} value={finder.words} onChange={setWords} />
      {!!problem && (
        <>
          <Problems items={[t(problem)]} />
          <Retry onPress={finder.retry} />
        </>
      )}
      {asked && !problem && (names?.length ? <FoundNames names={names} onOpen={setOpen} /> : <Waiting text={t(names ? "No member found" : "Searching")} />)}
      {asked && (
        <T size={12} color="muted" center>
          {t("The society keeps a record of which members you open")}
        </T>
      )}
    </>
  );
};
