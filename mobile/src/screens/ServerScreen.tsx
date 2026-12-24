import { useEffect, useState, type ReactNode } from "react";
import { View } from "react-native";
import { canUseFinger, fingerOn } from "../finger";
import { t } from "../i18n";
import type { Screen } from "../LoanApp";
import { hasPin } from "../lock";
import { isPractice } from "../server/link";
import { phoneName } from "../server/net";
import type { ServerState } from "../server/useServer";
import { Button, Card, Fields, Line, Press, Problems, Section, TextButton, TextField } from "../ui/controls";
import { Icon, type IconName } from "../ui/Icon";
import { ChoosePin, FingerSwitch, lockText } from "../ui/Lock";
import { Sonar } from "../ui/Sonar";
import { T } from "../ui/Text";
import { useColors } from "../ui/theme";

/** Everything about the society's server: find it, approve the phone, sign in, lock, and sign out again. */
export const ServerScreen = ({ server, fromServer, go }: { server: ServerState; fromServer: number; go: (screen: Screen) => void }) => {
  // The PIN and the fingerprint live outside of React.
  const [locked, setLocked] = useState(hasPin);
  const [offered, setOffered] = useState(fingerOn);
  const [wasIn] = useState(server.signedIn);

  if (!server.server) return <Find server={server} />;
  const step = !server.phone ? 1 : !server.session ? 2 : !locked || (!wasIn && !offered && canUseFinger()) ? 3 : 4;
  if (step === 4) return <SignedIn server={server} fromServer={fromServer} go={go} />;
  return (
    <>
      <Steps at={step} />
      <Practice base={server.server.base} />
      <Problems items={server.problem ? [t(server.problem)] : []} />
      {step === 1 && <Approve server={server} />}
      {step === 2 && (server.needsCode ? <Code server={server} /> : <SignInForm server={server} />)}
      {step === 3 &&
        (!locked ? (
          <Card style={{ alignItems: "center", gap: 12, paddingVertical: 20 }}>
            <ChoosePin onDone={() => setLocked(true)} />
            <T size={13} color="muted" center>
              {t("Member details can now be opened here, so the app needs a PIN")}
            </T>
          </Card>
        ) : (
          <Card style={{ gap: 16 }}>
            <FingerSwitch />
            <View style={{ flexDirection: "row" }}>
              <Button kind="main" label={t("Done")} onPress={() => setOffered(true)} />
            </View>
          </Card>
        ))}
      {step < 3 && !server.needsCode && (
        <View style={{ alignItems: "center" }}>
          <TextButton label={t("Use another server")} onPress={server.remove} />
        </View>
      )}
    </>
  );
};

const STEPS: Array<{ label: string; icon: IconName }> = [
  { label: "Server", icon: "server" },
  { label: "Phone", icon: "phone" },
  { label: "Sign in", icon: "lock" },
  { label: "App lock", icon: "finger" },
];

/** Where the person is on the way in. */
const Steps = ({ at }: { at: number }) => {
  const c = useColors();
  return (
    <View
      accessible
      aria-label={t("Step {n} of {total}: {name}", { n: at + 1, total: STEPS.length, name: t(STEPS[at].label) })}
      style={{ flexDirection: "row", paddingVertical: 4 }}
    >
      {STEPS.map((x, i) => (
        <View key={x.label} style={{ flex: 1, alignItems: "center", gap: 4 }}>
          {i > 0 && (
            <View style={{ position: "absolute", top: 19, left: "-50%", right: "50%", marginHorizontal: 20, height: 2, backgroundColor: i <= at ? c.ink : c.tick }} />
          )}
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 20,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: i <= at ? c.strong : c.raised,
              boxShadow: c.lift,
            }}
          >
            <Icon name={i < at ? "check" : x.icon} color={i <= at ? c.onStrong : c.muted} />
          </View>
          <T size={12} weight={i === at ? 600 : 400} color={i === at ? "ink" : "muted"} center>
            {t(x.label)}
          </T>
        </View>
      ))}
    </View>
  );
};

const Practice = ({ base }: { base: string }) =>
  isPractice(base) ? <Problems items={[t("Practice server with made-up members. The connection is not protected")]} /> : null;

const Heading = ({ title, note }: { title: string; note?: ReactNode }) => (
  <View style={{ gap: 4 }}>
    <T size={18} weight={600} center role="heading">
      {title}
    </T>
    {note && (
      <T color="muted" center>
        {note}
      </T>
    )}
  </View>
);

