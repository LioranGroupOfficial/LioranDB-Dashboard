# Production Docker deployment

This application is packaged as a Next.js standalone server. The image is
targeted at `linux/amd64`, runs as the unprivileged `nextjs` user, and listens
on port `3000`.

## Build

`NEXT_PUBLIC_API_URL` is a build-time public value. It is embedded into the
browser bundle by Next.js, so supply the production API origin when building
the image:

```bash
docker buildx build \
  --platform linux/amd64 \
  --build-arg NEXT_PUBLIC_API_URL=https://api.liorandb.com \
  -t liorandb/dashboard:nextjs \
  --load \
  .
```

The Docker build does not copy `.env` files. Runtime-only secrets and other
server configuration should be supplied through the deployment platform, not
baked into this image. The external NestJS API remains the authentication and
session authority; the frontend continues to use credentialed cookies and
CSRF protection.

## Run

```bash
docker run --rm \
  --name liorandb-dashboard \
  -p 3000:3000 \
  -e APP_URL=https://app.liorandb.com \
  liorandb/dashboard:nextjs
```

The image has a health check against `/manifest.webmanifest`:

```bash
docker inspect --format='{{json .State.Health}}' liorandb-dashboard
curl --fail http://127.0.0.1:3000/manifest.webmanifest
```

Put TLS termination, the `app.liorandb.com` host, and any required proxy
headers in the production reverse proxy. The browser must be able to reach
`https://api.liorandb.com` for authentication, session cookies, and CSRF
requests to work.

## Push

Authenticate to the registry, then push the locally loaded image:

```bash
docker login
docker push liorandb/dashboard:nextjs
```

For a direct multi-platform-registry upload, omit `--load` and use:

```bash
docker buildx build \
  --platform linux/amd64 \
  --build-arg NEXT_PUBLIC_API_URL=https://api.liorandb.com \
  -t liorandb/dashboard:nextjs \
  --push \
  .
```

## Deploy

Deploy `liorandb/dashboard:nextjs` with container port `3000`, health checks
enabled, and the required server-side environment variables from the
deployment secret store. Do not mount or copy `.env.local`, `.env.production`,
`.env.vps`, or any other secret environment file into the container.

The public API URL is intentionally frozen at build time by Next.js. Rebuild
the image with a different `NEXT_PUBLIC_API_URL` for another environment;
changing only the runtime environment variable will not update browser code.
