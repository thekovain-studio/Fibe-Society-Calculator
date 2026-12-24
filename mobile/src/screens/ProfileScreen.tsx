import { View } from "react-native";
import { longDate, t } from "../i18n";
import type { Screen } from "../LoanApp";
import { asLocalDate } from "../loanForm";
import { phoneName } from "../server/net";
import { FEATURES, type Feature } from "../server/desk";
import { mayOpen, passwordDue } from "../server/session";
import type { ServerState } from "../server/useServer";
import { Card, Line, Section } from "../ui/controls";
import { Initials } from "../ui/Initials";
import { SignInFirst } from "../ui/SignInFirst";
import { T } from "../ui/Text";
import { useColors } from "../ui/theme";
import { Icon } from "../ui/Icon";
import { Way } from "../ui/Way";

const FEATURE_NAMES: Record<Feature, string> = {
  eligibility: "Loan eligibility",
  saakh: "Saakh score",
  ledger: "Member statement",
  retiring: "Retiring members",
  insurance: "Group insurance",
  figures: "Society figures",
};

/** The main system's roles. One the society made itself is shown as it is. */
const ROLES: Record<string, string> = {
  system: "Administrator",
  administrator: "Administrator",
  admin: "Administrator",
  manager: "Manager",
  branch_manager: "Branch manager",
  officer: "Officer",
  passing_officer: "Passing officer",
  loan_officer: "Loan officer",
  clerk: "Clerk",
  auditor: "Auditor",
  cashier: "Cashier",
  accountant: "Accountant",
  data_operator: "Data operator",
  user: "Staff",
  staff: "Staff",
};
export const roleName = (role = "") => {
  const known = ROLES[role.toLowerCase()];
  return known ? t(known) : role;
};

/** Who is signed in, and what they can open. */
export const ProfileScreen = ({ server, go }: { server: ServerState; go: (screen: Screen) => void }) => {
  if (!server.signedIn) return <SignInFirst server={server} text="Sign in to the society's server to see your profile" onSignIn={() => go("server")} />;
  const me = server.session!;
  const phone = phoneName();
  const day = (d: Date) => longDate(asLocalDate(d));
  return (
    <>
      <Card style={{ alignItems: "center", gap: 2, paddingVertical: 20 }}>
        <Initials name={me.name} size={72} />
        <T testID="me" size={20} weight={600} center style={{ marginTop: 8 }}>
          {me.name}
        </T>
        <T color="muted" center>
          {[roleName(me.role), server.server!.name].filter(Boolean).join(" · ")}
        </T>
      </Card>
      <Card style={{ paddingVertical: 8 }}>
        <Line label={t("User ID")} value={me.username} />
        {!!me.email && <Line label={t("E-mail")} value={me.email} />}
        <Line label={t("Signed in since")} value={day(new Date(me.signedInAt))} />
        <Line label={t("Password asked again by")} value={day(passwordDue(me))} />
        {!!phone && <Line label={t("This phone")} value={phone} />}
      </Card>
      <Section title={t("What you can open")} note={t("As your user rights on the desktop allow")}>
        <Card style={{ paddingVertical: 8 }}>
          {["Member search and loans", "Society calendar", "Notices and alerts"].map((x) => (
            <Allowed key={x} name={x} yes />
          ))}
          {FEATURES.map((x) => (
            <Allowed key={x} name={FEATURE_NAMES[x]} yes={mayOpen(me, x)} />
          ))}
        </Card>
      </Section>
      <Section title={t("Help")}>
        <Way icon="report" title="Report a problem" about="Tell the developers, and follow the answer" onPress={() => go("report")} />
        <Way icon="server" title="Connection and sign-out" about="The server, this phone and the app lock" onPress={() => go("server")} />
      </Section>
      <T size={12} color="muted" center>
        {t("Your name and role are changed on the desktop")}
      </T>
    </>
  );
};

const Allowed = ({ name, yes }: { name: string; yes: boolean }) => {
  const c = useColors();
  return (
    <Line
      label={t(name)}
      value={
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <T size={13} color={yes ? "ink" : "muted"}>
            {t(yes ? "Yes" : "No")}
          </T>
          <Icon name={yes ? "check" : "lock"} size={16} color={yes ? c.ink : c.muted} />
        </View>
      }
    />
  );
};
