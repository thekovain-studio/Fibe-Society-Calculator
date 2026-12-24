# What the phone app asks the main system

The phone app, Society Desk, already works with the pages below. `mobile/tools/practice.ts` is a pretend server that gives exactly these answers, so it can be used as an example.

All paths start with `https://<server>:3443/api/v1/`. Answers use the main system's usual wrapper (`success`, `data`; on errors `statusCode`, `code`, `message`). The app never changes anything in the society's records. The one thing it sends is a report to the developers (see Reports).

## Headers the phone sends

| Header | When | Value |
|---|---|---|
| `X-App-Version` | Always | Such as `1.0.0` |
| `X-Staff-Phone` | Always after the phone is approved, also on sign-in, two-step, refresh and sign-out | The secret from `pair` |
| `Authorization` | After sign-in | `Bearer <accessToken>` |

The phone's secret is a header because the sign-in pages refuse extra fields in the body.

## Pages

| Page | Ticket | Answer in `data` |
|---|---|---|
| `GET staff-app/hello` | ES-1247 | `serverId`, `societyName`, `interfaceVersion`, `oldestAppVersion`, and later `appLockMinutes` (see App lock) |
| `POST staff-app/pair` with `code`, `phoneName`, `appVersion` | ES-1248 | `phoneId`, `phoneSecret` |
| `POST auth/login`, `auth/2fa/login/verify`, `auth/refresh`, `auth/logout` | exist today | As today |
| `GET staff-app/rules` | ES-1251 | Same as `society-calculator/rules` |
| `GET staff-app/members?q=` | ES-1251 | A list of `memberNo`, `name`. At most 8 |
| `GET staff-app/members/:memberNo` | ES-1251 | See below |

| `GET staff-app/members/:memberNo/eligibility?loanType=&amount=`, `members/:memberNo/saakh` | ES-1273 | See Society Desk pages |
| `GET staff-app/members/:memberNo/ledger?from=&to=`, `members/:memberNo/status` | ES-1274 | See Society Desk pages |
| `GET staff-app/notices`, `alerts?limit=100` | ES-1275 | See Society Desk pages |
| `GET staff-app/retiring?category=&months=` | ES-1276 | See Society Desk pages |
| `GET staff-app/insurance` | ES-1277 | See Society Desk pages |
| `GET staff-app/figures` | ES-1278 | See Society Desk pages |
| `GET staff-app/calendar/month?year=&month=`, `calendar/upcoming?days=`, `calendar/holidays?year=` | ES-1270 | A list of events, see Calendar |
| `POST staff-app/reports`, `GET staff-app/reports`, `GET staff-app/reports/:id/history` | ES-1269 | See Reports |

The code is 8 letters or numbers. The app sends it in capitals without spaces or dashes.

## One member

```json
{
  "memberNo": "1001",
  "name": "Sunita Example",
  "joinedOn": "2015-06-01",
  "asOf": "2026-12-24",
  "loans": [
    {
      "type": "RLN",
      "caseNo": "R-501",
      "amount": 300000,
      "monthlyPrincipal": 3750,
      "principalOwed": 225000,
      "rate": 11,
      "slot": 1,
      "unpaidMonths": [{ "month": "2026-10", "paid": 0 }, { "month": "2026-11", "paid": 1500 }],
      "monthlyInterest": 1427,
      "monthsLeft": 58,
      "closingAmount": 250790,
      "interestDue": 2854,
      "penaltyDue": 300,
      "rdHeld": 0
    }
  ],
  "rd": { "balance": 42000, "locked": 0 },
  "shares": { "balance": 15000 }
}
```

- `type` is `RLN`, `ALN` or `ELN`. `rate` is percent a year. `slot` is 1 or 2, or `null` when the EMI follows neither
- **`closingAmount` is what the app shows.** It is the desktop's amount on `asOf`, before RD and shares. `interestDue` and `penaltyDue` are its parts for the unpaid months, and `monthlyInterest` and `monthsLeft` are shown beside it. The app uses its own formula only after someone changes the loan by hand, or when one of these five is missing
- A loan without a slot opens only with `closingAmount`. After a change by hand the app does not guess
- `unpaidMonths` holds every month not fully paid, with what was paid. An empty list means nothing is due. Leave the field out if it is not known
- `rdHeld` is the part of the locked RD that is held for this loan. Closing the loan frees it
- Numbers may also be text, such as `"300000.00"`
- If a figure of a loan is not known, send `null`. The app then says that this loan cannot be filled in. It never uses zero instead
- If an RD or share figure is `null`, the loan still opens, but the app leaves out what the member pays after RD and shares
- Send the other loans even if one of them has a problem
- The app does not use the other items of ES-1251 yet (savings, RD entries, Saakh score). They can come later

## Society Desk pages

All of these are read-only. The app keeps none of it on the phone. Dates are `YYYY-MM-DD`. A missing amount makes the app refuse the answer, so send `null` only where it says so.