const Find = ({ server }: { server: ServerState }) => {
  const { looking, find, stopFinding } = server;
  const [address, setAddress] = useState("");
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    find();
    return stopFinding;
    // Once, when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const found = looking.state === "found" ? looking.server : null;
  const searching = looking.state === "searching";
  return (
    <>
      <Card style={{ alignItems: "center", gap: 16, paddingVertical: 24 }}>
        <Sonar searching={searching} progress={server.progress} found={!!found} />
        <View aria-live="polite">
          {searching && <Heading title={t("Searching for the server")} note={t("Asking every address on the office Wi-Fi")} />}
          {looking.state === "idle" && <Heading title={t("Search stopped")} />}
          {looking.state === "noWifi" && (
            <Heading title={t("Not on Wi-Fi")} note={t("Connect this phone to the office Wi-Fi, then search again")} />
          )}
          {looking.state === "none" && (
            <Heading
              title={t("No server found")}
              note={t("Check that this is the office Wi-Fi, and that staff phones are allowed on the server PC")}
            />
          )}
          {looking.state === "many" && (
            <Heading
              title={t("More than one server found")}
              note={t("There must be only one, so the app connected to none. Ask an administrator to switch off the other one")}
            />
          )}
          {found && <Heading title={found.name} note={t("Server found")} />}
        </View>
      </Card>

      {found && (
        <Card style={{ paddingVertical: 8 }}>
          <Check ok label={t("On the office network")} note={found.base.replace(/^\w+:\/\//, "")} />
          <Check
            ok={!isPractice(found.base)}
            label={t(isPractice(found.base) ? "Practice server, not protected" : "Genuine server")}
            note={t(isPractice(found.base) ? "Only for trying out the app" : "It has a certificate from Kova")}
          />
          <Check
            ok={!found.tooOld}
            label={t(found.tooOld ? "This app is too old for the server. Update the app first" : "Works with this version of the app")}
          />
        </Card>
      )}
      <Problems items={server.problem ? [t(server.problem)] : []} />

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {searching ? (
          <Button label={t("Stop")} onPress={stopFinding} />
        ) : (
          <>
            {found && !found.tooOld && <Button kind="main" label={t("Connect")} onPress={server.connect} />}
            <Button kind={found ? "plain" : "main"} icon="renew" label={t("Search again")} onPress={find} />
          </>
        )}
      </View>
      {!searching &&
        !found &&
        (typing ? (
          <Section title={t("Server address")} note={t("The administrator can see it on the desktop")}>
            <Fields>
              <TextField
                wide
                label={t("Address")}
                placeholder="192.168.1.10"
                inputMode="decimal"
                autoCapitalize="none"
                maxLength={15}
                value={address}
                onChange={(x) => setAddress(x.replace(/,/g, "."))}
                onSubmitEditing={() => server.findAt(address)}
              />
              <Button label={t("Try this address")} onPress={() => server.findAt(address)} />
            </Fields>
          </Section>
        ) : (
          <View style={{ alignItems: "center" }}>
            <TextButton label={t("Type the address instead")} onPress={() => setTyping(true)} />
          </View>
        ))}
      <T size={12} color="muted" center>
        {t("You can use every calculator without this")}
      </T>
    </>
  );
};

const Check = ({ ok, label, note }: { ok: boolean; label: string; note?: string }) => {
  const c = useColors();
  return (
    <View style={{ flexDirection: "row", gap: 12, paddingVertical: 6 }}>
      <Icon name={ok ? "check" : "alert"} color={ok ? c.ink : c.red} />
      <View style={{ flex: 1 }}>
        <T weight={500}>{label}</T>
        {note && (
          <T size={12} color="muted">
            {note}
          </T>
        )}
      </View>
    </View>
  );
};

const Approve = ({ server }: { server: ServerState }) => {
  const [code, setCode] = useState("");
  const [name, setName] = useState(phoneName);
  const send = () => server.approve(code, name);
  const ready = code.replace(/[^a-z0-9]/gi, "").length === 8 && !!name.trim();
  return (
    <Section title={t("Approve this phone")} note={t("Once only. An administrator makes the code on the desktop, in Staff Phones")}>
      <Fields>
        <TextField
          wide
          label={t("One-time code")}
          help={t("8 letters and numbers, valid for 10 minutes")}
          autoCapitalize="characters"
          maxLength={11}
          value={code}
          onChange={(x) => setCode(x.toUpperCase())}
        />
        <TextField wide label={t("Name of this phone")} help={t("So the administrator can recognise it")} value={name} onChange={setName} />
        <Go busy={server.busy} ready={ready} label={t("Approve")} onPress={send} />
      </Fields>
    </Section>
  );
};

const Go = ({ busy, ready, label, onPress }: { busy: boolean; ready: boolean; label: string; onPress: () => void }) => {
  const c = useColors();
  const off = busy || !ready;
  return (
    <Press
      disabled={off}
      onPress={onPress}
      style={{
        width: "100%",
        minHeight: 48,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 24,
        backgroundColor: off ? c.well : c.strong,
      }}
    >
      <T weight={600} color={off ? "muted" : "onStrong"}>
        {busy ? t("One moment") : label}
      </T>
    </Press>
  );
};

const SignInForm = ({ server }: { server: ServerState }) => {
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [shown, setShown] = useState(false);
  const c = useColors();
  const ready = !!user.trim() && password.length >= 6;
  const send = () => {
    if (!ready) return;
    server.signIn(user, password);
    setPassword("");
  };
  return (
    <Section title={server.server!.name} note={t("Use the same user ID and password as on the desktop")}>
      <Fields>
        <TextField wide label={t("User ID")} autoCapitalize="none" maxLength={100} value={user} onChange={setUser} />
        <TextField
          wide
          label={t("Password")}
          help={t("It is not kept on this phone")}
          autoCapitalize="none"
          maxLength={200}
          secureTextEntry={!shown}
          value={password}
          onChange={setPassword}
          onSubmitEditing={send}
          after={
            <Press
              aria-label={t(shown ? "Hide the password" : "Show the password")}
              hitSlop={8}
              onPress={() => setShown(!shown)}
              style={{ width: 32, height: 40, alignItems: "center", justifyContent: "center" }}
            >
              <Icon name="eye" color={shown ? c.ink : c.faint} />
            </Press>
          }
        />
        <Go busy={server.busy} ready={ready} label={t("Sign in")} onPress={send} />
      </Fields>
    </Section>
  );
};

const Code = ({ server }: { server: ServerState }) => {
  const [code, setCode] = useState("");
  const send = () => {
    server.giveCode(code);
    setCode("");
  };
  return (
    <Section title={t("Second step")} note={t("Open your authenticator app and type the code it shows")}>
      <Fields>
        <TextField
          wide
          label={t("Authenticator code")}
          help={t("Or one of your recovery codes")}
          autoCapitalize="none"
          maxLength={40}
          value={code}
          onChange={setCode}
          onSubmitEditing={send}
        />
        <Go busy={server.busy} ready={code.trim().length >= 6} label={t("Continue")} onPress={send} />
      </Fields>
      <View style={{ alignItems: "center" }}>
        <TextButton label={t("Go back")} onPress={server.cancelCode} />
      </View>
    </Section>
  );
};

const SignedIn = ({ server, fromServer, go }: { server: ServerState; fromServer: number; go: (screen: Screen) => void }) => {
  const [leaving, setLeaving] = useState<"" | "out" | "remove">("");
  return (
    <>
      <Practice base={server.server!.base} />
      <Card style={{ alignItems: "center", gap: 12, paddingVertical: 20 }}>
        <Icon name="shield" size={32} />
        <Heading title={server.server!.name} note={t("Signed in as {name}", { name: server.session!.name })} />
      </Card>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Button kind="main" icon="search" label={t("Find a member")} onPress={() => go("member")} />
        <Button icon="settings" label={t("Society rates")} onPress={() => go("rates")} />
      </View>
      <Section title={t("App lock")}>
        <Card>
          <FingerSwitch />
          <Line label={t("PIN or fingerprint asked again")} note={t("The society sets this on its server")} value={lockText(server.server!.lockMinutes)} />
        </Card>
      </Section>
      <Section title={t("This connection")}>
        <Card style={{ paddingVertical: 8 }}>
          <Line label={t("User ID")} value={server.session!.username} />
          <Line label={t("Address")} value={server.server!.base.replace(/^\w+:\/\//, "")} />
          <Line label={t("Password asked again")} note={t("Sooner if the app is not used for 7 days")} value={t("After 30 days")} />
        </Card>
      </Section>
      {leaving ? (
        <Card style={{ gap: 12 }}>
          <View role="alert" style={{ gap: 4 }}>
            <T weight={600}>{t(leaving === "out" ? "Sign out?" : "Remove this server?")}</T>
            <T color="muted">
              {fromServer
                ? t("Loans filled from the server are removed from this phone: {n}. Loans you typed stay", { n: fromServer })
                : t("Loans you typed stay on this phone")}
            </T>
            {leaving === "remove" && <T color="muted">{t("To connect again, this phone needs a new code from an administrator")}</T>}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Button
              kind="danger"
              label={t(leaving === "out" ? "Yes, sign out" : "Yes, remove it")}
              onPress={leaving === "out" ? server.signOut : server.remove}
            />
            <Button label={t("Cancel")} onPress={() => setLeaving("")} />
          </View>
        </Card>
      ) : (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 }}>
          <Button label={t("Sign out")} onPress={() => setLeaving("out")} />
          <Button kind="danger" label={t("Remove this server")} onPress={() => setLeaving("remove")} />
        </View>
      )}
    </>
  );
};
