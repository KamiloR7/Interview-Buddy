# Run Interview Buddy locally

Use the existing Group 5 project `cpsc-491-90dd5`. You need Git, Node.js 24 with npm 11, access to the project with your own Google identity, and an Interview Buddy account for browser testing. Your Google developer identity and app login serve different purposes.

## 1. Install from the repository root

```sh
git clone https://github.com/KamiloR7/Interview-Buddy.git
cd Interview-Buddy
node --version
npm --version
npm run setup
```

Setup runs `npm ci` at the root and in `server/`. Stop any running servers before reinstalling because npm rebuilds node_modules. Setup creates missing `.env.local` and `server/.env` from the templates. It preserves existing files, including incomplete ones. Compare older files with the templates manually. Neither file belongs in Git.

## 2. Configure the existing Firebase web app privately

Sign in to the [project settings](https://console.firebase.google.com/project/cpsc-491-90dd5/settings/general) with your own authorized account. Under **General → Your apps**, select the existing Interview Buddy web app. Choose **SDK setup and configuration → Config**. If access is unavailable, ask a project maintainer for the six web values through a team-approved private channel. Verify the project ID before use. Do not register another app or share complete environment files.

Copy each value into the corresponding entry in root `.env.local`, without JavaScript commas or braces.

| Firebase field | Local variable |
| --- | --- |
| apiKey | REACT_APP_FIREBASE_API_KEY |
| authDomain | REACT_APP_FIREBASE_AUTH_DOMAIN |
| projectId | REACT_APP_FIREBASE_PROJECT_ID |
| storageBucket | REACT_APP_FIREBASE_STORAGE_BUCKET |
| messagingSenderId | REACT_APP_FIREBASE_MESSAGING_SENDER_ID |
| appId | REACT_APP_FIREBASE_APP_ID |

Keep `REACT_APP_API_BASE_URL=http://localhost:5001/api`. Check that `server/.env` has `FIREBASE_PROJECT_ID=cpsc-491-90dd5`, `PORT=5001` and `CLIENT_ORIGIN=http://localhost:3000`.

React embeds web settings in the browser bundle. Never put Admin credentials, ADC files, tokens or AI keys in React settings, screenshots, tickets or commits. Use only a trusted API endpoint because it receives Firebase ID tokens.

## 3. Authenticate the local backend

Install the [Google Cloud CLI](https://cloud.google.com/sdk/docs/install). No service account key or Firebase CLI is needed for local development.

- **Windows** — use the Windows installer, enable PATH integration, then restart VS Code and open a new PowerShell terminal. Run `gcloud --version`. If PowerShell blocks script launchers, use `gcloud.cmd` and `npm.cmd`.
- **macOS** — choose the archive for Apple Silicon or Intel, extract it and run `./google-cloud-sdk/install.sh` from the containing directory. Accept the PATH update, open a new terminal and run `gcloud --version`.

Run these commands on either platform. Choose your own authorized account in the browser each time. Setting the project changes the active gcloud configuration.

```sh
gcloud auth login
gcloud config set project cpsc-491-90dd5
gcloud auth application-default login
gcloud auth application-default set-quota-project cpsc-491-90dd5
```

[Application Default Credentials (ADC)](https://cloud.google.com/docs/authentication/set-up-adc-local-dev-environment) are separate from CLI login. Keep the generated credentials in your OS user profile. For individual ADC, remove stale `FIREBASE_SERVICE_ACCOUNT_JSON` and `GOOGLE_APPLICATION_CREDENTIALS` overrides from the local backend environment and terminal. Do not change hosted configuration.

### Access requirements

Ask the project maintainer to verify existing least-privilege access for your identity. Do not grant yourself permissions.

| Operation | Required access |
| --- | --- |
| [Use the quota project](https://cloud.google.com/docs/quotas/set-quota-project) | `serviceusage.services.use` |
| [Read one Firestore document](https://firebase.google.com/docs/firestore/security/iam) | `datastore.entities.get` |
| [Look up Firebase Auth users](https://cloud.google.com/identity-platform/docs/access-control) and check revoked tokens | `firebaseauth.users.get` |
| Normal app use | Firestore queries need list access. Transactions and writes for rate limits, profile sync and sessions require additional access such as `datastore.databases.get`, `datastore.entities.list`, `datastore.entities.create` and `datastore.entities.update`. |

## 4. Verify and run

```sh
npm run doctor
npm run dev
```

Run doctor **before** starting servers. It checks Node/npm, direct dependency versions, local settings, free ports, token acquisition, a random Firestore document read and a random Auth UID lookup. A missing synthetic user is expected. Checks use the backend identity, may incur a document read and never seed, write, grade or display credentials. A pass does not verify the web API key against Firebase, all IAM permissions or interactive sign-in.

Open [localhost:3000](http://localhost:3000) and sign in with your existing app account. Confirm the dashboard and leaderboard load. Ctrl+C stops both servers. Restart after editing environment files or backend code. [API health](http://localhost:5001/api/health) only verifies the HTTP process. Protected requests can write rate-limit counters even on GET. Starting interviews writes sessions and may consume quota. AI grading can incur costs. No seeding or AI setup is needed for onboarding.

## Troubleshooting

| Symptom | Action |
| --- | --- |
| Missing settings or invalid API key | Check the six web fields against the same registered app. Restart React. Check shell overrides and `.env.development.local`. |
| Backend startup error | Check `server/.env`, the project ID and port. Clear an unintended shell `PORT` override. Run scripts from the root. |
| Port busy or CORS failure | Stop prior servers. Use localhost consistently. If changing the backend port, also change the web API URL. For another frontend port set `PORT` in `.env.local` and match `CLIENT_ORIGIN` in `server/.env`. |
| Health passes but protected calls fail | Rerun doctor with servers stopped. Check ADC overrides, network access, quota project and IAM permissions. Reauthenticate if credentials expired. |
| Auth fails while Firestore works | Check Auth lookup access. If the OAuth client or scope is rejected, consult the [Firebase Admin guidance](https://firebase.google.com/docs/admin/setup#test-with-gcloud-end-user-credentials). An approved Desktop OAuth client may be required. Use `gcloud auth application-default login --client-id-file="PATH_TO_APPROVED_CLIENT_FILE"`, then reset the quota project. Keep the file outside Git. |
| Dependencies missing or stale | Stop servers and rerun setup. Do not run automatic dependency upgrades. |
| AI evaluation unavailable | See [AI grading](AI_GRADING_SETUP.md). Never rotate shared keys as an onboarding step. |

## Can I run just the frontend?

`npm start` runs React alone. The client can use an absolute HTTPS API URL without local ADC when a trusted backend is available. The current default Hosting site returned 404 for API health and preflight during verification. No working Cloud Run address was confirmed. The Express API allows one configured origin. A deployed production origin may exclude localhost.

Use the local pair by default. Only use a hosted alternative after a maintainer confirms the same Firebase project, a working API health response and CORS support for `http://localhost:3000` including Authorization and Content-Type preflights. Then run `npm ci` at the root, prepare only `.env.local` as above, set `REACT_APP_API_BASE_URL` to the approved HTTPS base ending in `/api`, and run `npm start`. This path skips local doctor, dev and Google Cloud CLI. Production's relative `/api` relies on the Firebase Hosting rewrite and does not proxy local React requests.

## Offline regression checks after installation

```sh
npm run test:onboarding
npm --prefix server test -- --runInBand
npm test -- --watchAll=false --runInBand
```
