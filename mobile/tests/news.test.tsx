import { act, cleanup, fireEvent, render, screen } from "@testing-library/react-native";
import * as SecureStore from "expo-secure-store";
import { BackHandler } from "react-native";
import { expo } from "../app.json";
import App from "../src/App";
import { VERSION } from "../src/about";
import { HINDI } from "../src/hindi";
import { setLang, untranslated } from "../src/i18n";
import { RELEASES, unreadNews } from "../src/news";
import { hasPin, setPin } from "../src/lock";
import { version } from "../package.json";

const open = async () => {
  await cleanup();
  await render(<App />);
};
const press = (name: string) => fireEvent.press(screen.getByRole("button", { name }));

beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ["queueMicrotask", "nextTick", "setImmediate"] });
  localStorage.clear();
  setLang("en");
});
afterEach(async () => {
  await cleanup();
  jest.useRealTimers();
});

it("every version has its note, and all version numbers agree", () => {
  expect(RELEASES[0].version).toBe(VERSION);
  expect([expo.version, version]).toEqual([`${VERSION}.0`, `${VERSION}.0`]);
  for (const x of RELEASES)
    for (const text of [x.added, x.better, x.fixed, x.same].flatMap((part) => part ?? [])) expect(HINDI).toHaveProperty([text]);
});

it("the notes come once after an update, and stay in Settings", async () => {
  localStorage.setItem("fibe-tour", "seen");
  await open();
  expect(screen.getByTestId("news")).toBeTruthy();
  expect(screen.getByText("Not changed")).toBeTruthy();
  await press("Continue");
  expect(screen.queryByTestId("news")).toBeNull();

  await open();
  expect(screen.queryByTestId("news")).toBeNull();
  await press("Settings");
  await press("What's new");
  expect(screen.getByTestId("title").props.children).toBe("What's new");
  expect(screen.getByText(RELEASES[0].fixed![0])).toBeTruthy();
});

it("someone who has just installed the app gets the tour and no notes, also not the next time", async () => {
  await open();
  expect(screen.queryByTestId("news")).toBeNull();
  expect(screen.getByTestId("tour")).toBeTruthy();
  await open();
  expect(screen.queryByTestId("news")).toBeNull();
});

it("the phone's back button closes the notes and not the app", async () => {
  const listen = jest.spyOn(BackHandler, "addEventListener");
  localStorage.setItem("fibe-tour", "seen");
  await open();
  const back = listen.mock.calls.at(-1)![1];
  let handled: unknown;
  await act(async () => void (handled = (back as () => unknown)()));
  expect(handled).toBe(true);
  expect(screen.queryByTestId("news")).toBeNull();
  listen.mockRestore();
});

it("someone who skipped a version reads about each one, in order of number and not of letters", () => {
  const list = ["1.10", "1.9", "1.2", "1.1"].map((v) => ({ version: v, date: "2027-01-01" }));
  localStorage.setItem("fibe-news", "1.2");
  expect(unreadNews(list).map((x) => x.version)).toEqual(["1.10", "1.9"]);
  localStorage.setItem("fibe-news", "1.10");
  expect(unreadNews(list)).toEqual([]);
  // A longer or shorter number, and something that is no number.
  localStorage.setItem("fibe-news", "1.10.1");
  expect(unreadNews(list)).toEqual([]);
  localStorage.setItem("fibe-news", "2");
  expect(unreadNews(list)).toEqual([]);
  localStorage.setItem("fibe-news", "junk");
  expect(unreadNews(list)).toEqual([]);
});

it("an update keeps the sign-in, the phone's approval and the PIN", async () => {
  localStorage.setItem("fibe-tour", "seen");
  const kept = { "fibe-server": '{"id":"s","name":"Office","base":"https://10.0.0.2:3443"}', "fibe-phone": '"secret"', "fibe-session": JSON.stringify({ refresh: "r", signedInAt: Date.now(), usedAt: Date.now() }) };
  for (const [key, value] of Object.entries(kept)) await SecureStore.setItemAsync(key, value);
  await setPin("1234");
  await open();
  await press("Continue");
  for (const [key, value] of Object.entries(kept)) expect(await SecureStore.getItemAsync(key)).toBe(value);
  expect(hasPin()).toBe(true);
  for (const key of [...Object.keys(kept), "fibe-lock", "fibe-opened"]) await SecureStore.deleteItemAsync(key);
});

it("the notes are in Hindi too", async () => {
  localStorage.setItem("fibe-tour", "seen");
  setLang("hi");
  await open();
  expect(screen.getByText("नया क्या है")).toBeTruthy();
  expect([...untranslated]).toEqual([]);
});
