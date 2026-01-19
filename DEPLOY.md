# Deployment Guide

You requested a Vercel deployment, but this project uses **Socket.IO** (WebSockets) which requires a **persistent long-running server**.

> ⚠️ **Vercel Limitation**: Vercel is designed for serverless functions that shut down after 10-60 seconds. It does **not** support traditional Socket.IO servers natively. Using Vercel would break the real-time collaboration features.

## Recommended Solution: Render.com (or Railway)
We recommend **Render** because it has a generous free tier that supports Node.js + WebSockets out of the box.

### Option 1: Render (Free & Easy)
1.  Push your code to GitHub (already done!).
2.  Go to [dashboard.render.com](https://dashboard.render.com/).
3.  Click **New +** -> **Web Service**.
4.  Connect your GitHub repo (`collaborative-canvas`).
5.  Settings:
    *   **Runtime**: Node
    *   **Build Command**: `npm install`
    *   **Start Command**: `npm start`
6.  Click **Create Web Service**.

### Option 2: Railway.app (Robust)
1.  Go to [railway.app](https://railway.app/).
2.  Start a New Project -> Deploy from GitHub.
3.  Select your repo.
4.  Railway detects Node.js automatically and deploys it.

## If you MUST use Vercel...
You would need to split your application:
1.  **Frontend**: Deploy `client/` to Vercel (static hosting).
2.  **Backend**: Deploy `server/` to Render/Railway/Heroku.
3.  Update `client/websocket.js` to point to the external backend URL instead of `window.location.host`.
