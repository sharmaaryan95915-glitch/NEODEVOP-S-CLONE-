# Install the Pay&Serve CRM on your BigRock WordPress site

The CRM is a WordPress plugin: `payandserve-crm.zip`. Staff use it at `yourdomain.com/crm`. You manage the CRM's logo, colours and texts, and your public website, from WordPress (wp-admin).

## What you need

- A BigRock **Linux** hosting plan (cPanel) with **WordPress** installed.
  - No WordPress yet: in cPanel, open **Softaculous Apps Installer › WordPress › Install**. Pick your domain, choose `https://`, and leave the directory empty.
- **PHP 7.4 or newer.** 8.1 or later is better. Set it in cPanel under **Select PHP Version**.
- **SSL (https)** switched on: cPanel › **SSL/TLS Status** › **Run AutoSSL**. Passwords must never travel over plain http.

## 1. Upload the plugin

1. Sign in to WordPress: `yourdomain.com/wp-admin`.
2. Go to **Plugins › Add New Plugin › Upload Plugin**.
3. Choose `payandserve-crm.zip` and click **Install Now**, then **Activate**.

The plugin creates its own tables in your WordPress database. It needs no other setup.

## 2. Turn on clean web addresses

Go to **Settings › Permalinks**, choose **Post name**, and click **Save Changes**. The CRM then lives at `yourdomain.com/crm`.

If you skip this step it still works, at `yourdomain.com/?psc_route=login`.

## 3. Create your CRM Admin account

1. In wp-admin, open **Pay&Serve CRM › CRM Admins**.
2. Enter your name, your mobile number and a password (at least 8 characters, with letters and a number).
3. Click **Create CRM Admin**.
4. Open `yourdomain.com/crm`, sign in with that mobile number and password, and add your Sales Managers, Telecallers and teams.

From then on, only CRM Admins add people. Nobody can sign up on their own.

## 4. Make it yours

In wp-admin, open **Pay&Serve CRM › Customize**. Everything you save there is live at once.

- **Brand:**
  - company name and app name;
  - logo;
  - sign-in picture;
  - three colours: main, accent and dark.
- **Texts:**
  - sign-in page headline, sub-text, hint and small print;
  - forgot-password message;
  - dashboard titles for each role.
- **Customer stages:**
  - rename, recolour, reorder, add, or switch them off;
  - choose which stages need a follow-up date and which are closed.
- **Districts:** a suggestion list shown while staff type a customer's district.

Edit your public website as usual under **Pages**, **Appearance** and **Media**. To add a staff sign-in link to your site menu:

1. Go to **Appearance › Menus**, or the Site Editor's Navigation.
2. Add a **Custom Link** to `https://yourdomain.com/crm/login`, labelled **Staff login**.

## 5. Install the website theme (optional)

`payandserve-theme.zip` gives your public website the same blue, cyan and white look as the CRM, with a Staff login button that opens the CRM.

1. In wp-admin go to **Appearance › Themes › Add New Theme › Upload Theme**.
2. Choose `payandserve-theme.zip`, click **Install Now**, then **Activate**. Your home page now shows the Pay&Serve sections and logo.
3. Go to **Appearance › Editor** to change anything by clicking on it:
   - **Pages and Templates:** open the home page and click any text, picture or button to change it. Click **+** to add a section, or browse **Patterns › Pay&Serve** for ready-made ones: hero, services, how it works, call to action, contact.
   - **Pictures:** click the hero picture › **Replace** › upload your own photo.
   - **Logo:** click the logo in the header › **Replace**.
   - **Styles** (the half-filled circle icon, top right): change colours, fonts, sizes and spacing for the whole site.
   - **Navigation:** change the menu links.
4. Click **Save** (top right). Changes are live at once.

Replace the contact details ("Your phone number", "Your email address", "Your office address") with your real ones before you share the site.

## How it keeps data safe

- **Passwords** are stored only as WordPress password hashes. The password itself is never saved.
- **Every page and every change checks the signed-in person's role on the server:**
  - Telecallers see only their own customers.
  - Sales Managers see their own and their team's customers.
  - Admins see everything.
- **Forms carry security tokens**, so another website cannot submit them for a signed-in person.
- **Lockout:** after 5 wrong passwords an account is locked for 15 minutes. An Admin can unlock it by setting a new password.
- **Deactivating** someone signs them out everywhere at once.
- **CRM staff are kept out of wp-admin.** The WordPress toolbar is hidden for them.
- **Activity log:** every sign-in and change is recorded. The CRM never edits or deletes log entries. Only someone with direct database access, such as through phpMyAdmin, could change it.

## Backups

Your CRM data is in the WordPress database. In cPanel, use **JetBackup** (if your plan has it) or **Backup › Download a MySQL Database Backup** regularly, for example once a week.

## Moving from the old site

The old CRM on Vercel (with its Neon database) keeps running until you are ready. It held only your Admin account and one Telecaller, so re-create them on the new site:

- your Admin account in step 3;
- the Telecaller from inside the CRM.

When everyone uses the new site, the Vercel project can be deleted.

## Troubleshooting

| What you see | What to do |
| --- | --- |
| `/crm` shows "Page not found" | Settings › Permalinks › Save Changes (this refreshes the addresses). |
| "This form expired" | The page was open a long time. Reload it and try again. |
| Pictures do not upload in Customize | Media › Add New, check the upload size limit; raise it in cPanel › Select PHP Version › Options (`upload_max_filesize`). |
| A staff member is locked out | Admin opens their employee page and uses **Set a new password**. |
