# Backend Architecture & Engineering Conventions

Standar arsitektur dan konsistensi kode untuk `be-learnlog-tracker` (**NestJS 12**, **ESM**, **PostgreSQL + MikroORM v7**, **Zod + StandardSchemaValidationPipe**, **Oxlint + Prettier + Husky + Commitlint**, **Vitest 4**).

## 1. Struktur Folder

```text
src/
├── main.ts                       # Bootstrap aplikasi & startup logging
├── app.setup.ts                  # Konfigurasi HTTP shared (Helmet, CORS, Versioning, Pipe) — dipakai main.ts & E2E
├── app.module.ts                 # Root composition module + global filter/interceptor/middleware
├── config/                       # Typed env validation (Zod) & registerAs configs
│   ├── env.schema.ts             # Fail-fast env validation saat boot
│   ├── app.config.ts
│   ├── auth.config.ts
│   ├── database.config.ts
│   └── config.module.ts
├── common/                       # Cross-cutting concerns (tanpa business logic spesifik fitur)
│   ├── constants/                # Error codes, HTTP headers
│   ├── decorators/               # Custom decorators (@SkipResponseTransform, dll.)
│   ├── exceptions/               # DomainException & typed business exceptions
│   ├── filters/                  # GlobalExceptionFilter (HTTP + Zod + MikroORM -> unified JSON)
│   ├── interceptors/             # RequestContextInterceptor, TransformResponseInterceptor
│   ├── interfaces/               # API response & pagination contracts
│   ├── middleware/               # RequestIdMiddleware
│   ├── openapi/                  # OpenAPI 3 + Scalar UI (/docs & /docs/openapi.json)
│   ├── pipes/                    # Preconfigured StandardSchemaValidationPipe
│   └── schemas/                  # Shared Zod schemas (pagination, dll.)
├── database/                     # Persistence infrastructure
│   ├── mikro-orm.config.ts       # Single source of truth untuk MikroORM CLI & NestJS
│   ├── database.module.ts        # MikroOrmModule.forRootAsync
│   ├── entities/                 # Abstract BaseEntity & SoftDeletableEntity
│   ├── migrations/               # Generated TypeScript migrations
│   └── seeders/                  # Root DatabaseSeeder & feature seeders
└── modules/                      # Feature modules (vertical slices)
    ├── auth/                     # Register, Login, Rotating Refresh Token, Logout, JWT Guard
    ├── dashboard/                # Overview stats, today's habits, 365-day contribution heatmap
    ├── habits/                   # CRUD habits, daily check-in/uncheck, logs, streak engine
    ├── health/                   # GET /api/v1/health & /api/v1/health/ready (@Public)
    ├── notes/                    # CRUD Markdown notes, pinning, status, search & tag filters
    ├── tags/                     # CRUD user tags & auto-create helper
    └── users/                    # Self-service profile & timezone (/api/v1/users/me*)
```

## 2. Pola Penambahan Modul Fitur Baru

Setiap fitur baru diletakkan di `src/modules/<feature>/` dengan tanggung jawab terpisah jelas:

```text
src/modules/learn-logs/
├── entities/
│   └── learn-log.entity.ts       # Extends BaseEntity atau SoftDeletableEntity
├── schemas/
│   └── learn-log.schema.ts       # Zod schemas untuk create/update/query + inferred types
├── learn-logs.controller.ts      # Thin HTTP layer (routing, schema binding, status codes)
├── learn-logs.service.ts         # Business logic & transaksi (Unit of Work via EntityManager)
├── learn-logs.service.spec.ts    # Unit test (Vitest + vi.fn())
└── learn-logs.module.ts          # MikroOrmModule.forFeature([LearnLog])
```

### Aturan Clean Code per Layer

1. **Controller (Thin Layer)**
   - Tidak boleh ada query database atau business rule langsung di controller.
   - Gunakan `@Body({ schema })`, `@Query({ schema })`, `@Param('id', { schema })` dengan Zod schema dan `@ResponseMessage(code, message)`.
   - Return raw domain DTO/data atau `createPaginatedResult(...)` — envelope `{ statusCode, code, message, data }` otomatis dibungkus oleh `TransformResponseInterceptor`.
2. **Service (Business Logic & Unit of Work)**
   - Inject `EntityManager` dari `@mikro-orm/postgresql` atau repository via `@InjectRepository(Entity)`.
   - Panggil `em.flush()` sekali di akhir mutasi (manfaatkan Unit of Work MikroORM, hindari `flush()` berulang di dalam loop).
   - Lempar `DomainException` (mis. `EntityNotFoundException`, `ResourceConflictException`) daripada HTTP exception generik saat melanggar business rule.
3. **Entity (MikroORM v7 + ESM)**
   - Import decorator dari `@mikro-orm/decorators/legacy`.
   - Extend `BaseEntity` (UUID PK + `createdAt`/`updatedAt`) atau `SoftDeletableEntity` (otomatis filter `deletedAt IS NULL`).
   - File entity wajib berakhiran `.entity.ts` agar terdeteksi oleh CLI migration.
4. **ESM & Dependency Injection**
   - Semua relative import wajib memakai ekstensi `.js` (contoh: `import { AppModule } from './app.module.js';`).
   - Gunakan `node:` protocol untuk built-in Node (`node:crypto`, `node:path`).
   - **Jangan** gunakan `import type` untuk class yang di-inject lewat constructor NestJS (`emitDecoratorMetadata` butuh runtime reference).

## 3. Quality Gates, Docker & Database Commands

```bash
cp .env.example .env        # Siapkan env lokal
npm run docker:up           # Jalankan PostgreSQL container (otomatis buat DB learnlog_tracker)
npm run docker:down         # Hentikan container
npm run docker:reset        # Reset volume DB dari awal
npm run docker:logs         # Lihat log PostgreSQL

npm run check               # typecheck + oxlint + prettier check + vitest unit tests
npm run test:e2e            # E2E HTTP pipeline tests
npm run db:migration:create # Generate migration dari entity
npm run db:migration:up     # Jalankan pending migrations
npm run db:migration:down   # Rollback migration terakhir
npm run db:seed             # Jalankan DatabaseSeeder
```
