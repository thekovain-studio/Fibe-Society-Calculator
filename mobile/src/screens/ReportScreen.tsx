import { useEffect, useRef, useState } from "react";
import { Image, View } from "react-native";
import { longDate, t } from "../i18n";
import { asLocalDate } from "../loanForm";
import { phoneName } from "../server/net";
import { problemText } from "../server/problems";
import {
  blankDraft,
  canSend,
  KINDS,
  keepDraftReport,
  LIMITS,
  PLACES,
  readDraftReport,
  readMoves,
  readReports,
  sendReport,
  URGENCIES,
  type Draft,
  type Kind,
  type Picture,
  type Report,
  type Standing,
  type Urgency,
} from "../server/reports";
import { Refusal } from "../server/link";
import { isPhoneRefused } from "../server/session";
import { NOT_YET, usePage } from "../server/usePage";
import type { ServerState } from "../server/useServer";
import { pickPicture } from "../share";
import { Button, Card, FieldLabel, Fields, fieldStyle, Press, Problems, Round, Segmented, TextField } from "../ui/controls";
import { feel } from "../ui/feel";
import { Icon } from "../ui/Icon";
import { Retry, Waiting } from "../ui/MemberFinder";
import { SignInFirst } from "../ui/SignInFirst";
import { T } from "../ui/Text";
import { useColors } from "../ui/theme";

const KIND_NAMES: Record<Kind, string> = { BUG: "Problem", QUESTION: "Question", FEATURE_REQUEST: "Idea", OTHER: "Other" };
const KIND_HELP: Record<Kind, string> = {
  BUG: "Something does not work or shows a wrong result",
  QUESTION: "How do I do something?",
  FEATURE_REQUEST: "Something new you would like",
  OTHER: "Anything else",
};
const URGENCY_NAMES: Record<Urgency, string> = { LOW: "Low", MEDIUM: "Medium", HIGH: "High", CRITICAL: "Critical" };
const STANDING_NAMES: Record<Standing, string> = { OPEN: "Open", IN_PROGRESS: "In progress", RESOLVED: "Solved", CLOSED: "Closed" };

/** Raise a ticket about the app, and follow the ones raised before. */
export const ReportScreen = ({ server, onSignIn }: { server: ServerState; onSignIn: () => void }) => {
  const [tab, setTab] = useState<"new" | "mine">("new");
  if (!server.signedIn) return <SignInFirst server={server} text="Sign in to the society's server to report a problem. The server passes it on to the developers" onSignIn={onSignIn} />;
  return (
    <>
      <Fields>
        <Segmented<"new" | "mine">
          label={t("Reports")}
          value={tab}
          onChange={setTab}
          options={[
            { value: "new", label: t("New report") },
            { value: "mine", label: t("My reports") },
          ]}
        />
      </Fields>
      {tab === "new" ? <NewReport server={server} onMine={() => setTab("mine")} /> : <MyReports server={server} />}
    </>
  );
};

