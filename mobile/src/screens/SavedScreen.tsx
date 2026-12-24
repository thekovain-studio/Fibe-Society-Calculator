import { useMemo, useState } from "react";
import { View } from "react-native";
import { SavedOverview } from "../charts/SavedOverview";
import { evaluate } from "../closing";
import { longDate, t } from "../i18n";
import type { Actions } from "../LoanApp";
import { freshen, nameOf, type SavedLoan } from "../loanForm";
import { Button, Card, Press, SearchField, Section, Touch } from "../ui/controls";
import { Icon } from "../ui/Icon";
import { Money, T } from "../ui/Text";
import { Spot } from "../ui/Tour";
import { useColors } from "../ui/theme";
import type { Loan } from "../useLoan";

export const SavedRow = ({
  saved,
  onOpen,
  onRemove,
}: {
  saved: SavedLoan;
  onOpen: () => void;
  onRemove?: () => void;
}) => {
  const c = useColors();
  const form = useMemo(() => freshen(saved.form, saved.savedOn), [saved]);
  const result = useMemo(() => evaluate(form), [form]);
  const name = nameOf(form);
  const details = [form.loanNo !== name && form.loanNo, longDate(form.asOfDate)].filter(Boolean).join(", ");
  return (
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      <Touch
        role="button"
        testID="saved-row"
        onPress={onOpen}
        style={({ pressed }) => ({
          flex: 1,
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          minHeight: 52,
          paddingVertical: 6,
          paddingHorizontal: 12,
          borderRadius: 16,
          backgroundColor: pressed ? c.well : undefined,
        })}
      >
        <View style={{ flex: 1 }}>
          <T testID="saved-name">{name}</T>
          <T size={12} color="muted">
            {details}
          </T>
        </View>
        {result.ready ? (
          <Money value={result.calc.finalClosureAmount} weight={600} />
        ) : (
          <T color="muted">{t("Not ready yet")}</T>
        )}
      </Touch>
      {onRemove && (
        <Press
          aria-label={t("Delete {name}", { name })}
          onPress={onRemove}
          style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
        >
          <Icon name="trash" color={c.muted} />
        </Press>
      )}
    </View>
  );
};

export const SavedScreen = ({ loan, actions }: { loan: Loan; actions: Actions }) => {
  const [search, setSearch] = useState("");
  const wanted = search.trim().toLowerCase();
  const shown = loan.saved.filter(({ form }) =>
    [form.memberName, form.memberNo, form.loanNo].some((x) => x.toLowerCase().includes(wanted))
  );

  return (
    <Spot id="saved" style={{ gap: 12 }}>
      {loan.saved.length > 0 && (
        <SearchField
          label={t("Search saved loans")}
          placeholder={t("Name, member or loan number")}
          value={search}
          onChange={setSearch}
        />
      )}
      {!wanted && <SavedOverview saved={loan.saved} />}
      {shown.length > 0 ? (
        <Card style={{ padding: 4 }}>
          {shown.map((x) => (
            <SavedRow key={x.id} saved={x} onOpen={() => actions.open(x)} onRemove={() => actions.remove(x)} />
          ))}
        </Card>
      ) : (
        <Card style={{ alignItems: "center", gap: 4, paddingVertical: 24 }}>
          <T size={18} weight={600} center role="heading">
            {t(loan.saved.length ? "No loan found" : "No saved loans yet")}
          </T>
          <T color="muted" center>
            {t(loan.saved.length ? "Try a different name or number" : "Save a loan to find it here later")}
          </T>
        </Card>
      )}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {!loan.untouched && !loan.inList && (
          <Button kind="main" label={t(loan.fromList ? "Update this loan" : "Save this loan")} onPress={actions.save} />
        )}
        <Button
          icon="plus"
          label={t("New loan")}
          onPress={() => {
            actions.startNew();
            actions.go("loan");
          }}
        />
      </View>
      <T size={12} color="muted" center>
        {t("Saved only on this phone")}
      </T>
      <Section title={t("Backup")} note={t("A file with every saved loan, in case the phone is lost or changed")}>
        <Card style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {loan.saved.length > 0 && <Button icon="share" label={t("Make a backup")} onPress={actions.backup} />}
            <Button icon="open" label={t("Restore")} onPress={actions.restore} />
          </View>
          <T size={12} color="muted">
            {t("Anyone with the file can read the loans in it, so keep it somewhere safe")}
          </T>
        </Card>
      </Section>
    </Spot>
  );
};
