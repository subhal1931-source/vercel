# Chatty — Next.js + Vercel

A self-contained chat app. **No accounts, no API keys, no database.** All chats and users are stored in your browser, so it deploys to Vercel with zero configuration.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000

## Push to GitHub

```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

## Deploy to Vercel

1. Go to https://vercel.com/new
2. Import your GitHub repository
3. Vercel auto-detects Next.js — keep all defaults
4. Click **Deploy**

That's it. Your app is live at `https://<your-project>.vercel.app`.

## How it works

- Sign up with any username — it's saved in your browser's local storage
- Create a chat and add other usernames as members
- Open the same URL in another browser/profile, sign in as one of those members, and you'll see the shared chat window — within the same browser, the two tabs sync automatically

> Note: because everything lives in `localStorage`, chats only sync between tabs/windows on the **same browser**. To enable real cross-device chat, plug in a database (Vercel KV, Supabase, etc.) and replace the storage helpers in `pages/index.tsx`.
