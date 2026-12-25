# IUT Academic Tracker

Attendance, marks and CGPA for students of the Islamic University of Technology, Gazipur.

**Open it: https://iut-tracker.web.app/**

It runs in the browser on any phone or computer, works without an account, works offline after the first visit, and can be installed to the home screen.

## What it does

- **Attendance.** Mark each class present, late, absent or not held. Every course shows its percentage, how many classes you can still miss, and the best you can finish on. Hardware and software parts of a lab are counted apart and marked together.
- **Catching up.** Forgot to mark for a week? Every unmarked class is on one page, set to present; change the few that were not and save.
- **Time off.** Pick the days you want to be away and see what they cost in each course.
- **Marks.** Enter quizzes, assignments and the mid, and see what each grade needs from the marks that are left.
- **CGPA.** Projected GPA and CGPA, past semesters, and the GPA needed to reach a target.
- **Dates.** The academic calendar, your weekly routine, quizzes and deadlines, with reminders you can put in your phone's calendar.
- **Accounts, if you want one.** Sign in with Google to keep your record safe and use it on several devices. Changes made on two devices are brought together.
- **More than one record.** A shared tablet can hold a record for each person, each with its own account, and a student can change department or semester without starting over.
- **Sharing.** Send your section the course list and routine as a link. It never contains names, attendance or marks.
- **Section updates, optional.** If a CR wants to, they can call off a class or post a quiz date once for everyone. The tracker does not depend on it, and each student can correct their own record.

Course lists are built in for every department, from the curricula IUT publishes: EEE, ME, IPE, CSE, SWE, CEE, BTM, and the three-year BSc in Technical Education (TVE), where students also tick their specialization courses. Curricula change, so anyone on an older one can edit what is filled in.

## Rules it follows

The grade scale, the 85% attendance rule and the 10/30/30/30 marks split come from IUT's published curricula and Students' Guide; each source is linked on the IUT rules page in the app. IUT does not print how an attendance percentage becomes marks, so the tracker uses an even scale from 10 marks at 95% to 0 at 85%, which can be changed in Settings. The split for labs is a starting point: set it to what your teacher announces.

This is a student project, not an official IUT service. The official record is in the SIS.

## Privacy

Without an account, everything is stored in your own browser and nothing is sent to a server. Download a backup from Settings before clearing browser data or changing phones.

Signed in, a copy of your record is kept in Google's Firebase (Firestore, Mumbai). The [database rules](firestore.rules) let only your own account read it: not your CR, not your classmates. Whoever runs the project could reach it through the Firebase console. A section holds the routine, changed classes and dates, never anyone's attendance or marks. You can delete your account and its copy in Settings. A problem report holds what you wrote, your account's ID, the page and your browser's name; only the person who runs the project can read it.

## Development

Plain HTML, CSS and JavaScript modules, with no build step. The one library is Google's Firebase SDK, bundled in `vendor/` and downloaded only when a sign-in button is shown; `npm run vendor` rebuilds it. The web key in `src/cloud.js` is public by design: access is decided by `firestore.rules`.

```
npm start    # http://localhost:8080
npm test
npx firebase-tools deploy    # the site and the database rules
```

The site is served from Firebase Hosting. The old GitHub Pages address sends visitors there and carries their record along (`src/move.js`).

After a change, raise `VERSION` in `sw.js` so installed copies refresh.

## Licence

The code is under the [MIT licence](LICENSE); the bundled Firebase SDK is under Apache-2.0. The IUT name, crest and campus photographs belong to the Islamic University of Technology and are not covered by it. The typeface is [Hanken Grotesk](https://github.com/marcologous/hanken-grotesk), under the SIL Open Font License.
