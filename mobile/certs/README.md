# Kova's master certificate

Put `master.crt` here before building the app. It is the public half, made in Part 1 of `docs/server-certificate.md`. It may be in Git.

`master.key` is the private half. It must never be in this folder, in Git or on a phone.

`test-master.crt` is a throwaway one for trying the app with a test server. `npm run testcert` makes it, and only an app built with `SOCIETY_TEST_APP=1` trusts it. It is not in Git.

Without `master.crt` the app still builds and every calculator works, but it refuses every society server.
