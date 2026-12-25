# Contributing

Corrections to course lists, dates and rules are the most useful thing you can send, and you do not need to write code for that: open an issue and link the IUT page or PDF that shows it.

## Changing the code

1. Fork the repository and make a branch.
2. Run `npm start` and open http://localhost:8080. There is no build step and nothing to install.
3. Make the change, and add a test in `test/` if it affects a calculation, a course list or how records are saved.
4. Run `npm test`. If you changed `PRIVACY.md` or `TERMS.md`, run `npm run pages` first to rebuild their web pages.
5. Open a pull request that says what changed and why. Add a screenshot if it changes a page.

## What to keep in mind

- The tracker is first a personal record. It has to work fully without an account, without a section and without internet.
- Never lose or overwrite a student's record. Old saved records must still open.
- Do not guess: if IUT has not published a rule, say so on the page and let the student change it.
- It is used mostly on phones. Check a small screen, dark mode and the keyboard.
- Do not put real students' names, marks or account details in code, tests, issues or screenshots.

By sending a change you agree to publish it under the [MIT licence](LICENSE). Please also follow the [code of conduct](CODE_OF_CONDUCT.md).
