import { registerRootComponent } from "expo";
import * as SplashScreen from "expo-splash-screen";
import App from "./src/App";

// The start picture gives way quickly; the opening goes on from the same logo.
SplashScreen.setOptions({ duration: 120, fade: true });

registerRootComponent(App);
