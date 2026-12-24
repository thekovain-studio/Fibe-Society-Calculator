# Certificates for the staff app

How Kova Studio makes the certificate that proves a society's server is genuine. Agreed on 24 December 2026 (FSC-53).

The commands were tried with throwaway keys on 24 December 2026. **Not tried yet:** a real Android phone. Do that before giving a certificate to a society.

## The files

| File | What it is | Where it lives | Secret? |
|---|---|---|---|
| `master.key` | Kova's master key. Signs every server certificate | Offline, on two USB sticks | **Yes, the most important one** |
| `master.crt` | The public half. Built into the phone app | In the app's code | No |
| `server.key` | One server's own key | Only on that server PC | **Yes** |
| `server.csr` | That server's request for a certificate | Sent to Kova | No |
| `server.crt` | The signed certificate | On that server PC | No |

## Rules for the master key

- One person is responsible for it. Write down who, and who takes over if they are away
- Keep two copies on two USB sticks, in two different places
- Keep the passphrase apart from the sticks, for example in a password manager
- Never put it in a project folder, Git, Jira, email, WhatsApp, cloud storage, an installer or a society's PC
- Never give the key or its passphrase to anyone who asks for it, Claude included. Nobody needs it to build the app
- If it is lost, no certificate can be renewed. If it leaks, someone can make a fake server the app trusts. Both need a new master and a new version of the app

## Part 1. Make the master, once

Do this on a Kova PC. Plug in the first USB stick, open **Git Bash** in a new folder on that stick, and turn off the internet.

1. Create a text file named `master.cnf` in the folder:

   ```ini
   [req]
   prompt = no
   distinguished_name = name
   x509_extensions = master
   [name]
   O = Kova Studio
   CN = Fibe Staff App Master 1
   [master]
   basicConstraints = critical, CA:TRUE, pathlen:0
   keyUsage = critical, keyCertSign, cRLSign
   subjectKeyIdentifier = hash
   ```

2. Make the key. It asks for a new passphrase twice. Use a long one:

   ```bash
   openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -aes-256-cbc -out master.key
   ```

3. Make the public half, valid for 10 years:

   ```bash
   openssl req -x509 -new -key master.key -sha256 -days 3650 -config master.cnf -out master.crt
   ```

4. Show its fingerprint and write it down. It is used to check that the app holds the right file:

   ```bash
   openssl x509 -in master.crt -noout -fingerprint -sha256
   ```

5. Copy the folder to the second USB stick. On that copy, check that the key opens with the passphrase. It should print `Key is valid`:

   ```bash
   openssl pkey -in master.key -check -noout
   ```

6. Copy **only** `master.crt` off the stick, for the app. Put both sticks away.

## Part 2. The request, on the society's server PC

ES-1246 should do this part from the backend itself. Until then, by hand:

1. Give the PC a fixed address in the router, for example `192.168.1.10`
2. Choose a server ID that no other society has, for example `fibe-example-01`
3. Create `server.cnf`, with the society's name and the server ID:

   ```ini
   [req]
   prompt = no
   distinguished_name = name
   [name]
   O = Example Society
   CN = fibe-example-01
   ```

4. Make the server's key and the request:

   ```bash
   openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out server.key
   openssl req -new -key server.key -sha256 -config server.cnf -out server.csr
   ```

5. Show the request's fingerprint, and send `server.csr` and the fixed address to Kova. **Never send `server.key`**:

   ```bash
   openssl req -in server.csr -noout -pubkey | openssl pkey -pubin -outform DER | openssl sha256
   ```

6. Lock the key file, so that only Windows itself and administrators can open it. Run this in a Command Prompt opened as administrator. It assumes the backend runs as the Local System account. If it runs as another account, give that account read access too:

   ```bat
   icacls server.key /inheritance:r /grant:r *S-1-5-18:R *S-1-5-32-544:F
   ```

## Part 3. Sign it, at Kova

1. Call the society on a number you already know. Ask them to read out the fingerprint from Part 2, step 5, and the address. This stops someone else's request from being signed
2. Open the request and compare it:

   ```bash
   openssl req -in server.csr -noout -verify -subject
   openssl req -in server.csr -noout -pubkey | openssl pkey -pubin -outform DER | openssl sha256
   ```

3. Create `sign.cnf`. Type the address and server ID yourself, from the call:

   ```ini
   [server]
   basicConstraints = critical, CA:FALSE
   keyUsage = critical, digitalSignature
   extendedKeyUsage = serverAuth
   subjectKeyIdentifier = hash
   authorityKeyIdentifier = keyid
   subjectAltName = IP:192.168.1.10, DNS:fibe-example-01
   ```

4. Plug in the master stick and sign, for 2 years. It asks for the passphrase:

   ```bash
   openssl x509 -req -in server.csr -CA master.crt -CAkey master.key -sha256 -days 730 -extfile sign.cnf -extensions server -out server.crt
   ```

5. Check the result with the society's address. It should say `OK`:

   ```bash
   openssl verify -CAfile master.crt -purpose sslserver -verify_ip 192.168.1.10 server.crt
   openssl x509 -in server.crt -noout -subject -dates -serial -ext subjectAltName
   ```

6. Write a line in Kova's own list: society, server ID, address, serial number, end date
7. Put the stick away, and send back `server.crt`

## Part 4. Install it

1. Put `server.crt` beside `server.key` on the server PC
2. Fill in the certificate and key files in the backend's `.env`, and switch on the https port. The names come with ES-1245
3. Restart the backend and connect with one phone

## Later

| When | What to do |
|---|---|
| 60 days before a server's end date | Repeat Parts 3 and 4 with the same `server.csr`. No new app version |
| The server's address changes | Same as above, with the new address. The old certificate stops working at the new address |
| The server PC is replaced or its key may have leaked | Repeat Parts 2 to 4 with a new key and a new server ID. After a leak, the old ID is also blocked in an app update |
| 2 years before the master's end date | Make "Master 2" and ship an app that trusts both. Move the servers over, then drop the old one |
