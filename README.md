# Interview Buddy

**Interview Buddy** is a full-stack web application for practicing technical interviews, receiving feedback, and tracking progress over time. Users can complete interviews in multiple formats, review saved results, connect with friends, and compare their performance on ELO-based leaderboards.

Built with **React**, **Node.js/Express**, **Firebase Authentication**, **Cloud Firestore**, and an **Anthropic-powered AI evaluation service**.

---

## Features

- **Accounts and profiles:** Email/password and Google sign-in, email verification, password recovery, profile and settings management, and account deletion.
- **Three interview modes:**
  - **Quiz Style:** Multiple-choice questions checked against server-side answer keys.
  - **Code Style:** Programming responses entered in a code editor and evaluated against private grading rubrics.
  - **Theoretical Style:** Written explanations evaluated against private grading rubrics.
- **Personalized practice:** Interview setup options include job roles, experience levels, and question topics/tags.
- **Saved interviews:** Persistent session progress, completed interview results, feedback, and interview history.
- **Performance tracking:** Analytics based on saved completed sessions, including average scores, progress over time, and performance by interview mode.
- **Rankings and friends:** ELO-based global and friends leaderboards, personal ranking, friend requests, and friendship management.
- **Security and quality checks:** Authenticated API routes, server-side data access, API rate limiting, automated tests, linting, and CI/CD validation.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, React Router, Create React App, CodeMirror |
| Backend | Node.js 24, Express 4 |
| Authentication | Firebase Authentication |
| Database | Cloud Firestore, accessed through backend repository adapters |
| AI evaluation | Anthropic SDK through a provider abstraction |
| Hosting | Firebase Hosting (frontend), Google Cloud Run (API) |
| Automation | GitHub Actions, Jest, React Testing Library, ESLint |

## Project Structure

```text
Interview-Buddy/
├── .github/workflows/     # CI, production deployment, PR previews
├── docs/                  # Architecture and deployment documentation
├── functions/             # Firebase Cloud Functions
├── public/                # Static assets
├── scripts/               # Metadata, validation, and smoke-test scripts
├── server/
│   ├── scripts/           # Backend maintenance and question seeding
│   ├── seed/              # Interview question seed data
│   └── src/
│       ├── middleware/    # Authentication and rate limiting
│       ├── repositories/  # Firestore adapters and contracts
│       ├── routes/        # Express API endpoints
│       └── services/      # Business logic and AI integration
├── src/
│   ├── components/        # Reusable UI components
│   ├── context/           # Authentication and theme context
│   ├── pages/             # Application screens
│   ├── services/          # Frontend API/service layer
│   └── utils/             # Routing, metrics, and helpers
├── .env.example           # Frontend environment template
└── package.json           # Frontend scripts and dependencies
```

## Firebase-backed interview questions

Interview Buddy uses a backend question API that reads from Firebase Cloud Firestore instead of hardcoding interview prompts in `InterviewSessionPage.js`.

See [`FIREBASE_SETUP.md`](FIREBASE_SETUP.md) for the Firestore schema and repository architecture. The React page calls the existing `src/services/interviewService.js` facade, which talks to the Express application layer; the browser does not access Firestore or quiz answer keys directly.

Code Style and Theoretical Style use the provider-independent AI evaluation service and repository layers for weighted evaluation. See [`AI_GRADING_SETUP.md`](AI_GRADING_SETUP.md) for the request flow, private rubric schema, and provider configuration.

## Repository/data-access layer

The Firebase backend now uses explicit repository contracts and concrete Firestore adapters. Express routes do not call Firestore directly.

See [`FIREBASE_SETUP.md`](FIREBASE_SETUP.md) for repository details.

---

## Getting Started

Use Node.js 24 and npm 11. From the cloned repository root, run the following commands in order.

1. Run `npm run setup` to install both lockfiles and create any missing environment files.
2. Follow [Run Interview Buddy locally](RUN_PROJECT.md) to obtain the existing web configuration privately and sign in with individual Google Application Default Credentials.
3. Run `npm run doctor` before starting either server.
4. Run `npm run dev` and open [localhost:3000](http://localhost:3000). Press Ctrl+C to stop both servers.

## Testing and Development Commands

**Frontend** — run from the repository root:

```bash
npm run test:onboarding             # Test onboarding scripts and validation
npm start                           # Run React locally
npm test -- --watchAll=false        # Run frontend tests once
npm run lint                        # Lint frontend source
npm run build                       # Create production build in build/
npm run generate:metadata           # Regenerate question setup metadata
```

**Backend** — run from `server/`:

```bash
npm start                           # Start the Express API
npm run dev                         # Start with nodemon
npm test -- --runInBand             # Run backend Jest tests
npm run lint                        # Lint backend source
```

Additional Firestore Emulator, security assessment, session integration, and deployment smoke-test commands are available in the repository scripts and documentation. Some require Java, Firebase emulators, credentials, or a deployed environment.

## Architecture

```text
React client
    |
    | Firebase Authentication ID token
    v
Express API (/api/*)
    |
    +-- Authentication, authorization, and rate limits
    +-- Interview/session and grading services
    +-- Repository contracts and Firestore adapters --> Cloud Firestore
    +-- AI provider adapter --> Anthropic API
```

The application uses backend repository adapters for database access. Quiz answer keys, AI reference answers, and grading criteria are not intended to be exposed by client-facing question retrieval endpoints.

Key API areas include `/api/users`, `/api/questions`, `/api/sessions`, `/api/evaluate`, `/api/leaderboard`, and `/api/friends`.

## CI/CD and Deployment

The [CI workflow](.github/workflows/ci.yml) runs on pull requests to and pushes on `main`. It checks frontend and backend lint and tests, question data and metadata, security, builds, and dependency audit reports.

Hosting previews and production deployments are paused. The inherited workflows are preserved as [inactive deployment templates](.github/deployment-templates) pending Group 5 approval. The inherited hosting design uses Firebase Hosting for React and Cloud Run for Express, with a Hosting rewrite for `/api/**`.

CI builds use an identifier in the form `IB-build-<run>.<attempt>-<short-sha>` for release traceability.

Deployment setup and verification details are documented in:

- [Hosting and architecture decision](docs/DEPLOYMENT_HOSTING_DECISION.md)
- [Deployment workflow](docs/DEPLOYMENT_WORKFLOW.md)
- [Post-deployment validation](docs/POST_DEPLOYMENT_VALIDATION.md)

The production template describes how to publish the artifact from passing main-branch CI, deploy the Cloud Run API from the same commit, and verify matching build metadata after deployment. Run `node scripts/smoke-test.mjs` with the environment variables described in the validation document when checking a live deployment.

## Additional Documentation

- [Running the project](RUN_PROJECT.md)
- [Firebase and repository setup](FIREBASE_SETUP.md)
- [AI grading integration](AI_GRADING_SETUP.md)
- [Code Style evaluation](CODE_STYLE_EVALUATION.md)
- [Grading consistency](GRADING_CONSISTENCY.md)
- [Session scoring](SESSION_SCORING.md)
- [Firestore indexes and data integrity](docs/FIRESTORE_INDEXES_AND_INTEGRITY.md)

See [local troubleshooting](RUN_PROJECT.md#troubleshooting) for Firebase, API and environment errors.
