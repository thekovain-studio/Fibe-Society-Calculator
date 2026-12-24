import { View } from "react-native";
import { t } from "../i18n";
import type { MemberName } from "../server/data";
import type { ServerState } from "../server/useServer";
import { Card, Problems, SearchField, TextButton } from "./controls";
import { FoundNames, Retry, useFinder, Waiting } from "./MemberFinder";
import { Initials } from "./Initials";
import { T } from "./Text";

export interface Picked {
  member: MemberName | null;
  pick: (member: MemberName | null) => void;
}

/** The member a screen is about, with a way to another one. */
export const MemberHead = ({ member, note, onOther }: { member: MemberName; note?: string; onOther: () => void }) => (
  <Card style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingRight: 6 }}>
    <Initials name={member.name} />
    <View style={{ flex: 1 }}>
      <T size={17} weight={600} role="heading">
        {member.name}
      </T>
      <T size={13} color="muted">
        {[`${t("Member")} ${member.memberNo}`, note].filter(Boolean).join(" · ")}
      </T>
    </View>
    <TextButton label={t("Another member")} onPress={onOther} />
  </Card>
);

/** Asks which member a screen is about. */
export const MemberPicker = ({ server, onPick }: { server: ServerState; onPick: (member: MemberName) => void }) => {
  const { words, setWords, asked, names, problem, retry } = useFinder(server);
  return (
    <>
      <SearchField label={t("Find a member")} placeholder={t("Name or member number")} value={words} onChange={setWords} />
      <Problems items={problem ? [t(problem)] : []} />
      {!!problem && <Retry onPress={retry} />}
      {!asked ? (
        <Waiting text={t("Type at least 2 letters or numbers")} />
      ) : names?.length ? (
        <FoundNames names={names} onOpen={onPick} />
      ) : (
        !problem && <Waiting text={t(names ? "No member found" : "Searching")} />
      )}
      <T size={12} color="muted" center>
        {t("The society keeps a record of which members you open")}
      </T>
    </>
  );
};