| Page | The app reads |
|---|---|
| `eligibility` | `ruleApplies`, `isEligible`, `message`, `loanAmount`, `existingOutstanding`, `sanctionedNotPaid`, `totalExposure`, `maxLimit`, `rdPct`, `requiredRd`, `currentRd`, `rdShortfall`, `sharePct`, `requiredShare`, `currentShare`, `shareShortfall`, `netDisbursement`. For ELN also `rdBacked`, `totalRd`, `lockedRd`, `freeRd`, `maxLoanAmount`. `amount=0` asks only for the limit |
| `saakh` | `totalScore`, `tier`, `factors` (`name`, `score`, `maxScore`, `description`, `status`), `eligibility` (`eligible`, `recommendedAmount`, `recommendedTenure`), `improvementTips` |
| `ledger` | `entries` (`date`, `accountHead`, `voucherNo`, `particulars`, `debit`, `credit`), oldest first, `totalDebits`, `totalCredits`. At most 12 months |
| `status` | `active`, `retirementDate`, `retired` |
| `notices` | `id`, `title`, `message`, `type`, `postedBy`, `isPrivate`, `isImportant`, `createdAt` |
| `alerts` | `total`, `rows` (`id`, `severity`, `title`, `body`, `memberNo`, `memberName`, `createdAt`) |
| `retiring` | `total`, `rows` (`memberNo`, `name`, `officeName`, `retirementDate`, `rdBalance`, `loanBalance`). `category` is `upcoming`, `retired-rd` or `ready` |
| `insurance` | `currentYearcode`, `years` (`yearcode`, `label`, `run` with `lumpSum`, `perMemberAmount`, `chargedMembers`, `totalCharged`, `postingDate`, `voucherNo`, or `null`) |
| `figures` | `deposits` (`shares`, `compulsory`, `savings`), `applications`, `members`, `demand`, `rdDues`, each `null` when not known, and `cash` (`date`, `receipts`, `payments`, `closing`), oldest first |

The server checks the rights of each page and answers 403 `MENU_RIGHT_REQUIRED`. The app also reads `allowedActions` from `user` at the sign-in, to leave out what would be refused. `null` means everything.

## The signed-in person

The app shows `fullName`, `role`, `username` and `email` from `user` in the answers of `auth/login`, `auth/2fa/login/verify` and `auth/refresh`. They are there today, so nothing has to change.

## Calendar

The same answers as `society-calendar/month`, `upcoming` and `holidays` for staff (never `all=1`). The app reads `id`, `title`, `startDate`, `endDate`, `type`, `message` and `internalNote`. It only shows them. It keeps the last 14 answers on the phone until the person signs out, so the calendar also opens away from the office.

## Reports

A report becomes a ticket in the Jira space **FSCS** (Fibe-Society-Calculator-Supports). The phone never talks to Jira and holds no Jira key.

`POST staff-app/reports` is a `multipart/form-data` form, like `support-queries` on the desktop:

| Field | Value |
|---|---|
| `clientRef` | A UUID. The app sends the same one again when an answer was lost. The server must then give the first ticket back and not make a second one |
| `queryType` | `BUG`, `QUESTION`, `FEATURE_REQUEST` or `OTHER` |
| `priority` | `LOW`, `MEDIUM`, `HIGH` or `CRITICAL` |
| `subject` | 5 to 200 letters |
| `description` | 10 to 5000 letters |
| `module` | Where in the app, in English, such as `Unpaid months` |
| `appVersion`, `clientInfo` | Such as `1.0` and `Samsung SM-A556E` |
| `screenshot` | Optional. PNG or JPEG, up to 3 MB |

The answer holds `id`, `ticketNo` (such as `SQ-00042`), `status` and `createdAt`.

`GET staff-app/reports` gives the person's own reports, newest first: `id`, `ticketNo`, `subject`, `description`, `queryType`, `status` (`OPEN`, `IN_PROGRESS`, `RESOLVED`, `CLOSED`), `jiraKey`, `createdAt`. `GET staff-app/reports/:id/history` gives the moves of one: `status`, `changedAt`.

Until the server has these pages it answers 404. The app then says that they come with the server's next update, and keeps what was written.

## App lock

`hello` may also send `appLockMinutes`: how long the app stays unlocked after the right PIN or fingerprint. A whole number from 0 to 1440.

| Value | The app asks for the PIN or fingerprint |
|---|---|
| `0` | Every time it opens, or comes back after a minute |
| `60` | After 1 hour |
| `180` | After 3 hours |
| `1440` | After 1 day |

If the value is missing or not in that range, the app uses 1 day. It reads `hello` when it opens and when it comes back after 5 minutes, so a change reaches a phone the next time it is used on the office Wi-Fi.

## Staying signed in

The password is typed once. The app keeps the access and refresh tokens in the phone's protected store and renews them by itself. It asks for the password again only when the server refuses a renewal, after 7 days without use, or after 30 days.

Each refresh token works once. If the answer to a renewal is lost on the way (weak Wi-Fi), the phone still has the old token, and the server then ends the session as if the token was copied. A short grace time on the server would prevent that.

## Refusals

| Status | `code` | What the app does |
|---|---|---|
| 400 | `PAIR_CODE_INVALID` | Asks for a new code |
| 403 | `PHONE_NOT_APPROVED` or `PHONE_BLOCKED` | Signs out, forgets the approval and removes loans that came from the server |
| 403 | `MENU_RIGHT_REQUIRED` | Says that this user ID may not use the app yet |
| 401 | `PHONE_OTHER_USER` | Says that the phone is approved for another user ID |
| 403 | `OFFICE_ONLY` | Says that the server answers only on the office Wi-Fi |
| 401 | any other | Renews the session once. If that is refused too, signs out |
| 429 | any | Says to wait 15 minutes |

`PHONE_NOT_APPROVED`, `PHONE_BLOCKED` and `PAIR_CODE_INVALID` are new. Check the phone before the password.

## Finding the server

The app asks `hello` at every address of the phone's own office network, at port 3443. It does not listen for the announcement of ES-1247, so a router that blocks announcements is no problem, and UDP 5353 does not have to be open for this app. If two different server IDs answer, it connects to neither. If the address has changed later, it looks for the same server ID again.

If the port is changed in `.env`, the app will not find the server. Keep 3443.

The address can also be typed. The app has no QR scanner, because it would need the camera.

## Trying the app without the main system

In `mobile`, run `npm run practice` in one window and `npm start` in another. The window shows the phone code and the user IDs. All members are made up. Only a developer's copy of the app can connect to it.