const NewReport = ({ server, onMine }: { server: ServerState; onMine: () => void }) => {
  const c = useColors();
  const [draft, setDraft] = useState(readDraftReport);
  const [picture, setPicture] = useState<Picture | null>(null);
  const [problem, setProblem] = useState("");
  const [sending, setSending] = useState(false);
  const [ticket, setTicket] = useState("");
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => void (alive.current = false);
  }, []);

  const change = (part: Partial<Draft>) => {
    const next = { ...draft, ...part };
    setDraft(next);
    keepDraftReport(next);
    setProblem("");
  };
  const addPicture = async () => {
    setProblem("");
    try {
      const picked = await pickPicture();
      if (!picked || !alive.current) return;
      if (picked === "notPicture") return setProblem("Only a PNG or JPEG picture can be added");
      if (picked === "tooBig") return setProblem("This picture is larger than 3 MB. Crop it or choose another one");
      setPicture(picked);
    } catch {
      if (alive.current) setProblem("Could not open the picture. Try again");
    }
  };
  const submit = async () => {
    if (sending) return;
    if (!canSend(draft)) {
      feel("wrong");
      return setProblem(draft.title.trim().length < LIMITS.title[0] ? "Give it a short title, at least 5 letters" : "Describe it a little more, at least 10 letters");
    }
    setSending(true);
    setProblem("");
    try {
      const number = await sendReport(draft, picture, phoneName());
      feel("done");
      const blank = blankDraft();
      keepDraftReport(blank);
      if (!alive.current) return;
      setDraft(blank);
      setPicture(null);
      setTicket(number);
    } catch (e) {
      feel("wrong");
      const known = e instanceof Refusal ? e : null;
      const text =
        known?.status === 404
          ? NOT_YET
          : known && (known.status === 401 || isPhoneRefused(known))
            ? await server.explain(e)
            : known?.status === 429
              ? "Too many reports in a short time. Try again in a few minutes"
              : problemText(e, "read");
      if (alive.current) setProblem(text);
    }
    if (alive.current) setSending(false);
  };

  if (ticket)
    return (
      <>
        <Card style={{ alignItems: "center", gap: 4, paddingVertical: 24 }}>
          <Icon name="check" size={28} />
          <T color="muted">{t("Your report number")}</T>
          <T testID="ticket" size={28} weight={600} aria-live="polite">
            {ticket}
          </T>
          <T color="muted" center>
            {t("It is on its way to the developers. Follow it under My reports")}
          </T>
        </Card>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Button kind="main" label={t("See my reports")} onPress={onMine} />
          <Button label={t("Another report")} onPress={() => setTicket("")} />
        </View>
      </>
    );

  return (
    <>
      <Fields>
        <Segmented<Kind>
          label={t("What is it?")}
          help={t(KIND_HELP[draft.kind])}
          value={draft.kind}
          onChange={(kind) => change({ kind })}
          options={KINDS.map((value) => ({ value, label: t(KIND_NAMES[value]) }))}
        />
        <Segmented<Urgency>
          label={t("How urgent is it?")}
          value={draft.urgency}
          onChange={(urgency) => change({ urgency })}
          options={URGENCIES.map((value) => ({ value, label: t(URGENCY_NAMES[value]) }))}
        />
        <View style={fieldStyle(true)}>
          <FieldLabel>{t("Where in the app?")}</FieldLabel>
          <View role="radiogroup" aria-label={t("Where in the app?")} style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {PLACES.map((place) => {
              const on = draft.place === place;
              return (
                <Press
                  key={place}
                  kind="tick"
                  role="radio"
                  aria-label={t(place)}
                  aria-checked={on}
                  hitSlop={4}
                  onPress={() => change({ place })}
                  style={{ minHeight: 36, justifyContent: "center", paddingHorizontal: 14, borderRadius: 18, backgroundColor: on ? c.strong : c.raised, boxShadow: on ? undefined : c.lift }}
                >
                  <T size={13} weight={500} color={on ? "onStrong" : "muted"}>
                    {t(place)}
                  </T>
                </Press>
              );
            })}
          </View>
        </View>
        <TextField
          wide
          label={t("Title")}
          placeholder={t("Such as: the penalty looks wrong")}
          autoCapitalize="sentences"
          maxLength={LIMITS.title[1]}
          value={draft.title}
          onChange={(title) => change({ title })}
        />
        <TextField
          wide
          multiline
          label={t("What happened?")}
          placeholder={t("What did you do, and what did you expect?")}
          autoCapitalize="sentences"
          maxLength={LIMITS.what[1]}
          value={draft.what}
          onChange={(what) => change({ what })}
        />
        {picture ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flexBasis: "100%" }}>
            <Image source={{ uri: picture.uri }} aria-label={t("The picture you added")} resizeMode="contain" style={{ width: 56, height: 80, borderRadius: 10, backgroundColor: c.well }} />
            <T style={{ flex: 1 }} color="muted">
              {t("Picture added")}
            </T>
            <Round icon="trash" label={t("Remove the picture")} onPress={() => setPicture(null)} />
          </View>
        ) : (
          <Button icon="picture" label={t("Add a screenshot")} onPress={addPicture} />
        )}
      </Fields>
      <T size={12} color="muted" center>
        {t("This goes to the app's developers, outside the society. Leave out members' names, numbers and amounts, also in the picture")}
      </T>
      <Problems items={problem ? [t(problem)] : []} />
      <View style={{ flexDirection: "row" }}>
        <Button kind="main" icon="send" label={t(sending ? "Sending" : "Send the report")} onPress={submit} />
      </View>
      <T size={12} color="muted" center>
        {t("Sent as {name}, with the app's version and this phone's model", { name: server.session!.name })}
      </T>
    </>
  );
};

const MyReports = ({ server }: { server: ServerState }) => {
  const { data, problem, retry } = usePage(server, "reports", readReports);
  const [open, setOpen] = useState<number | null>(null);
  return (
    <>
      {!!problem && (
        <>
          <Problems items={[t(problem)]} />
          <Retry onPress={retry} />
        </>
      )}
      {!data && !problem && <Waiting text={t("Getting your reports")} />}
      {data && !data.length && <Waiting text={t("You have not reported anything yet")} />}
      {data?.map((x) => (
        <OneReport key={x.id} report={x} server={server} open={open === x.id} onPress={() => setOpen(open === x.id ? null : x.id)} />
      ))}
      {!!data?.length && (
        <T size={12} color="muted" center>
          {t("Reports you raised on the desktop are listed too")}
        </T>
      )}
    </>
  );
};

const onDay = (at: string) => (at ? longDate(asLocalDate(new Date(at))) : "");
const OneReport = ({ report, server, open, onPress }: { report: Report; server: ServerState; open: boolean; onPress: () => void }) => {
  const c = useColors();
  const { data, problem } = usePage(server, open ? `moves-${report.id}` : "", (signal) => readMoves(report.id, signal));
  const over = report.standing === "RESOLVED" || report.standing === "CLOSED";
  return (
    <Card style={{ padding: 0 }}>
      <Press
        aria-label={`${report.ticket}, ${report.title}, ${t(STANDING_NAMES[report.standing])}`}
        aria-expanded={open}
        onPress={onPress}
        style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14 }}
      >
        <View style={{ flex: 1 }}>
          <T weight={600} numberOfLines={open ? undefined : 1}>
            {report.title}
          </T>
          <T size={12} color="muted">
            {[report.ticket, onDay(report.at)].filter(Boolean).join(" · ")}
          </T>
        </View>
        <View style={{ paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, backgroundColor: over ? c.strong : c.well }}>
          <T size={12} weight={600} color={over ? "onStrong" : "ink"}>
            {t(STANDING_NAMES[report.standing])}
          </T>
        </View>
      </Press>
      {open && (
        <View style={{ gap: 10, paddingHorizontal: 14, paddingBottom: 14 }}>
          <T>{report.what}</T>
          {data?.map((move, i) => (
            <View key={i} style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
              <T size={13} weight={500}>
                {t(STANDING_NAMES[move.standing])}
              </T>
              <T size={13} color="muted">
                {onDay(move.at)}
              </T>
            </View>
          ))}
          {!!problem && (
            <T size={12} color="muted" role="alert">
              {t(problem)}
            </T>
          )}
          {!!report.jira && (
            <T size={12} color="muted">
              {t("Developers' number: {n}", { n: report.jira })}
            </T>
          )}
        </View>
      )}
    </Card>
  );
};
