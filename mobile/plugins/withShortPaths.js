const { withAppBuildGradle } = require("expo/config-plugins");

/**
 * Lets the Android app be built on Windows.
 *
 * Windows allows file paths of 260 characters. The build is told that 1024 is
 * fine, so CMake does not shorten the long names of its files and `ninja` stops
 * with "Filename longer than 260 characters". With this lower limit it does.
 */
const ARGUMENT = "-DCMAKE_OBJECT_PATH_MAX=240";

module.exports = (expo) =>
  withAppBuildGradle(expo, (mod) => {
    const at = "    defaultConfig {\n";
    const text = mod.modResults.contents.replace(/\r\n/g, "\n");
    if (text.includes(ARGUMENT)) return mod;
    if (text.split(at).length !== 2) throw new Error("withShortPaths: defaultConfig was not found in app/build.gradle");
    mod.modResults.contents = text.replace(at, `${at}        externalNativeBuild { cmake { arguments "${ARGUMENT}" } }\n`);
    return mod;
  });
