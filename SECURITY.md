# Security policy

The version at https://iut-tracker.web.app is the only one that gets fixes.

## Reporting a problem

Please do not open a public issue for a security problem. Sign in to the tracker and use **Report a problem** at the foot of any page. Only the person who runs the project can read it. Say what you did, what happened and which page or address it was on.

Use your own account and test records. Do not open, change or delete another student's data, and do not run load tests against the live site.

This is one student's project, so there is no reward and no fixed reply time, but security problems come before everything else.

## What to know

- The web key in `src/cloud.js` is public by design. Access is decided by [firestore.rules](firestore.rules).
- Without an account, a record is stored unencrypted in the browser. Anyone who can use that browser can read it.
