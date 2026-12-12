# FinanceHub daily news: setup

How it works: every morning a Claude scheduled routine runs `bot/ROUTINE.md`. It collects stories (`bot/collect.mjs`), checks the facts, writes 3 to 5 stories in English and Turkish, and runs `bot/publish.mjs`. The publisher's safety checks decide what goes live and what waits in Drafts. You manage everything at **financehub.company/admin/news/**.

## 1. Firebase (about 5 minutes)

1. **Rules:** in Firebase Console, go to Firestore Database > Rules and paste the contents of `docs/firestore-news-rules.txt` inside your existing `match /databases/{database}/documents { … }` block. Click **Publish**.
2. **Robot account:** go to Authentication > Users > Add user. Give it an email such as `newsbot@financehub.company` and a long random password. Copy the new user's **UID**.
3. **Make it an admin:** go to Firestore > `admins` collection > Add document. Use the robot's UID as the document ID and add any field, for example `role: "newsbot"`.

## 2. Website upload (GoDaddy cPanel)

Upload the website files as usual. Do **not** upload `bot/`, `scripts/`, `docs/` or `.git/`. The `.htaccess` file blocks them anyway in case they are uploaded by mistake. Make sure `.htaccess` itself is uploaded: cPanel's File Manager hides dot-files unless you turn on "Show hidden files".

## 3. GitHub (the routine reads the code from here)

1. Create a **private** repository, for example `financehub`.
2. Push this folder to it, or let Claude do it once you've given it the repository URL.
3. On claude.ai, connect GitHub (Settings > Connectors or Code) so routines can read the repository.

## 4. Cloud environment and routine

1. At claude.ai/code, create a **cloud** environment, not a bridge to your PC, so the job runs even when your computer is off.
   - **Network access:** Full, or an allowlist covering the feeds in `bot/sources.json`, `firestore.googleapis.com`, `identitytoolkit.googleapis.com` and the sites it fact-checks.
   - **Environment variables:** `FH_BOT_EMAIL` and `FH_BOT_PASSWORD`, the robot account from step 1. Only you enter these. Never paste the password into a chat.
2. Then Claude creates the routine: a daily time, the repository, and the prompt "Follow bot/ROUTINE.md".

## Daily use

- **Published** stories are live. Use the admin page to edit, hide or delete them.
- **Drafts** failed a check. Their reasons show in red. Fix and publish, or delete.
- **Hidden** stories are off the site but kept.

To test the publisher without writing anything, run `node bot/publish.mjs --dry-run` after `node bot/collect.mjs`.
