# PinGPT

Pick pins from your Pinterest boards as references for image generation. PinGPT is a Next.js app
(App Router) and reads Pinterest through its official API v5.

| Path | Page |
|---|---|
| `/` | Homepage describing PinGPT |
| `/app` | The app: sign in, browse boards and pins, fill the tray |
| `/privacy` | Privacy policy (give this URL to Pinterest when registering the app) |
| `/terms` | Terms of service |

| Where | What |
|---|---|
| `app/(site)/` | Homepage, privacy policy and terms, with their shared header and footer |
| `app/(app)/app/` | The `/app` page, a client component |
| `app/api/`, `app/auth/` | Route handlers, thin wrappers over `lib/handlers.js` |
| `lib/` | Pinterest client, session and route logic, tray helpers |

## Run it

Needs Node.js 20.9 or newer.

```sh
npm install
npm run dev
```

This starts PinGPT on `http://localhost:3000`, bound to loopback only. Stop it with Ctrl-C. For a
production build, run `npm run build` then `npm start`. Run the tests with `npm test`.

To use another port, set it on the command line (`PORT=4000 npm run dev`); Next.js reads `PORT`
before it loads `.env`, so setting it there has no effect.

## Register the Pinterest app (once)

1. Sign in at <https://developers.pinterest.com/apps/> and choose **Connect app**. Pinterest asks
   for an app name, a description and a privacy policy URL, and reviews the app for **Trial**
   access before it can read boards and pins.
2. In the app's settings, add this **redirect URI** exactly:
   `http://localhost:3000/auth/callback`
   (if you change `PORT`, or set `PINTEREST_REDIRECT_URI`, register that URI instead).
3. Copy the **App ID** and **App secret key**.

## Configure

```sh
cp .env.example .env
```

Then set in `.env`:

| Variable | Value |
|---|---|
| `PINTEREST_APP_ID` | The app's App ID |
| `PINTEREST_APP_SECRET` | The app's App secret key |
| `PINTEREST_REDIRECT_URI` | Optional; defaults to `http://localhost:<PORT>/auth/callback` |
| `PORT` | Optional; defaults to `3000`. Used to build the default redirect URI, so set it in `.env` as well as on the command line |

`.env` is git-ignored. Never commit it. Pinterest access tokens live only in PinGPT's memory while
it runs, so restarting PinGPT signs you out.

## Use it

1. Choose **Sign in with Pinterest** and approve PinGPT on Pinterest. Any Pinterest account can
   sign in; PinGPT shows the boards of whichever account approved it.
2. Open a board to see its pins. Click a pin to add it to the tray at the bottom; click it again,
   or its thumbnail in the tray, to remove it. The tray keeps its pins as you move between boards
   and reload the page, and empties when you sign out.

## When Pinterest refuses access

PinGPT shows Pinterest's refusal in plain words instead of an empty board list. The common ones:

- **`PINNER_DATA_ACCESS_DENIED`**: Pinterest stops apps registered after 2026-09-14 from reading
  personal accounts. Convert the Pinterest account to a free business account in Pinterest's account
  settings, or sign in with a business account.
- **Access refused (403)**: the app is not yet approved for Trial access, or the sign-in did not
  grant the `boards:read` and `pins:read` scopes.
- **Rate limit (429)**: Trial apps have daily caps; wait and try again.
