# Changelog

## [0.1.3](https://github.com/cychengming/jade-jewelry-store/compare/v0.1.2...v0.1.3) (2026-12-27)


### Bug Fixes

* **backend:** remove extra AppProperties constructor breaking Spring Boot startup ([d5e3edf](https://github.com/cychengming/jade-jewelry-store/commit/d5e3edf4e34f7b66bfeb4aa26bf8001d7b916062))
* **backend:** remove extra AppProperties constructor breaking Spring Boot startup ([5e551b2](https://github.com/cychengming/jade-jewelry-store/commit/5e551b2458ac20795a918ff09b8efe78ebd1de79))

## [0.1.2](https://github.com/cychengming/jade-jewelry-store/compare/v0.1.1...v0.1.2) (2026-12-25)


### Features

* **media:** integrate Cloudflare R2 SigV4 uploads, Stream direct uploads, webhooks, and HLS playback ([88cdf65](https://github.com/cychengming/jade-jewelry-store/commit/88cdf652c8c18b0a9786b4ca5b078dba28c6c7d8))
* **media:** integrate Cloudflare R2 SigV4 uploads, Stream direct uploads, webhooks, and HLS playback ([a5993e9](https://github.com/cychengming/jade-jewelry-store/commit/a5993e921b109c205ea1ce72f281bffa91fb1570))
* **ops:** add cloud-native email outbox, DB rate limiter, maintenance endpoint, and Airwallex compatibility ([0a10b37](https://github.com/cychengming/jade-jewelry-store/commit/0a10b37ac51c78102d451629ce5621d4c9f19769))
* **ops:** add email outbox, DB rate limiter, Cloud Scheduler maintenance endpoint, and Airwallex timestamp fix ([cfb6414](https://github.com/cychengming/jade-jewelry-store/commit/cfb64147e362f5316a2d1212127e22501ea31e06))

## [0.1.1](https://github.com/cychengming/jade-jewelry-store/compare/v0.1.0...v0.1.1) (2026-12-23)


### Features

* **auth:** replace demo admin login with BCrypt bootstrap, TOTP 2FA, rate limiting, and security console ([a7a2889](https://github.com/cychengming/jade-jewelry-store/commit/a7a2889474982ed674fa64347de0d20186fa7930))
* **auth:** replace demo admin login with BCrypt bootstrap, TOTP 2FA, rate limiting, and security console ([d7cc92a](https://github.com/cychengming/jade-jewelry-store/commit/d7cc92a169a2aa15377ef49aa5dde9b92a670fe1))
* **backend:** scaffold Java 25 Spring Boot 4.1.2 API with Flyway V1-V3, RBAC, and catalog/inventory ([12840d4](https://github.com/cychengming/jade-jewelry-store/commit/12840d4bd1f26a28d7096ca5f965fe9a4a19b26d))
* **payments:** implement two-phase Airwallex checkout, HMAC webhook settlement, 30-min lock expiry, and refunds ([d1a4e1a](https://github.com/cychengming/jade-jewelry-store/commit/d1a4e1a9f674eb086dab0eb92c995dbcb1a7e66c))
* scaffold bilingual jade storefront prototype, admin portal, and architecture blueprint ([649d3c0](https://github.com/cychengming/jade-jewelry-store/commit/649d3c0e9489256ccd95a0d149a5c8edc41858d7))
* wire Next.js storefront & admin to live Spring Boot PostgreSQL APIs and smooth navigation ([9bd0123](https://github.com/cychengming/jade-jewelry-store/commit/9bd01234a76582561e539f574a59a1463bd23fd1))


### Bug Fixes

* **auth:** fix Cloud Run CORS origin matching, forwarded-host CSRF check, and admin login redirect ([bdccafc](https://github.com/cychengming/jade-jewelry-store/commit/bdccafc19b41242c1ce01c846bd43600d2e5669b))
* **auth:** resolve SonarCloud floating clipboard promise and form label accessibility ([9044204](https://github.com/cychengming/jade-jewelry-store/commit/9044204bd1148d14e64bf4f34e65ab2fe30cebab))
* **backend:** add Cloud SQL postgres-socket-factory runtime dependency and GCP deployment guide ([026e4ce](https://github.com/cychengming/jade-jewelry-store/commit/026e4ceab8bb429c66d3628bc1f663fe9ee42dc4))
* **ci:** pass jade-store-run service account to frontend and allow unauthenticated backend ingress ([1cbb11a](https://github.com/cychengming/jade-jewelry-store/commit/1cbb11aff64dbcf950dd10d81d030f4fb6a2786b))
