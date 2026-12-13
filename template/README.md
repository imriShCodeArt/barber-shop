# Rails app

This app was built from the [Rails template](https://github.com/imriShCodeArt/barber-shop) by [Clear Web IL](https://github.com/Clear-Web-IL).

Use the [delivery guide](https://github.com/imriShCodeArt/barber-shop/blob/main/DELIVERY.md) to deploy on Vercel and Neon, initialize the first owner, and upgrade the installed Rails packages.

For local development, set `DATABASE_URL` in the environment or a gitignored `.env` file, then run `npm run db:migrate` and `npm run dev`. For a new database, copy `setup.example.json` to `setup.local.json` and run:

```sh
npm run db:setup -- setup.local.json http://localhost:3000
```

Open the one-time link privately to set the owner password. Keep the setup file, database URL, and link out of Git.

The original template is available under the [Apache License 2.0](https://github.com/imriShCodeArt/barber-shop/blob/main/LICENSE).
