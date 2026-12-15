# Deliver a Rails app on Vercel and Neon

Each delivered app has its own Git repository, Vercel project, and PostgreSQL database. Use Node.js 24. Scaffolding installs the published Rails packages from npm.

## Scaffold and push

From an empty directory outside this repository:

```sh
npm create next-app@latest rails-demo -- --example https://github.com/imriShCodeArt/barber-shop/tree/main/template --use-npm --yes
cd rails-demo
```

Push the generated Git repository to a new GitHub repository, including `package-lock.json`. `create-next-app` uses the branch `master`. Rename it to `main` before the first push: Vercel deploys production from `main`, and a `master` push becomes a preview without the production database. For example, with the authenticated GitHub CLI:

```sh
git branch -m master main
gh repo create rails-demo --private --source=. --remote=origin --push
```

## Deploy and set up the owner

1. Create a fresh [Neon project](https://neon.com/docs/get-started-with-neon/signing-up). In the Connect dialog, copy the pooled PostgreSQL connection string for the production database.
2. [Import the GitHub repository into Vercel](https://vercel.com/docs/git/vercel-for-github). Keep the Next.js preset, use the app root as the root directory, select Node.js 24.x, and set the build command to `npm run build`. Set `DATABASE_URL` to the Neon connection string in **Production** before deploying. Only configure previews if they have a separate database: `npm run build` applies both sets of PostgreSQL migrations.
3. Wait for the production deployment. In the local copy of the delivered app, set `DATABASE_URL` to the same Neon connection string in your environment or in a gitignored `.env` file.
4. Copy `setup.example.json` to `setup.local.json` and fill it in. Run the command with your actual production origin:

   ```sh
   npm run db:setup -- setup.local.json https://rails-demo.example.com
   ```

5. Open the printed link privately, set a password, and sign in. The owner manages the business at `/staff/settings` and grants staff access at `/staff/access`. The link expires after 24 hours and can be used once. If it is lost before the owner sets a password, rotate it from the same database with:

   ```sh
   npm run db:setup -- --reissue-owner-link https://rails-demo.example.com
   ```

The setup file needs the business name, IANA time zone, ISO currency code, and owner email. The default booking policy is 15-minute slots and a 30-day window. Prices use minor units (for example `2500` for GBP 25.00). Staff can reference services by the keys in the file; hours use local `HH:MM` and ISO weekdays (Monday = 1). The owner starts nonbookable; make that staff entry bookable in settings if needed. If you skip services or hours, add them in settings before accepting bookings.

Setup writes only to an empty database. A failure rolls back the account and booking setup together. After a successful run the app never reads the setup file again. Do not commit the database connection string, local setup file, or password link.

## UI template choice

The scaffold command above creates one app that contains Solo Practice, Team Studio and Front Desk. Database setup and owner activation stay the same, so an unattended install still works. The Next.js CLI uses the supplied example and accepts defaults with `--yes`. [Next.js CLI reference](https://nextjs.org/docs/app/api-reference/cli/create-next-app)

On the owner's first sign-in after activation, preview the three layouts and choose the closest match. The website then opens with that presentation and the business's configured data. Team Studio adds a provider entry point beside the service list. Both reach the same booking review, and the staff day can be filtered to one provider. Example names in the preview are not saved. The owner can change the choice later under staff settings, at Layout. A business that never chooses keeps the original website and staff schedule. Include the selection step when timing a fresh deployment to the first confirmed booking.

## Time a fresh deployment

With hosting and database accounts already created, start the timer before scaffolding. Follow the steps above on a fresh database and complete a test booking using made-up data at the production URL. Record the repository, URL, elapsed time and booking outcome in the relevant delivery issue. The target is under 10 minutes. See the [recorded Phase 5 result](https://github.com/imriShCodeArt/barber-shop/blob/635b4ba6306fbaff83423727cd1e155893eac904/ROADMAP.md#phase-5-delivery).

## Review the default app before branding

For the [Phase 6 review](https://github.com/imriShCodeArt/barber-shop/pull/111), keep the generated app unchanged after setup. Start at the homepage, browse the configured services and enter booking through the visible website navigation; do not begin from a hidden route. The timer stops at the first booking. Use the [experience checks](UI_SPEC.md#acceptance-checks) to walk through customer self-service, a staff shift and owner settings on phone and desktop. Record the package versions, any places where guidance was needed and the result of each task. Use only made-up data and omit private links from evidence.

Then follow the [template guide](template/README.md#customize-the-experience) to test branding and replacement separately. Verify that a theme-only change reaches both customer and staff screens. Override component text and substitute one component without editing package source. Repeat the affected workflows. This review is separate from the [two live client deliveries](https://github.com/imriShCodeArt/barber-shop/blob/635b4ba6306fbaff83423727cd1e155893eac904/ROADMAP.md#phase-7-first-delivered-apps).

## Publish and verify an upgrade

Use an npm account with publishing access to `@clearweb`. A personal npm account can own the scope; a separate organization is not required. From a checked-out release of this repository, run `npm ci` and the [documented checks](CONTRIBUTING.md#development-commands). With the local PostgreSQL test server running, `npm run test:delivery` packs the packages, installs them into a temporary copy of the app outside the workspace, and checks that it builds against an empty database. It does not publish to npm.

Add `-- --browser` to install Playwright Chromium, activate the owner, and run a test booking in the temporary app.

Publish the initial versions in dependency order:

```sh
npm publish --access public -w @clearweb/rails
npm publish --access public -w @clearweb/rails-postgres
npm publish --access public -w @clearweb/rails-ui
```

For the upgrade check, publish a released, backward-compatible fix for one package. In the already deployed app install just that version (example version below):

```sh
npm install --save-exact @clearweb/rails-ui@0.1.1
```

Check that only `package.json` and `package-lock.json` changed. Commit and push those two files to redeploy. Verify the fix at the same live URL and check that existing data, the theme, and booking still work. Any new migrations run during the build; the app's pages, sign-in, and styles stay untouched. Do not rerun `create-next-app` or `db:setup`.
