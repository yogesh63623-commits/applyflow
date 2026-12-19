# ApplyFlow

Runs on the free Firebase Spark plan (no Storage, no card).

## Setup
1. Create a Firebase project. Add a Web app and paste its config into `frontend/js/firebase-config.js`.
2. Authentication > Sign-in method: enable Google and Email/Password.
3. Create a Firestore database.
4. `npm i -g firebase-tools && firebase login`
5. `firebase deploy --project YOUR_PROJECT_ID`

## Status
- `frontend/`: built, not yet tested against a real project.
- `extension/`: done (popup, profile sync, autofill on LinkedIn, Naukri, Indeed, Unstop; never clicks Submit). Not tested on the live sites. Set `extension/config.js`, then load the folder at chrome://extensions (Developer mode > Load unpacked).
- `aggregator/`: written, not run. See `aggregator/README.md`. `python-jobspy` with `linkedin`, `indeed`, `naukri` only (no Unstop).
