# Interview Buddy Firebase Repository Setup

The [Group 5 repository](https://github.com/KamiloR7/Interview-Buddy) uses Firebase project `cpsc-491-90dd5`. Firebase and Firestore access runs through the backend repository layer. Use an explicit `--project cpsc-491-90dd5` for approved Firebase CLI operations.

## Updated request flow

```text
React page
  -> src/services/interviewService.js
  -> Express route
  -> repository contract
  -> Firestore repository implementation
  -> Firebase Admin / Firestore
```

The important change is that the Express routes no longer import `firebaseAdmin.js` or call Firestore APIs directly. Firestore-specific calls such as `collection()`, `where()`, `doc()`, `get()`, and `set()` are isolated under `server/src/repositories/firestore/`.

This matches the acceptance criteria for:

- a repository/data-access layer that isolates Firestore specifics;
- interfaces/contracts used by the application layer;
- at least one concrete implementation and a real usage example.

## Repository files

```text
server/src/repositories/
├── index.js
├── contracts/
│   ├── QuestionRepository.js
│   └── EvaluationRepository.js
└── firestore/
    ├── FirestoreQuestionRepository.js
    └── FirestoreEvaluationRepository.js
```

### Contracts

`QuestionRepository.js` defines the operations used by question-related application code:

- `findByMode(mode)`
- `findById(questionId)`
- `upsertMany(questions)`

`EvaluationRepository.js` defines:

- `saveEvaluation(...)`

These files contain no Firebase imports and no Firestore-specific APIs.

### Concrete Firestore implementations

`FirestoreQuestionRepository.js` and `FirestoreEvaluationRepository.js` implement the contracts using Firestore.

`server/src/repositories/index.js` is the composition root. It creates the concrete Firestore repositories and exports them for application use.

### Usage example

`server/src/app.js` injects repositories into the router factories:

```js
app.use(
  "/api/questions",
  createQuestionRouter({ questionRepository })
);
```

The question route then uses only the repository interface:

```js
const questions = await questionRepository.findByMode(mode);
```

The route does not know that the data came from Firestore.

## Existing Firestore question schema

For developer setup and Firebase access, follow [Run Interview Buddy locally](RUN_PROJECT.md). The existing project already contains the `questions` collection.

Each question document can contain:

- `mode`: `Quiz Style`, `Code Style`, or `Theoretical Style`
- `prompt`: question shown to the user
- `options`: array used by Quiz Style questions
- `correctAnswer`: server-only Quiz Style answer
- `explanation`: server-returned Quiz Style explanation after submission
- `referenceAnswer`: private Code/Theoretical grading reference kept on the backend
- `gradingCriteria`: private weighted rubric entries for Code/Theoretical evaluation
- `evaluationInstructions`: optional private guidance for the AI evaluator
- `difficulty`: optional metadata
- `topic`: optional metadata
- `tags`: array used for lightweight matching against practice goals
- `experienceLevels`: array used to rank questions for the setup form
- `jobRoles`: array used to rank questions for the setup form
- `priority`: optional numeric ranking boost
- `active`: set to `false` to hide a question without deleting it

A starter dataset is included in `server/seed/questions.json`.

AI evaluations are currently stored under:

```text
sessions/{sessionId}/responses/{questionId}
```

That document layout is intentionally contained inside `FirestoreEvaluationRepository.js` so route code does not depend on it.

## AI evaluation

See [AI grading](AI_GRADING_SETUP.md) for provider configuration and the private rubric schema.

## Firestore security rules

`firestore.rules` denies direct browser access because the application layer is responsible for database access. Firebase Admin on the backend uses IAM and does not depend on browser Firestore rules.

Protected Express routes verify Firebase ID tokens before repository access.

## Why this structure matters

Before this update, `questions.js` and `evaluate.js` directly imported Firebase Admin and performed Firestore reads/writes. That coupled application logic to Firestore.

After this update:

```text
questions.js -> QuestionRepository -> FirestoreQuestionRepository -> Firestore
evaluate.js  -> QuestionRepository -> aiService -> provider adapter
             -> EvaluationRepository -> FirestoreEvaluationRepository -> Firestore
```

A future database adapter could implement the same contracts without requiring changes to the route logic or React pages.
