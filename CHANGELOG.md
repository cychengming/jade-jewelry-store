# Changelog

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
