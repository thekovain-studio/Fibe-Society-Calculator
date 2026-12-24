import { View } from "react-native";
import { t } from "../i18n";
import type { Loan } from "../useLoan";
import { Button, Card, Problems } from "./controls";
import { T } from "./Text";

/** Stands where the closing amount would be until the figures can be trusted. */
export const NotReady = ({ loan, onEdit }: { loan: Loan; onEdit: () => void }) => {
  const { missing, problems, blank } = loan;
  const wrong = problems.length > 0;
  return (
    <>
      <Problems items={problems.map((x) => t(x))} />
      <Card style={{ alignItems: "center", gap: 4, paddingVertical: 24 }}>
        <T size={18} weight={600} center role="heading">
          {t(wrong ? "Correct the loan first" : blank ? "No loan entered yet" : "Almost there")}
        </T>
        <T color="muted" center>
          {t(
            wrong
              ? "The closing amount appears once the figures fit together"
              : "To see the closing amount, enter:"
          )}
        </T>
        {!wrong &&
          missing.map((item) => (
            <T key={item} weight={600} center>
              {t(item)}
            </T>
          ))}
      </Card>
      <View style={{ flexDirection: "row" }}>
        <Button kind="main" label={t(wrong ? "Correct the loan" : "Enter the loan")} onPress={onEdit} />
      </View>
    </>
  );
};
