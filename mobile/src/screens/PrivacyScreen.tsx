import { View } from "react-native";
import { APP_NAME, CONTACT_EMAIL, PUBLISHER } from "../about";
import { getLang } from "../i18n";
import { privacyPolicy } from "../policy";
import { Card, Section } from "../ui/controls";
import { T } from "../ui/Text";

export const PrivacyScreen = () => {
  const policy = privacyPolicy(getLang(), { app: APP_NAME, publisher: PUBLISHER, email: CONTACT_EMAIL });
  return (
    <View>
      <T size={13} color="muted" style={{ paddingHorizontal: 4 }}>
        {policy.updated}
      </T>
      {policy.sections.map((section) => (
        <Section key={section.title} title={section.title}>
          <Card style={{ gap: 8 }}>
            {section.body.map((text) => (
              <T key={text}>{text}</T>
            ))}
          </Card>
        </Section>
      ))}
    </View>
  );
};
