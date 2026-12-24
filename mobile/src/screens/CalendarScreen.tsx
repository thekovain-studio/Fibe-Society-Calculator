import { useState } from "react";
import { View } from "react-native";
import { longDate, monthName, monthYear, t } from "../i18n";
import { monthIndex } from "../loanEngine";
import { asLocalDate, today } from "../loanForm";
import { COMING, daysUntil, EVENT_NAMES, holidayPage, isOn, keptPage, monthPage, readCalendar, type SocietyEvent } from "../server/calendar";
import { usePage } from "../server/usePage";
import type { ServerState } from "../server/useServer";
import { Card, Fields, Press, Problems, Round, Section, Segmented, TextButton } from "../ui/controls";
import { MonthGrid } from "../ui/MonthGrid";
import { Retry, Waiting } from "../ui/MemberFinder";
import { SignInFirst } from "../ui/SignInFirst";
import { T } from "../ui/Text";
import { useColors } from "../ui/theme";

type View3 = "month" | "coming" | "holidays";

const when = (x: SocietyEvent, now: string) => {
  if (x.to < now) return t("Over");
  if (x.from <= now) return t(x.from === x.to ? "Today" : "Running now");
  const n = daysUntil(x.from, now);
  return n === 1 ? t("Tomorrow") : t("In {n} days", { n });
};
const dates = (x: SocietyEvent) => (x.from === x.to ? longDate(x.from) : t("{from} to {to}", { from: longDate(x.from), to: longDate(x.to) }));

/** Holidays and events, as the society entered them on the desktop. */
export const CalendarScreen = ({ server, onSignIn }: { server: ServerState; onSignIn: () => void }) => {
  const now = today();
  const [view, setView] = useState<View3>("month");
  const [month, setMonth] = useState(() => monthIndex(now));
  const [day, setDay] = useState("");
  const year = Math.floor(month / 12);
  const page = view === "month" ? monthPage(month) : view === "coming" ? COMING : holidayPage(year);
  const { data, problem, retry } = usePage(server, page, (signal) => readCalendar(page, signal));

  if (!server.signedIn) return <SignInFirst server={server} text="Sign in to the society's server to see its holidays and events" onSignIn={onSignIn} />;

  // What was read before is shown at once, and stays when the server is out of reach.
  const known = data ?? keptPage(page);
  const events = known?.events ?? [];
  const shown = view === "month" && day ? events.filter((x) => isOn(x, day)) : events;
  const turn = (by: number) => {
    setMonth(month + by);
    setDay("");
  };

  return (
    <>
      <Fields>
        <Segmented<View3>
          label={t("Show")}
          value={view}
          onChange={(next) => {
            setView(next);
            setDay("");
          }}
          options={[
            { value: "month", label: t("Month") },
            { value: "coming", label: t("Coming up") },
            { value: "holidays", label: t("Holidays") },
          ]}
        />
      </Fields>
      {view !== "coming" && (
        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Round icon="back" label={t(view === "month" ? "Previous month" : "Previous year")} onPress={() => turn(view === "month" ? -1 : -12)} />
            <T testID="period" size={17} weight={600} aria-live="polite">
              {view === "month" ? monthYear(month) : String(year)}
            </T>
            <Round icon="next" label={t(view === "month" ? "Next month" : "Next year")} onPress={() => turn(view === "month" ? 1 : 12)} />
          </View>
          {view === "month" && (
            <MonthGrid
              month={month}
              chosen={day}
              marked={(date) =>
                events
                  .filter((x) => isOn(x, date))
                  .map((x) => x.title)
                  .join(", ")
              }
              onPick={(date) => setDay(date === day ? "" : date)}
            />
          )}
        </Card>
      )}
      {!!problem && (
        <>
          <Problems items={[t(problem)]} />
          {known && (
            <T size={12} color="muted" center>
              {t("Shown as it was on {date}", { date: longDate(asLocalDate(new Date(known.at))) })}
            </T>
          )}
          <Retry onPress={retry} />
        </>
      )}
      {!known && !problem && <Waiting text={t("Getting the calendar")} />}
      {known && (
        <Section
          title={view === "month" ? (day ? longDate(day) : t("This month's events")) : t(view === "coming" ? "The next 6 months" : "Holidays")}
          action={day ? <TextButton label={t("Whole month")} onPress={() => setDay("")} /> : undefined}
        >
          {shown.length ? (
            shown.map((x) => <OneEvent key={x.id} event={x} now={now} />)
          ) : (
            <Waiting text={t(day ? "Nothing on this day" : "Nothing in the calendar")} />
          )}
        </Section>
      )}
      <T size={12} color="muted" center>
        {t("For information only. It changes no due date and no calculation")}
      </T>
    </>
  );
};

const OneEvent = ({ event, now }: { event: SocietyEvent; now: string }) => {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const more = event.message || event.note;
  const soon = event.to >= now && daysUntil(event.from, now) <= 1;
  return (
    <Card style={{ padding: 0, opacity: event.to < now ? 0.65 : 1 }}>
      <Press
        aria-label={[event.title, t(EVENT_NAMES[event.kind]), dates(event), when(event, now)].join(", ")}
        aria-expanded={more ? open : undefined}
        disabled={!more}
        onPress={() => setOpen(!open)}
        style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 12 }}
      >
        <View style={{ width: 44, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: c.well }}>
          <T size={17} weight={600}>
            {Number(event.from.slice(8))}
          </T>
          <T size={11} color="muted">
            {monthName(Number(event.from.slice(5, 7)) - 1)}
          </T>
        </View>
        <View style={{ flex: 1 }}>
          <T weight={600}>{event.title}</T>
          <T size={12} color="muted">
            {[t(EVENT_NAMES[event.kind]), event.from !== event.to && dates(event)].filter(Boolean).join(" · ")}
          </T>
        </View>
        <T size={12} weight={soon ? 600 : 400} color={soon ? "ink" : "muted"}>
          {when(event, now)}
        </T>
      </Press>
      {open && (
        <View style={{ gap: 8, paddingHorizontal: 14, paddingBottom: 14 }}>
          {!!event.message && <T>{event.message}</T>}
          {!!event.note && (
            <T size={13} color="muted">
              {`${t("For staff only")}: ${event.note}`}
            </T>
          )}
        </View>
      )}
    </Card>
  );
};
