# Testing the app on a phone, with the server on this laptop

For a test only. It uses a throwaway certificate, not Kova's real one. Use a test copy of the database if you have one: opening a member on the phone is recorded in it.

## A. Server, on the laptop

1. **Wi-Fi:** Settings > Network & internet > Wi-Fi > your network's properties > **Private network**. On a public network Windows keeps the phone out
2. **Switch on the phone connection:** add this line to `F:\company\main project\backend\.env`, then start the backend as usual:

   ```
   STAFF_APP_HTTPS_ENABLED=true
   ```

3. **Firewall:** run this once, in PowerShell opened as administrator:

   ```powershell
   New-NetFirewallRule -DisplayName "Society Staff Phones" -Direction Inbound -Protocol TCP -LocalPort 3443 -Profile Private -RemoteAddress LocalSubnet -Action Allow
   ```

4. **Request:** in the desktop app open Administration > Security > Staff Phones > **Connection**. Type a society name and the server ID `fibe-test-01`, click **Make the request**, then **Copy the request**
5. **Certificate:** run this. It reads the copied request and copies the certificate back:

   ```powershell
   npm --prefix F:\kova\Fibe-Society-Calculator\mobile run testcert
   ```

6. Paste it in the same window and click **Install**. **Status** must say **On**

If the laptop gets another Wi-Fi address later, repeat steps 4 (copy only) to 6.

## B. Phone

1. Install the test APK. It must be built after `npm run testcert` was run on this PC, because it trusts only that certificate
2. Join the same Wi-Fi as the laptop, and turn mobile data off
3. In the desktop app: Staff Phones > **Phones**, choose the user, **Get a code**. The code works for 10 minutes

## C. What to check

| Step | What should happen |
|---|---|
| Society server > search | Finds the society's name. If not, type the address shown under "Address for phones" |
| Type the code | The phone is approved, and appears in the desktop window |
| Sign in as another user | Refused: the phone is approved for one user only |
| Sign in as the right user | Asks to set a PIN, then offers the fingerprint |
| Settings of the rates | Same rates as Modify Business Rules |
| Find a member with a loan | Loans, RD and shares are the same as on the desktop |
| **Closing amount** | Same as Loan Early Closure on the desktop, to the rupee. Try one member with no unpaid months, one with some, and one old loan |
| Close and open the app | Opens with the fingerprint, still signed in |
| Members viewed, on the desktop | Lists the members you opened |
| Block the phone on the desktop | The app signs out, and the server's loans disappear |

## D. Afterwards

Remove the `.env` line, delete the firewall rule, and uninstall the test APK:

```powershell
Remove-NetFirewallRule -DisplayName "Society Staff Phones"
```
