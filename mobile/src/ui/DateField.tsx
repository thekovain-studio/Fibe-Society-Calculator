import { useState } from "react";
import { Modal, View } from "react-native";
import { longDate, monthYear, t } from "../i18n";
import { monthIndex } from "../loanEngine";
import { today } from "../loanForm";
import { Button, Card, FieldLabel, fieldStyle, Help, Press, Round, Touch } from "./controls";
import { Icon } from "./Icon";
import { MonthGrid } from "./MonthGrid";
import { T } from "./Text";
import { useColors } from "./theme";

/** A month at a time. Picking a day closes it. */
const CalendarSheet = ({
  label,
  value,
  onChange,
  onClose,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onClose: () => void;
}) => {
  const c = useColors();
  const [month, setMonth] = useState(monthIndex(value));
  const year = Math.floor(month / 12);
  const pick = (date: string) => {
    onChange(date);
    onClose();
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 16 }}>
        <Touch
          aria-label={t("Close")}
          onPress={onClose}
          style={{ position: "absolute", inset: 0, backgroundColor: "rgba(0, 0, 0, 0.35)" }}
        />
        <Card style={{ width: "100%", maxWidth: 340, gap: 10, boxShadow: c.liftHigh }}>
          <View
            role="heading"
            aria-label={label}
            style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
          >
            <Round icon="back" label={t("Previous month")} onPress={() => setMonth(month - 1)} />
            <T size={17} weight={600}>
              {monthYear(month)}
            </T>
            <Round icon="next" label={t("Next month")} onPress={() => setMonth(month + 1)} />
          </View>
          <MonthGrid month={month} chosen={value} onPick={pick} />
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Round icon="back" label={t("Previous year")} onPress={() => setMonth(month - 12)} />
            <T size={15} weight={600}>
              {year}
            </T>
            <Round icon="next" label={t("Next year")} onPress={() => setMonth(month + 12)} />
          </View>
          <View style={{ flexDirection: "row" }}>
            <Button label={t("Today")} onPress={() => pick(today())} />
          </View>
        </Card>
      </View>
    </Modal>
  );
};

export const DateField = ({
  label,
  help,
  value,
  onChange,
}: {
  label: string;
  help?: string;
  value: string;
  onChange: (value: string) => void;
}) => {
  const c = useColors();
  const [open, setOpen] = useState(false);
  return (
    <View style={fieldStyle(true)}>
      <FieldLabel>{label}</FieldLabel>
      <Press
        aria-label={`${label}, ${longDate(value)}`}
        onPress={() => setOpen(true)}
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          minHeight: 44,
          paddingHorizontal: 12,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: c.faint,
          backgroundColor: c.raised,
        }}
      >
        <T size={16} weight={600}>
          {longDate(value)}
        </T>
        <Icon name="months" />
      </Press>
      <Help>{help}</Help>
      {open && <CalendarSheet label={label} value={value} onChange={onChange} onClose={() => setOpen(false)} />}
    </View>
  );
};
