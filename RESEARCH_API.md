## Research API deployment

The API is hosted separately from the GitHub Pages frontend on Render. Configure these secrets in the Render Web Service Environment settings (never in GitHub or frontend variables): `TAVILY_API_KEY` and `OPENAI_API_KEY`. Optional settings are `FRONTEND_ORIGIN` and `OPENAI_MODEL`.

The frontend API client is `src/research.ts`; it uses `https://market-research-agent-lbs5.onrender.com` by default, or `VITE_RESEARCH_API_URL` if set during the Vite build. The Render health endpoint is `/health`.
