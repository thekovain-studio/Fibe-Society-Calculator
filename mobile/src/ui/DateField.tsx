import { useState } from "react";
import { Modal, Pressable, View } from "react-native";
import { longDate, monthYear, t, weekdays } from "../i18n";
import { monthIndex, monthKeyFromIndex } from "../loanEngine";
import { today } from "../loanForm";
import { Button, Card, FieldLabel, fieldStyle, Help, Press, Round } from "./controls";
import { Icon } from "./Icon";
import { T } from "./Text";
import { useColors } from "./theme";

const chunk = <V,>(list: V[], size: number): V[][] =>
  list.length ? [list.slice(0, size), ...chunk(list.slice(size), size)] : [];

/** A month at a time. Picking a day closes it. */
const CalendarSheet = ({
  value,
  onChange,
  onClose,
}: {
  value: string;
  onChange: (value: string) => void;
  onClose: () => void;
}) => {
  const c = useColors();
  const [month, setMonth] = useState(monthIndex(value));
  const year = Math.floor(month / 12);
  const days = new Date(year, (month % 12) + 1, 0).getDate();
  // Weeks start on Monday.
  const blanks = (new Date(year, month % 12, 1).getDay() + 6) % 7;
  const cells = Array.from({ length: 42 }, (_, i) => i - blanks + 1);
  const pick = (date: string) => {
    onChange(date);
    onClose();
  };

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 16 }}>
        <Pressable
          aria-label={t("Close")}
          onPress={onClose}
          style={{ position: "absolute", inset: 0, backgroundColor: "rgba(0, 0, 0, 0.35)" }}
        />
        <Card style={{ width: "100%", maxWidth: 340, gap: 10, boxShadow: c.liftHigh }}>
          <View
            role="heading"
            aria-label={t("Choose the closing date")}
            style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}
          >
            <Round icon="back" label={t("Previous month")} onPress={() => setMonth(month - 1)} />
            <T size={17} weight={600}>
              {monthYear(month)}
            </T>
            <Round icon="next" label={t("Next month")} onPress={() => setMonth(month + 1)} />
          </View>
          <View>
            <View style={{ flexDirection: "row" }} aria-hidden>
              {weekdays().map((day) => (
                <T key={day} size={12} color="muted" center style={{ flex: 1 }}>
                  {day}
                </T>
              ))}
            </View>
            {chunk(cells, 7)
              .filter((week) => week.some((d) => d >= 1 && d <= days))
              .map((week) => (
                <View key={week[0]} style={{ flexDirection: "row" }}>
                  {week.map((d) => {
                    if (d < 1 || d > days) return <View key={d} style={{ flex: 1 }} />;
                    const date = `${monthKeyFromIndex(month)}-${String(d).padStart(2, "0")}`;
                    const chosen = date === value;
                    return (
                      <Pressable
                        key={d}
                        role="button"
                        aria-label={longDate(date)}
                        aria-selected={chosen}
                        onPress={() => pick(date)}
                        style={{ flex: 1, height: 42, alignItems: "center", justifyContent: "center" }}
                      >
                        <View
                          style={{
                            width: 36,
                            height: 36,
                            borderRadius: 18,
                            alignItems: "center",
                            justifyContent: "center",
                            backgroundColor: chosen ? c.strong : undefined,
                          }}
                        >
                          <T weight={500} color={chosen ? "onStrong" : date === today() ? "redText" : "ink"}>
                            {d}
                          </T>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
          </View>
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
      {open && <CalendarSheet value={value} onChange={onChange} onClose={() => setOpen(false)} />}
    </View>
  );
};
