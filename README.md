# Book Management API

A Spring Boot REST API and the Folio Angular dashboard for managing books and their availability. PostgreSQL stores the catalog, Flyway applies the schema migration on startup, and Hibernate validates the schema.

## Prerequisites and versions

For host development, install a patched Java 27 JDK and put it on `PATH`, or set `JAVA_HOME` to the JDK directory. Install Node.js 26 LTS for the Angular workspace. Use a running Docker Engine with Linux containers and Docker Compose v2 or later. The full-stack Compose profile supplies Java and Node in its build images. The Maven Wrapper downloads Maven from Maven Central on the first run. For the Bash wrapper, install `unzip` so the wrapper uses the pinned ZIP checksum.

| Component | Version |
| --- | --- |
| Java | 27, verified with Oracle JDK 27.0.1.1 |
| Spring Boot | 4.2.0 |
| PostgreSQL | `postgres:19.0` in Compose and Testcontainers |
| PostgreSQL JDBC | 42.7.15 via `postgresql.version` (Boot manages 42.7.14) |
| Flyway core and PostgreSQL module | 13.13.0 via `flyway.version` (Boot manages 12.11.0) |
| JUnit Jupiter and Testcontainers | 6.1.3 and 2.0.5, managed by Spring Boot |
| Maven and Maven Wrapper | 3.10.2 and 3.3.4 |
| Angular framework, CLI, builder, Material and CDK | 22.3.0 |
| Node.js and npm | 26.14.0 LTS and 11.21.3 |
| TypeScript and RxJS | 6.0.3 and 7.8.2 |
| Vitest and Playwright | 5.1.2 and 1.65.1 |
| Container Java and static server | Eclipse Temurin 27.0.1.1+4 and Nginx 1.30.2 |

Maven 3.10.2 is a newer stable release than the assignment's baseline. [Apache Maven 3.10.2 release notes](https://maven.apache.org/docs/3.10.2/release-notes.html)

