import { View } from "react-native";
import { t } from "../i18n";
import { Card, Press } from "./controls";
import { Icon, type IconName } from "./Icon";
import { T } from "./Text";

/** A row that opens another screen. */
export const Way = ({ icon, title, about, onPress }: { icon: IconName; title: string; about: string; onPress: () => void }) => (
  <Press aria-label={t(title)} onPress={onPress}>
    <Card style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 }}>
      <Icon name={icon} />
      <View style={{ flex: 1 }}>
        <T weight={600}>{t(title)}</T>
        <T size={12} color="muted">
          {t(about)}
        </T>
      </View>
      <Icon name="next" />
    </Card>
  </Press>
);
