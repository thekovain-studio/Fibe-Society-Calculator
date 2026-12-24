import { View } from "react-native";
import { t } from "../i18n";
import type { ServerState } from "../server/useServer";
import { Button, Card, Problems } from "./controls";
import { T } from "./Text";

/** For screens that need the society's server. */
export const SignInFirst = ({ server, text, onSignIn }: { server: ServerState; text: string; onSignIn: () => void }) => (
  <>
    <Problems items={server.problem ? [t(server.problem)] : []} />
    <Card style={{ gap: 12, paddingVertical: 20 }}>
      <T center color="muted">
        {t(text)}
      </T>
      <View style={{ flexDirection: "row" }}>
        <Button kind="main" icon="server" label={t("Sign in")} onPress={onSignIn} />
      </View>
    </Card>
  </>
);
