# Suggested answers for the Play Console forms

Based on what the app does today. You confirm them, so read each question in Play Console first; its wording can change.

| Form | Suggested answer |
|---|---|
| Privacy policy | The web address where you put `privacy-policy.html` |
| Ads | No, the app has no ads |
| App access | Some parts are restricted. Say that the calculators need no account, and that the staff pages open only inside a society's own office. See below |
| Content rating | Reference or utility app; "No" to violence, sex, drugs, gambling, and to people sharing content or location with each other |
| Target audience | 18 and over |
| News, health, government | None of these |
| Category | Business. It fits a staff app better than Finance |

## App access

Google's testers cannot reach an office server, and may refuse an app whose sign-in they cannot try. Give them a short video of the staff pages with made-up members, and explain why the server cannot be reached from outside. If that is not enough, a small test server on the internet would be needed. That is not built.

If only a few societies will use the app, closed testing or a private app through managed Google Play avoids much of this.

## Data safety

- **Does the app collect or share user data?** Yes, all of it optional.
- **A problem report** a signed-in person sends: their text, an optional picture, name and role, app version and phone model. It reaches you through their society's server and Jira. Declare name, photos and "other user-generated content", for app support.
- **The staff sign-in** sends the user ID, password, phone name and search words to the person's own society's server. The app then reads members' names, loans, balances, account entries, score and retirement date, and the society's totals. It goes only between the phone and that society's server, never to you. Read Google's meaning of "collect" and "share" in the form, and declare name, user IDs and financial information if it applies.
- Everything is encrypted on the way. A person deletes what is on the phone by signing out or removing the app.
- A statement or backup file leaves the phone only when the person shares it.
- Change this answer if you ever add analytics, crash reports or online backup.

## Financial features

Every app must fill this in. The app calculates and shows a society's own records to its staff. It does not lend, arrange loans, take payments or connect to a bank. Do not choose anything that says the app offers personal loans. If nothing in the list fits, choose that the app provides none of the listed features.
