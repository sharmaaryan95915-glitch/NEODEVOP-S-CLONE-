# Hosting on BigRock (cPanel shared hosting)

The CRM is a Node.js app. It runs on cPanel hosting that has **Setup Node.js App**.
You upload a ready-made package, so nothing is built on the hosting server.

The data stays in the Neon database. Render and BigRock can run at the same time and show the same data.

## Before you start: check your plan

1. Sign in to BigRock, open your hosting and click **Manage**, then open **cPanel**.
2. In cPanel, search for **Setup Node.js App**.
   - If it isn't there, this plan can't run the CRM. Ask BigRock support to enable Node.js, or move to a plan that has it.
3. When you create the app, the Node.js version list must offer **20** or newer (22 is best).
   - If it only goes up to 18 or lower, ask BigRock support for a newer version.
4. Turn on SSL for the domain: in cPanel, open **SSL/TLS Status** and run **AutoSSL**.
   - Sign-in only works over `https://`.

## 1. Get the package

Run this on a computer with the code:

```bash
npm ci
```

```bash
npm run package:cpanel
```

This makes `dist/ldp-crm-cpanel.zip`. It contains no passwords or database details.

## 2. Create the Node.js app

In cPanel, open **Setup Node.js App** and click **Create application**:

| Setting | Value |
| --- | --- |
| Node.js version | 22 (or the newest offered, at least 20) |
| Application mode | Production |
| Application root | `ldp-crm` |
| Application URL | your domain or subdomain, for example `crm.yourdomain.com` |
| Application startup file | `server.js` |

Under **Environment variables**, add:

| Name | Value |
| --- | --- |
| `DATABASE_URL` | the Neon connection string (the same one Render uses) |
| `NODE_ENV` | `production` |

Click **Create**.

## 3. Upload the package

1. Open **File Manager** and go into the `ldp-crm` folder.
   - Delete the sample `app.js` cPanel created there, if any.
2. Click **Upload** and choose `ldp-crm-cpanel.zip`.
3. Right-click the zip, choose **Extract**, then delete the zip.
   - `server.js` must sit directly inside `ldp-crm`.
4. Back in **Setup Node.js App**, click **Restart** on the app.
   - Do not click **Run NPM Install**: everything the app needs is already in the package.

Open `https://your-domain/login` and sign in with the Admin account.

## If it doesn't work

- **The site shows an error, or sign-in hangs.**
  Shared hosting often blocks outgoing connections to databases on port 5432. Ask BigRock support:
  > Please allow outgoing TCP connections on port 5432 to `*.neon.tech` for my Node.js app.
- **"Incomplete response" or a 503 page.**
  Check that the startup file is `server.js` and the Node.js version is 20 or newer, then click **Restart**.
- **Sign-in seems to work but you land on the login page again.**
  The site is on `http://`. Turn on SSL (step "Before you start", item 4) and use `https://`.
- **Error details.** In File Manager, look in `ldp-crm/stderr.log`.

## Updating to a new version

1. Run `npm run package:cpanel` again.
2. Upload the new zip to `ldp-crm` and extract it, replacing the old files.
3. Click **Restart**.