Flyway 13.13.0 reports PostgreSQL 18 as its latest verified version. The schema migration applied successfully on PostgreSQL 19.0 in the integration suite and the Compose smoke test. [Flyway PostgreSQL support](https://documentation.red-gate.com/flyway/reference/database-driver-reference/postgresql-database)

Backend version references. [Java release notes](https://www.oracle.com/java/technologies/javase/27-0-1-1-relnotes.html) · [Spring Boot system requirements](https://docs.spring.io/spring-boot/system-requirements.html) · [Boot-managed dependencies](https://docs.spring.io/spring-boot/appendix/dependency-versions/coordinates.html) · [PostgreSQL versions](https://www.postgresql.org/support/versioning/) · [PostgreSQL image](https://hub.docker.com/_/postgres) · [pgJDBC releases](https://jdbc.postgresql.org/) · [Flyway release notes](https://documentation.red-gate.com/fd/release-notes-for-flyway-engine-179732572.html) · [Maven release history](https://maven.apache.org/docs/history.html)

The npm registry reported Angular 22.3.0 as stable and returned 404 for Angular 22.3.1, so the workspace pins the aligned 22.3.0 releases. [Angular version compatibility](https://angular.dev/reference/versions) · [Node.js 26.14.0 release](https://nodejs.org/en/blog/release/v26.14.0)

## Run the full stack with Compose

```text
docker compose --profile full config --quiet
docker compose --profile full up --build -d --wait
```

Open `http://127.0.0.1:8088` for the dashboard and use `http://127.0.0.1:8088/api/books` for the API through Nginx. The static server forwards `/api` and `/api/**` to Spring Boot, while browser routes such as `/books/1/edit` load Angular on direct navigation and reload. The dashboard is an unauthenticated local demo. Compose publishes Nginx and PostgreSQL on loopback.

Run `docker compose --profile full down` to stop the stack and preserve its database volume.

## Build and run the API locally

From the repository root, run the full integration suite and package the executable JAR. The suite starts its own PostgreSQL container, so it can run before or alongside the Compose database.

**Bash**

```bash
java -version
./mvnw --version
./mvnw clean verify
./mvnw dependency:tree
```

**Windows PowerShell**

```powershell
java -version
.\mvnw.cmd --version
.\mvnw.cmd clean verify
.\mvnw.cmd dependency:tree
```

Run these commands in either shell. `docker compose up -d --wait` starts PostgreSQL and waits for its health check. The API is served at `http://localhost:8080` by default.

```text
docker compose config --quiet
docker compose up -d --wait
java -jar target/book-api-1.0.0.jar
```

For development, `./mvnw spring-boot:run` in Bash or `.\mvnw.cmd spring-boot:run` in PowerShell also starts the application. Stop the application with Ctrl+C, then run `docker compose down`. The named `postgres_data` volume keeps the catalog after shutdown.

## Develop the dashboard

With the database and API running from the preceding section, open another terminal and run these commands from the repository root. They work in Bash and PowerShell.

```text
cd frontend
node --version
npm --version
npm ci
npm start
```

Open `http://127.0.0.1:4200`. Angular's development server proxies `/api/**` to `http://127.0.0.1:8080` with the path and query intact. The title and author filters use the API search. Availability, sorting and pagination operate on the returned books. The catalog URL stores those controls so they survive reloads and mutations.

From `frontend/`, run `npm run build` to build the production assets.

## Run tests

Run each command block from the repository root. Keep Docker running for the backend and browser suites.

### Backend integration tests

Maven starts a dedicated PostgreSQL 19 container through Testcontainers.

```bash
./mvnw clean verify
```

### Angular tests

Vitest runs once and exits.

```bash
cd frontend
npm ci
npm test
cd ..
```

### Playwright browser tests

Start an isolated stack with PostgreSQL. The dashboard on port `8088` can stay running while Playwright uses port `18088`. The suite expects an empty catalog at startup, uses unique book titles, and cleans up its own records. Use an unused Compose project name and ports if the test defaults are occupied.

**Bash**

```bash
export WEB_PORT=18088 DB_PORT=15436 DB_NAME=folio_e2e
docker compose -p folio-e2e --profile full up --build -d --wait
cd frontend
npm ci
npx playwright install chromium
npm run e2e
cd ..
docker compose -p folio-e2e --profile full down
```

**Windows PowerShell**

```powershell
$env:WEB_PORT = '18088'
$env:DB_PORT = '15436'
$env:DB_NAME = 'folio_e2e'
docker compose -p folio-e2e --profile full up --build -d --wait
Set-Location frontend
npm ci
npx playwright install chromium
npm run e2e
Set-Location ..
docker compose -p folio-e2e --profile full down
```

For a Linux host missing Chromium system libraries, use `npx playwright install --with-deps chromium`. Set `PLAYWRIGHT_BASE_URL` if you use a different port. Close the test shell afterward to clear its environment overrides. The shutdown command preserves the test database volume.

## Database configuration

Set environment variables in the shell that starts Compose and Java. For example, `export DB_PORT=15432` in Bash or `$env:DB_PORT = '15432'` in PowerShell changes both the published database port and the port the application uses.

| Variable | Local default | Used by |
| --- | --- | --- |
| `DB_HOST` | `localhost` | Application |
| `DB_PORT` | `5432` | Application and Compose host port |
| `DB_NAME` | `books` | Application and Compose initialization |
| `DB_USER` | `books` | Application and Compose initialization |
| `DB_PASSWORD` | `books_local` | Application and Compose initialization |
| `WEB_PORT` | `8088` | Compose dashboard host port |

Compose publishes the database port on `127.0.0.1`. If you supply different credentials, use the same values for the application and PostgreSQL. PostgreSQL uses the Compose initialization variables when creating a fresh database cluster. Existing volumes retain their databases, users, and passwords.

## HTTP examples

Create a book and note the returned `id` or `Location` header. The response is `201 Created` and the book starts with `available: true`.

**Bash**

```bash
curl -i --json '{"title":"Clean Code","author":"Robert Martin","isbn":"00-12345","publishedYear":2008}' http://localhost:8080/api/books
id=1 # Use the returned ID.
```

**Windows PowerShell**

```powershell
'{"title":"Clean Code","author":"Robert Martin","isbn":"00-12345","publishedYear":2008}' | curl.exe -i --json '@-' http://localhost:8080/api/books
$id = 1 # Use the returned ID.
```

The following commands use Bash `curl`. Use `curl.exe` in PowerShell with the `$id` set above.

```bash
# List all books.
curl -i http://localhost:8080/api/books

# Search by title, author, or both.
curl -i --get --data-urlencode 'title=clean' http://localhost:8080/api/books
curl -i --get --data-urlencode 'author=martin' http://localhost:8080/api/books
curl -i --get --data-urlencode 'title=clean' --data-urlencode 'author=martin' http://localhost:8080/api/books

# Get one book.
curl -i "http://localhost:8080/api/books/$id"

# Borrow, try borrowing again (409 Conflict), then return the book.
curl -i -X POST "http://localhost:8080/api/books/$id/borrow"
curl -i -X POST "http://localhost:8080/api/books/$id/borrow"
curl -i -X POST "http://localhost:8080/api/books/$id/return"
```

Replace all metadata with `PUT`.

**Bash**

```bash
curl -i -X PUT --json '{"title":"Clean Architecture","author":"Robert Martin","isbn":"00-67890","publishedYear":2017}' "http://localhost:8080/api/books/$id"
```

**Windows PowerShell**

```powershell
'{"title":"Clean Architecture","author":"Robert Martin","isbn":"00-67890","publishedYear":2017}' | curl.exe -i -X PUT --json '@-' "http://localhost:8080/api/books/$id"
```

Delete the book and retrieve the same ID to see `404 Not Found`. Use `curl.exe` in PowerShell.

```bash
curl -i -X DELETE "http://localhost:8080/api/books/$id"
curl -i "http://localhost:8080/api/books/$id"
```

## API behavior

- `POST` and `PUT` require nonblank title, author, and ISBN strings plus a positive 32-bit JSON integer for `publishedYear`. The API strips surrounding whitespace before validation and storage. Title and author allow up to 255 UTF-16 code units each, and ISBN allows up to 32. ISBN retains leading zeros and hyphens, and multiple copies can share an ISBN. IDs and availability are server-managed. Unknown JSON properties, including `id` and `available`, produce `400 Bad Request`.
- Search uses case-insensitive literal substrings. `%`, `_`, and `\` match themselves. The API strips surrounding whitespace, ignores blank filters, combines title and author with AND, and returns IDs in ascending order. A search with no matches returns `[]`.
- Borrow and return accept an empty request body. The entity enforces the two availability transitions. `PUT` replaces metadata and preserves availability. `DELETE` accepts an available or borrowed book and returns `204 No Content`.
- Requests use positive decimal IDs within the signed 64-bit range. Invalid IDs and payloads return `400`, missing books return `404`, and conflicts return `409`. Errors use `application/problem+json`. Bean validation errors include an `errors` array with field names and messages.
- Update, deletion, borrow, and return acquire the same PostgreSQL row write lock before reading and changing the book in a service transaction. A second borrower waits for the first transaction to commit, sees the borrowed state, and receives `409`. Ordinary reads use read-only transactions without an explicit row lock.
