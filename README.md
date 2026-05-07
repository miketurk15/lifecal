# Life.Cal Newsletter

This project is a static AWS-hosted website with a Supabase-backed newsletter signup flow and a small admin dashboard.

## What was added

- A custom signup form on `subscription.html`
- Supabase client configuration in `js/supabase-config.js`
- Frontend signup logic in `js/signup-form.js`
- An admin dashboard in `admin.html`
- Admin login, search, refresh, and CSV export in `js/admin-dashboard.js`
- A cleaned site-wide stylesheet in `css/site.css`
- A database schema and row-level security policies in `supabase/schema.sql`

## Supabase setup

1. Create a Supabase project.
2. In the Supabase SQL editor, run the SQL in `supabase/schema.sql`.
3. In Supabase Authentication, create your own admin user with email and password.
4. Open `js/supabase-config.js`.
5. Replace `YOUR_SUPABASE_URL` with your project URL.
6. Replace `YOUR_SUPABASE_ANON_KEY` with your anon public key.

## How the site works

- Public visitors can submit the signup form.
- Each subscriber record gets a generated UUID in `public_id`.
- Email addresses are unique in the database.
- The admin page uses Supabase Auth.
- Authenticated admins can view subscribers and export CSV data.

## Cleanup notes

- The old Webflow-generated stylesheet and runtime were removed.
- Asset filenames were renamed to descriptive names.
- `index.html`, `401.html`, and `404.html` were intentionally kept because those filenames are meaningful for static hosting.

## Recommended next build step

Once signup storage is working, the next phase is to add weekly email delivery. The clean options are:

- Supabase Edge Functions plus a mail provider like Resend, Postmark, or SendGrid
- AWS Lambda plus a mail provider if you want more AWS-centric scheduling

## GitHub workflow I recommend

Your current project is nested inside a larger git repository rooted at `/Users/miketurkowski/Desktop`, which is too broad for clean version control.

Use this workflow:

1. Create a new GitHub repository for this site.
2. Reinitialize git inside this project folder only.
3. Connect the new remote.
4. Commit and push from this folder going forward.

Example commands:

```bash
cd /Users/miketurkowski/Desktop/Coding/Life_Cal_Redone
rm -rf .git
git init
git branch -M main
git add .
git commit -m "Initial Supabase signup implementation"
git remote add origin YOUR_GITHUB_REPO_URL
git push -u origin main
```

Do not run `rm -rf .git` unless you confirm you want this folder detached from the Desktop-level repository.
