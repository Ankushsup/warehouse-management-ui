# Warehouse Management

A responsive 5×5 warehouse map with live stock updates, pallet loading and unloading, shuttle status, a seven-day occupancy dashboard and account administration.

[UI repository](https://github.com/Ankushsup/warehouse-management-ui) · [API repository](https://github.com/Ankushsup/warehouse-management-api) · [API setup](https://github.com/Ankushsup/warehouse-management-api/blob/main/README.md) · [Design](DESIGN.md) · [AI usage](AI_USAGE.md)

## Local setup

Use Node.js 22.12+ and Python 3.13. The verification environment used Node.js 22.22.1 and Python 3.13.12. The API uses SQLite locally and PostgreSQL for hosting.

1. Clone both repositories into separate directories. In the API repository, create and activate a Python virtual environment, run `python -m pip install -r requirements.txt` and copy `.env.example` to `.env`. Fill in disposable passwords for the three local usernames and export the environment using `set -a; source .env; set +a`.
2. Run `python manage.py migrate --noinput`, `python manage.py seed_demo` and `python manage.py runserver 127.0.0.1:8000 --noreload` in the API repository.
3. In the UI repository, run `npm install`, then `npm start`. Open [local login](http://127.0.0.1:5173/login).

| Environment variable | Purpose |
| --- | --- |
| `SQLITE_PATH` | API database file, defaults to `db.sqlite3` in the API repository |
| `HOST`, `PORT` | Vite bind address and port, default to `127.0.0.1` and `5173` |
| `VITE_API_BASE_URL` | Frontend API origin, with `REACT_APP_API_BASE_URL` and `API_BASE_URL` as fallbacks |
| `API_BASE_URL` | Running API origin for Playwright, defaults to `http://127.0.0.1:8000` |
| `UI_BASE_URL` / `BASE_URL` | Running UI origin for Playwright, defaults to `http://127.0.0.1:5173` |
| `PLAYWRIGHT_JSON_OUTPUT_FILE` | Full JSON result file, defaults to `test-results/playwright.json` |
| `CORS_ALLOWED_ORIGINS` | Exact allowed UI origins on the API |
| `EVAL_ADMIN_USERNAME`, `EVAL_ADMIN_PASSWORD` | Local admin seed and Playwright login |
| `EVAL_AUDITOR_USERNAME`, `EVAL_AUDITOR_PASSWORD` | Local auditor seed and Playwright login |
| `EVAL_TECHNICIAN_USERNAME`, `EVAL_TECHNICIAN_PASSWORD` | Local technician seed and Playwright login |

## Playwright

With both services running, export the same six local `EVAL_*` values into the test shell. Set the test origins if using custom ports. Use a dedicated evaluation database. The suite writes temporary stock and creates one uniquely named user that it leaves disabled.

```sh
npx playwright install chromium
npm test
```

The suite runs noninteractively on Chromium and uses the real browser, API and database. It covers technician stock changes observed by an auditor session within five seconds, the mobile dashboard and shuttle, admin account management, backend access enforcement, invalid and duplicate stock, competing writes, and a stale unload.

| Environment on December 1, 2026 | Passed | Failed | Flaky | Skipped |
| --- | ---: | ---: | ---: | ---: |
| Vite, Django development server, SQLite | 4 | 0 | 0 | 0 |
| Vite production build, Gunicorn, local PostgreSQL 18.3 | 4 | 0 | 0 | 0 |

The first SQLite run reported one pass and three launch errors because the browser revision was missing. Installing the matching Chromium revision resolved the setup failure. The first PostgreSQL run reported three passes and one account-test failure from Django’s password similarity check. Switching the test’s generated passwords from UUIDs to base64url strings resolved the test fixture issue.
The JSON reporter includes passing and failing cases. Set `PLAYWRIGHT_JSON_OUTPUT_FILE` to retain a report outside the repository.

## Hosted demo

[Hosted UI](https://warehouse-management-ui-9ep4.onrender.com/) · [Browser login](https://warehouse-management-ui-9ep4.onrender.com/login) · [Hosted API](https://warehouse-management-api-rfmc.onrender.com/) · [API health](https://warehouse-management-api-rfmc.onrender.com/health/)

Hosted demo usernames are `demo_admin`, `demo_auditor` and `demo_technician`. Share the distinct passwords through the assessment form only.

The two Render Blueprints configure the UI static site and the API with persistent PostgreSQL. Create or import the API Blueprint, set its demo passwords and note the API origin. Import the UI Blueprint with that origin as `VITE_API_BASE_URL`, then set the actual UI origin as `CORS_ALLOWED_ORIGINS` on the API and redeploy it. The static site rewrites deep links such as `/login` to the SPA. Use `/health/` to verify the API. [API deployment instructions](https://github.com/Ankushsup/warehouse-management-api/blob/main/README.md#hosting)

On December 1, 2026, the hosted API returned healthy status over HTTPS. The API accepted CORS preflights for login and authenticated map requests from the deployed UI. An unrelated origin received no allow-origin header. All three demo accounts signed in successfully through the hosted UI in Chromium and received the expected role, map and controls. Render's free API can have a cold start. The free PostgreSQL database is scheduled to expire December 31, 2026. The app uses one-hour login sessions, one shuttle, and UTC daily occupancy. The history before initial demo setup is synthetic. [Render free-tier limits](https://render.com/docs/free)
