import { t } from "../i18n";
import type { Screen } from "../LoanApp";
import { mayOpen } from "../server/session";
import type { ServerState } from "../server/useServer";
import { Section } from "../ui/controls";
import { T } from "../ui/Text";
import { Way } from "../ui/Way";

/** Everything that has no place of its own in the bar below. */
export const MoreScreen = ({ server, go }: { server: ServerState; go: (screen: Screen) => void }) => {
  const may = (feature: Parameters<typeof mayOpen>[1]) => mayOpen(server.session, feature);
  return (
    <>
      <Section title={t("The society")}>
        <Way icon="bell" title="Notices and alerts" about="What the office should know today" onPress={() => go("notices")} />
        <Way icon="months" title="Society calendar" about="Holidays, meetings and other events" onPress={() => go("calendar")} />
        {may("figures") && <Way icon="charts" title="Society figures" about="Cash, recovery, applications and deposits" onPress={() => go("figures")} />}
        {may("retiring") && <Way icon="clock" title="Retiring members" about="Who retires soon, with their RD and loans" onPress={() => go("retiring")} />}
        {may("insurance") && <Way icon="shield" title="Group insurance this year" about="The premium and each member's share" onPress={() => go("cover")} />}
        <Way icon="percent" title="Society rates" about="The rates every calculator uses" onPress={() => go("rates")} />
      </Section>
      <Section title={t("One member")}>
        {may("eligibility") && <Way icon="check" title="Can this member borrow?" about="Loan limit, RD and shares, by the society's rules" onPress={() => go("canBorrow")} />}
        {may("saakh") && <Way icon="gauge" title="Member's Saakh score" about="How well a member has repaid and saved" onPress={() => go("score")} />}
        {may("ledger") && <Way icon="statement" title="Member statement" about="Every entry in a member's accounts" onPress={() => go("ledger")} />}
      </Section>
      <Section title={t("You and the app")}>
        <Way icon="person" title="My profile" about="Your details and what you can open" onPress={() => go("profile")} />
        <Way icon="saved" title="Saved loans" about="The loans kept on this phone" onPress={() => go("saved")} />
        <Way icon="report" title="Report a problem" about="Tell the developers, and follow the answer" onPress={() => go("report")} />
        <Way icon="server" title="Society server" about="The server, this phone and the app lock" onPress={() => go("server")} />
        <Way icon="settings" title="Settings" about="Look, language, PIN and the tour" onPress={() => go("settings")} />
      </Section>
      {!server.signedIn && (
        <T size={12} color="muted" center>
          {t("The society and member pages need a sign-in on the office Wi-Fi")}
        </T>
      )}
    </>
  );
};
