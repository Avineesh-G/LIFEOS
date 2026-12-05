# LifeOS Automated Monthly Analytics Email & PDF Setup Guide

This pipeline automatically compiles each Google-authenticated user's previous calendar month of **Gym, Nutrition, Diet, To-Do Lists, Laundry, and Next-Month Recommendations** into `{Username} ({Month} analytics).pdf` and delivers it to their Gmail inbox on the **1st of each month at 09:00 AM IST**.

---

## Option 1: Send Directly From Your Gmail Account (Recommended / Zero Custom Domain Needed)

Sending directly through Google's authenticated SMTP servers (`smtp.gmail.com`) uses Google's own SPF and DKIM signatures for `@gmail.com` automatically.

### Step 1: Turn on 2-Step Verification & Create a Gmail App Password
1. Open your Google Account settings: `https://myaccount.google.com/security`
2. Under **How you sign in to Google**, ensure **2-Step Verification** is turned **On**.
3. Visit **App passwords**: `https://myaccount.google.com/apppasswords` (or search "App passwords" in the Google Account search bar).
4. Enter an app name such as `LifeOS Monthly Reports` and select **Create**.
5. Google displays a **16-character password** (for example, `abcd efgh ijkl mnop`). Copy it safely.

### Step 2: Add GitHub Repository Secrets
Open your repository on GitHub -> **Settings** -> **Secrets and variables** -> **Actions** -> **New repository secret**, and add:

| Secret Name | Value to Enter |
| :--- | :--- |
| `GMAIL_USER` | Your sender Gmail address (for example, `avineeshgujjeti2006@gmail.com`) |
| `GMAIL_APP_PASSWORD` | The 16-character Gmail App Password from Step 1 |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Full JSON credentials from Firebase Console -> Project Settings -> Service Accounts -> Generate New Private Key |
| `REPORT_UNSUBSCRIBE_SECRET` | Any random 32+ character string (used to sign one-click unsubscribe links) |
| `REPORT_FROM_EMAIL` | Optional: `LifeOS Reports <yourgmail@gmail.com>` (defaults automatically to `GMAIL_USER` if omitted) |
| `REPORT_REPLY_TO` | Optional: defaults automatically to `GMAIL_USER` |

Also add `FIREBASE_SERVICE_ACCOUNT_JSON` and `REPORT_UNSUBSCRIBE_SECRET` to **Vercel -> Project Settings -> Environment Variables** so the `/api/unsubscribe` preference endpoint updates Firestore when clicked.

---

## Option 2: Custom Domain via Resend (Optional Upgrade for High Volume)

Gmail App Password allows roughly 500 emails per day, which covers personal and small-user deployments cleanly. If you later upgrade to a custom domain (`mail.yourdomain.com`):
1. Verify your subdomain SPF (`TXT`), DKIM (`TXT`), and DMARC (`v=DMARC1; p=quarantine; adkim=s; aspf=s;`) in Resend.
2. Add `RESEND_API_KEY` and `REPORT_FROM_EMAIL` (`LifeOS Reports <reports@mail.yourdomain.com>`) to GitHub Secrets and remove `GMAIL_USER` / `GMAIL_APP_PASSWORD` (or leave Resend configured as fallback).

---

## Verification & Dry-Run Testing

Run locally to verify analytics math, strict tenant isolation, deliverability rules, and zero-overflow PDF rendering:
```powershell
npm run test:monthly-analytics
npm run test:monthly-pdf
```

Or trigger the GitHub Action manually in **Actions -> Monthly Analytics Email & PDF Dispatch -> Run workflow** with `dry_run: true` to test end-to-end without sending emails.
