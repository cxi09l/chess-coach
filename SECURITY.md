# Security

## Report a problem

Do not open a public issue for a security problem.

Send a private report through GitHub: open the [Security tab](https://github.com/sadiq2697/chess-coach/security/advisories/new) and select **Report a vulnerability**. Only the maintainers can read it.

Include these items:

- What the problem is and what an attacker can do with it.
- The steps to reproduce it.
- The page or the API route.

You can expect a first answer in about one week.

## Scope

The analysis runs in the browser. The only server part is the ideas page (`server/`, `functions/`). Examples of security problems:

- Someone can post, approve or delete ideas without the right to do so.
- Someone can go around the post limit or the vote limit in a way that the code does not expect.
- A posted idea can run code in another visitor's browser.
- A secret is visible in the repo or on the site.

Please do not test with many requests against the live site. Run the project on your own computer for that.
