import { View } from "react-native";
import { t } from "../i18n";
import type { Actions, Screen } from "../LoanApp";
import { today } from "../loanForm";
import type { Feature } from "../server/desk";
import { readToday } from "../server/desk";
import { mayOpen } from "../server/session";
import { usePage } from "../server/usePage";
import type { ServerState } from "../server/useServer";
import { Card, Press, Problems, Section, TextButton } from "../ui/controls";
import { Icon, type IconName } from "../ui/Icon";
import { Money, T } from "../ui/Text";
import { Spot } from "../ui/Tour";
import { useColors } from "../ui/theme";
import { Way } from "../ui/Way";
import type { Loan } from "../useLoan";
import { SavedRow } from "./SavedScreen";

interface Shortcut {
  icon: IconName;
  label: string;
  to: Screen;
  needs?: Feature;
}
/** What staff open most, one touch away. The rest is under More. */
const AT_THE_DESK: Shortcut[] = [
  { icon: "loan", label: "Loan closure", to: "closure" },
  { icon: "check", label: "Loan eligibility", to: "canBorrow", needs: "eligibility" },
  { icon: "gauge", label: "Saakh score", to: "score", needs: "saakh" },
  { icon: "statement", label: "Member statement", to: "ledger", needs: "ledger" },
  { icon: "months", label: "Calendar", to: "calendar" },
  { icon: "clock", label: "Retiring soon", to: "retiring", needs: "retiring" },
  { icon: "shield", label: "Group insurance", to: "cover", needs: "insurance" },
  { icon: "charts", label: "Figures", to: "figures", needs: "figures" },
];
/** The same places without a sign-in: everything here works anywhere. */
const ANYWHERE: Shortcut[] = [
  { icon: "loan", label: "Loan closure", to: "closure" },
  { icon: "coins", label: "Loan EMI", to: "emi" },
  { icon: "clock", label: "Late penalty", to: "penalty" },
  { icon: "check", label: "Loan eligibility", to: "eligibility" },
  { icon: "wallet", label: "RD interest", to: "rd" },
  { icon: "percent", label: "Share dividend", to: "dividend" },
  { icon: "shield", label: "Group insurance", to: "insurance" },
  { icon: "gauge", label: "Saakh score", to: "saakh" },
];

/** The desk: find a member, open what is needed, and see what today brings. */
export const HomeScreen = ({ loan, actions, server }: { loan: Loan; actions: Actions; server: ServerState }) => {
  const { signedIn } = server;
  const shortcuts = signedIn ? AT_THE_DESK.filter((x) => !x.needs || mayOpen(server.session, x.needs)) : ANYWHERE;
  return (
    <>
      <Problems items={!signedIn && server.problem ? [t(server.problem)] : []} />
      <Spot id="server">
        {signedIn ? (
          <Way icon="search" title="Find a member" about="Loans, RD, shares, score and statement" onPress={() => actions.go("member")} />
        ) : (
          <Way icon="server" title="Society server" about="Sign in on the office Wi-Fi to see members and the society" onPress={() => actions.go("server")} />
        )}
      </Spot>
      <Spot id="desk">
        <Card style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 14, paddingHorizontal: 6 }}>
          {shortcuts.map((x) => (
            <Tile key={x.to} {...x} onPress={() => actions.go(x.to)} />
          ))}
        </Card>
      </Spot>
      {signedIn && <Today server={server} go={actions.go} />}
      {!loan.untouched && (
        <Section title={t("The loan you have open")}>
          <Press aria-label={t("Open the loan closure")} onPress={() => actions.go("closure")}>
            <Card style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <T weight={600}>{[loan.form.memberName, loan.form.loanNo].filter(Boolean).join(", ") || t("Loan without a name")}</T>
                <T size={12} color="muted">
                  {t(loan.ready ? "Amount to close" : loan.problems.length ? "Correct the loan" : "Not ready yet")}
                </T>
              </View>
              {loan.ready && <Money value={loan.calc.finalClosureAmount} size={17} weight={600} />}
              <Icon name="next" />
            </Card>
          </Press>
        </Section>
      )}
      {loan.saved.length > 0 && (
        <Section
          title={t("Saved loans")}
          action={<TextButton label={t("See all {n}", { n: loan.saved.length })} onPress={() => actions.go("saved")} />}
        >
          <Card style={{ padding: 4 }}>
            {loan.saved.slice(0, 3).map((x) => (
              <SavedRow key={x.id} saved={x} onOpen={() => actions.open(x)} />
            ))}
          </Card>
        </Section>
      )}
    </>
  );
};

const Tile = ({ icon, label, onPress }: Shortcut & { onPress: () => void }) => {
  const c = useColors();
  return (
    <Press aria-label={t(label)} onPress={onPress} style={{ width: "25%", alignItems: "center", gap: 6, paddingHorizontal: 2 }}>
      <View style={{ width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: c.raised, boxShadow: c.lift }}>
        <Icon name={icon} />
      </View>
      <T size={12} weight={500} center numberOfLines={2} maxFontSizeMultiplier={1.3}>
        {t(label)}
      </T>
    </Press>
  );
};

/** Only appears when there is something to say. */
const Today = ({ server, go }: { server: ServerState; go: (screen: Screen) => void }) => {
  const now = today();
  const { data } = usePage(server, `today-${now}-${server.server?.base}`, (signal) => readToday(now, signal));
  if (!data || !(data.events.length || data.notices.length || data.alerts)) return null;
  return (
    <Section title={t("Today")}>
      {data.events.map((x) => (
        <Item key={`e${x.id}`} icon="months" title={x.title} onPress={() => go("calendar")} />
      ))}
      {data.notices.slice(0, 2).map((x) => (
        <Item key={`n${x.id}`} icon="bell" title={x.title} onPress={() => go("notices")} />
      ))}
      {data.alerts > 0 && <Item icon="alert" title={t("Alerts that need attention: {n}", { n: data.alerts })} onPress={() => go("notices")} />}
    </Section>
  );
};
const Item = ({ icon, title, onPress }: { icon: IconName; title: string; onPress: () => void }) => (
  <Press aria-label={title} onPress={onPress}>
    <Card style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 }}>
      <Icon name={icon} />
      <T weight={600} style={{ flex: 1 }} numberOfLines={2}>
        {title}
      </T>
      <Icon name="next" />
    </Card>
  </Press>
);
