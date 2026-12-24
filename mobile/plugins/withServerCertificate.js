const { AndroidConfig, withAndroidManifest, withDangerousMod } = require("expo/config-plugins");
const fs = require("node:fs");
const path = require("node:path");

/**
 * Which servers the built Android app trusts.
 *
 * The app talks to nothing but the society's own server, so it trusts only
 * certificates signed by Kova's master (`certs/master.crt`, the public half) and
 * never sends anything unprotected. Without that file the phone's usual list is
 * used, which no office server is on. A developer's build may also load the app
 * from the computer and use the practice server.
 *
 * With SOCIETY_TEST_APP=1 it trusts `certs/test-master.crt` and nothing else, for
 * trying it with a test server (`npm run testcert`). Never give that app to anyone.
 */
const config = ({ clear, anchors }) => `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="${clear}">
    <trust-anchors>
${anchors.map((x) => `      <certificates src="${x}" />`).join("\n")}
    </trust-anchors>
  </base-config>
</network-security-config>
`;

const write = (file, content) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
};

module.exports = (expo) => {
  expo = withAndroidManifest(expo, (mod) => {
    AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults).$["android:networkSecurityConfig"] = "@xml/network_security_config";
    return mod;
  });
  return withDangerousMod(expo, [
    "android",
    (mod) => {
      const test = process.env.SOCIETY_TEST_APP === "1";
      const file = test ? "test-master.crt" : "master.crt";
      const from = path.join(mod.modRequest.projectRoot, "certs", file);
      const src = path.join(mod.modRequest.platformProjectRoot, "app", "src");
      const has = fs.existsSync(from);
      if (test && !has) throw new Error("certs/test-master.crt is missing. Run: npm run testcert -- --master-only");
      if (test) console.warn("TEST APP: it trusts only the test certificate. Do not give it to anyone.");
      if (has) {
        const text = fs.readFileSync(from, "utf8");
        if (/PRIVATE KEY/.test(text)) throw new Error("The certificate in certs/ holds a private key. Only the public certificate may be in the app.");
        write(path.join(src, "main/res/raw/kova_master.crt"), text);
      } else console.warn("certs/master.crt is missing: the built app cannot connect to a society's server.");
      const anchors = has ? ["@raw/kova_master"] : ["system"];
      write(path.join(src, "main/res/xml/network_security_config.xml"), config({ clear: false, anchors }));
      write(path.join(src, "debug/res/xml/network_security_config.xml"), config({ clear: true, anchors: ["system", ...anchors.filter((x) => x !== "system")] }));
      return mod;
    },
  ]);
};
