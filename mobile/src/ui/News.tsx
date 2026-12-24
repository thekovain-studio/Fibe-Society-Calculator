import { useEffect, type RefObject } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { longDate, t } from "../i18n";
import { RELEASES, rememberNews, type Release } from "../news";
import { Button, Card, Section } from "./controls";
import { T } from "./Text";
import { useColors } from "./theme";

const PARTS = [
  ["added", "New"],
  ["better", "Better"],
  ["fixed", "Fixed"],
  ["same", "Not changed"],
] as const;

const Notes = ({ release }: { release: Release }) => {
  const c = useColors();
  return PARTS.map(([part, title]) =>
    release[part]?.length ? (
      <View key={part} style={{ gap: 6 }}>
        <T size={13} weight={600}>
          {t(title)}
        </T>
        {release[part].map((text) => (
          <View key={text} style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ width: 5, height: 5, borderRadius: 3, marginTop: 8, backgroundColor: c.faint }} />
            <T style={{ flex: 1 }}>{t(text)}</T>
          </View>
        ))}
      </View>
    ) : null
  );
};

/** Every version and what it changed. */
export const NewsScreen = () => (
  <View>
    {RELEASES.map((release) => (
      <Section key={release.version} title={t("Version {n}", { n: release.version })} note={longDate(release.date)}>
        <Card style={{ gap: 16 }}>
          <Notes release={release} />
        </Card>
      </Section>
    ))}
  </View>
);

/** Shown once after an update, over the first screen. */
export const NewsSheet = ({
  releases,
  close,
  onEnd,
}: {
  releases: Release[];
  /** Filled while this is open, so that the phone's back button can close it. */
  close: RefObject<(() => void) | null>;
  onEnd: () => void;
}) => {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const end = () => {
    rememberNews();
    onEnd();
  };
  useEffect(() => {
    close.current = end;
    return () => {
      close.current = null;
    };
  });
  return (
    <View
      testID="news"
      aria-modal
      onStartShouldSetResponder={() => true}
      style={{
        position: "absolute",
        inset: 0,
        justifyContent: "flex-end",
        paddingTop: insets.top + 24,
        paddingHorizontal: 16,
        paddingBottom: insets.bottom + 12,
        backgroundColor: "rgba(0, 0, 0, 0.5)",
      }}
    >
      <View style={{ flexShrink: 1, gap: 16, padding: 20, borderRadius: 24, backgroundColor: c.card }}>
        <View style={{ gap: 2 }}>
          <T size={20} weight={600} role="heading">
            {t("What's new")}
          </T>
          <T size={13} color="muted">
            {t("The app was updated to version {n}", { n: releases[0].version })}
          </T>
        </View>
        <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ gap: 16 }} showsVerticalScrollIndicator={false}>
          {releases.map((release) => (
            <View key={release.version} style={{ gap: 16 }}>
              {releases.length > 1 && <T weight={600}>{t("Version {n}", { n: release.version })}</T>}
              <Notes release={release} />
            </View>
          ))}
        </ScrollView>
        <View style={{ flexDirection: "row" }}>
          <Button kind="main" label={t("Continue")} onPress={end} />
        </View>
      </View>
    </View>
  );
};
