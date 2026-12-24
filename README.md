# IUT Academic Tracker

Attendance, marks and CGPA for students of the Islamic University of Technology, Gazipur.

**Open it: https://abeeryaseer24.github.io/iut-tracker/**

It runs in the browser on any phone or computer, needs no account, works offline after the first visit, and can be installed to the home screen.

## What it does

- **Attendance.** Mark each class present, late, absent or not held. Every course shows its percentage, how many classes you can still miss, and the best you can finish on. Hardware and software parts of a lab are counted apart and marked together.
- **Time off.** Pick the days you want to be away and see what they cost in each course.
- **Marks.** Enter quizzes, assignments and the mid, and see what each grade needs from the marks that are left.
- **CGPA.** Projected GPA and CGPA, past semesters, and the GPA needed to reach a target.
- **Dates.** The academic calendar, your weekly routine, quizzes and deadlines, with reminders you can put in your phone's calendar.
- **Sharing.** Send your section the course list and routine as a link. It never contains names, attendance or marks.

Course lists are built in for EEE, CSE, CEE, IPE and BTM. ME, SWE and TVE students add their own courses.

## Rules it follows

The grade scale, the 85% attendance rule and the 10/30/30/30 marks split come from IUT's published curricula and Students' Guide; each source is linked on the IUT rules page in the app. IUT does not print how an attendance percentage becomes marks, so the tracker uses an even scale from 10 marks at 95% to 0 at 85%, which can be changed in Settings. The split for labs is a starting point: set it to what your teacher announces.

This is a student project, not an official IUT service. The official record is in the SIS.

## Privacy

Everything is stored in your own browser. Nothing is sent to a server. Download a backup from Settings before clearing browser data or changing phones.

## Development

Plain HTML, CSS and JavaScript modules, with no build step and no dependencies.

```
npm start    # http://localhost:8080
npm test
```

After a change, raise `VERSION` in `sw.js` so installed copies refresh.

## Licence

The code is under the [MIT licence](LICENSE). The IUT name, crest and campus photographs belong to the Islamic University of Technology and are not covered by it. The typeface is [Hanken Grotesk](https://github.com/marcologous/hanken-grotesk), under the SIL Open Font License.
