# GameMela website

React + Vite + Tailwind front end for GameMela. The API/WebSocket server is a separate repo
(`gamemela-backend`) hosted on Render.

```
npm ci
npm run dev          # http://localhost:5173, proxies /api and /socket.io to http://localhost:4000
npm test
npm run build        # outputs client/dist
```

`shared/` holds the game rules and types. It is also copied into the backend repo, so change it in
both places (or the games will disagree about the rules).

## Deploy on Netlify

1. Push this repo to GitHub, then Netlify > Add new site > Import from Git (uses `netlify.toml`).
2. Add the environment variable `VITE_API_BASE_URL` = your Render API URL (https, no trailing slash).
   It is baked in at build time, so redeploy after changing it.
3. Put the Netlify URL into `CLIENT_ORIGIN` on the Render service.
