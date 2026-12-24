# Society Desk: Play Store release

Everything for the store page is in this folder. Nothing has been uploaded.

| File | What it is |
|---|---|
| `2 Store texts.md` | Name, short and full description, in English and Hindi |
| `3 Form answers.md` | Suggested answers for Google's forms |
| `App icon 512.png`, `Banner 1024x500.png`, `Screenshots` | The pictures for the store page |
| `privacy-policy.html` | The privacy policy, to put on a public web page |
| `Logo files` | The app icon and the opening logo, unchanged |

## The brand

| | |
|---|---|
| Name | Society Desk |
| Store title | Society Desk: Co-op Staff App |
| In one line | Your society's desk, in your pocket |
| Maker | Kova Studios |
| App ID | `com.kovastudios.societydesk` |
| Colours | Black `#0E0E10`, soft grey `#ECECEE`, white `#FFFFFF`. Red `#E5252D` only for "look here" |
| Letters | Inter |

## Before the first upload

1. **Decide about the word "Fibe" in the opening logo.** Fibe is also a well-known loan brand in India (fibe.in). Google may refuse the app, or the owner may object. The app icon, the name and the store page do not have the word; only the logo shown when the app opens does.
2. Give a contact e-mail. It goes in `mobile/src/about.ts`. Then run `npm run policy` in the `mobile` folder.
3. Put `privacy-policy.html` on a public web page.
4. Make Kova's real master certificate. The test app trusts only a test certificate.
5. Make the signed release file (AAB) for the store. The test APK cannot be uploaded.
6. Finish the main application's pages (ES-1267 to ES-1270 and ES-1273 to ES-1278). Until then those screens say that the server does not have this yet.
7. Try it on real phones, compare amounts with the desktop, and let a Hindi speaker read the Hindi texts.
8. Check the name once more in Play Console and in the trademark register. A web search found no app called Society Desk, but that is not a legal check.
