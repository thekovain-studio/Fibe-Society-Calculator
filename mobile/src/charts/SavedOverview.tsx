import { useMemo } from "react";
import { View } from "react-native";
import { overview } from "../explain";
import { t } from "../i18n";
import { money } from "../loanEngine";
import { nameOf, type SavedLoan } from "../loanForm";
import { Card, Section } from "../ui/controls";
import { useColors } from "../ui/theme";
import { Figure, PART_COLOR, PART_LABEL, Readout } from "./parts";
import { TickBars } from "./TickBars";
import { useScrub } from "./useScrub";

/** All saved loans together: what closing them takes, and which are the largest. */
export const SavedOverview = ({ saved }: { saved: SavedLoan[] }) => {
  const c = useColors();
  const { total, parts, loans } = useMemo(() => overview(saved), [saved]);
  const scrub = useScrub(Math.max(1, loans.length), 0);
  const chosen = loans[scrub.at];
  if (loans.length < 2 || !chosen) return null;
  const name = nameOf(chosen.form);

  return (
    <Section title={t("All saved loans")} note={t("Each on its own closing date")}>
      <Card style={{ gap: 20 }}>
        <View>
          <Readout title={t("To close {n} loans", { n: loans.length })}>
            <Figure label={t("Total")} value={total} />
            {parts.map((x) => (
              <Figure key={x.part} label={t(PART_LABEL[x.part])} value={x.value} color={PART_COLOR[x.part]} />
            ))}
          </Readout>
          <View aria-hidden style={{ flexDirection: "row", gap: 2, height: 12 }}>
            {parts.map((x) => (
              <View
                key={x.part}
                style={{ flex: x.value / total, minWidth: 3, borderRadius: 4, backgroundColor: c[PART_COLOR[x.part]] }}
              />
            ))}
          </View>
        </View>
        <View>
          <Readout title={t("{place} of {n}, largest first", { place: scrub.at + 1, n: loans.length })}>
            <Figure label={name} value={chosen.amount} />
          </Readout>
          <TickBars
            scrub={scrub}
            height={90}
            label={t("Saved loans, largest first")}
            valueText={`${name}, ${money(chosen.amount)}`}
            bars={loans.map((x, i) => ({
              height: x.amount / Math.max(1, loans[0].amount),
              color: i === scrub.at ? "ink" : "faint",
            }))}
            ends={[t("Largest"), t("Smallest")]}
          />
        </View>
      </Card>
    </Section>
  );
};
