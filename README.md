# LLL Print

Order desk for a Malaysian print shop. Staff use it to write quotations, track
orders and chase customers who have not answered. Customers open a link to see
their quotation.

## Stack

| Layer | Technology |
|---|---|
| Web | React 19, TypeScript, Vite, React Router, TanStack Query |
| Server | Spring Boot (Java 21), MySQL, Flyway |
| Tests | Vitest, Testing Library (web); JUnit, Spring Boot Test (server) |
| Lint | Oxlint (web) |

## Prerequisites

- Node.js (current LTS) and npm
- Java 21
- MySQL 8+

## Running the server

```powershell
cd server

# Copy the example and fill in your MySQL credentials
cp src/main/resources/application-local.properties.example `
   src/main/resources/application-local.properties

# Start the server (Flyway runs migrations on startup)
.\mvnw.cmd spring-boot:run          # Windows
./mvnw spring-boot:run              # macOS / Linux
```

The server listens on port 8080 by default.

The server only allows the web from localhost:5173 and localhost:4173
(set by `lllprint.screens.allowed-origins` in application.properties). If Vite
picks another port, either free 5173 or add the port to that property.

## Creating the first admin account

There is no sign-up screen. The first Admin is created once from the command
line. It refuses to run again after any account exists.

```powershell
# Windows
.\mvnw.cmd spring-boot:run -Dspring-boot.run.arguments="create-first-admin --shop=""LLL Print"" --name=Muflih --username=admin --password=..."

# macOS / Linux
./mvnw spring-boot:run -Dspring-boot.run.arguments="create-first-admin --shop='LLL Print' --name=Muflih --username=admin --password=..."
```

The password must be at least 12 characters. After this, further accounts are
made by Admin through the system.

## Running the web

```powershell
cd web
npm ci
```

With the server running:

```powershell
# Point the web at the server.
# Create web/.env.development.local (git-ignored) containing:
#   VITE_SERVER=http://localhost:8080
npm run dev
```

Without a server (sample data, no login needed):

```powershell
npx vite --mode sample
```

## Checks

```powershell
# Web (from web/)
npm run typecheck
npm run lint
npm test
npm run build

# Server (from server/)
.\mvnw.cmd -B verify                # Windows
./mvnw -B verify                    # macOS / Linux
```

## Web folder layout

```text
web/src/
  main.tsx                Entry point
  app/
    App.tsx               Providers and router
  screens/
    OverviewScreen.tsx    Morning dashboard
    RemindersScreen.tsx   Orders that need chasing
    OrdersScreen.tsx      Order list
    OrderDeskScreen.tsx   Quotation and order detail
    CustomerQuotationScreen.tsx  What the customer sees
    SignInScreen.tsx       Login
  components/
    layout/Frame.tsx      Sidebar and top bar
    orders/               SizeGrid, Workings
  lib/
    api/                  Server and sample data sources
    types.ts              Shared type definitions
    money.ts              MYR formatting
    dates.ts              Malaysia date formatting
    session.ts            Session state
  styles/
    app.css               All styles
  test/
    setup.ts              Test environment
```

## Documentation

- [docs/SPMP.md](docs/SPMP.md) - Project plan
- [docs/SRS.md](docs/SRS.md) - Requirements
- [docs/SDD.md](docs/SDD.md) - Design

## License

Released under the [MIT License](LICENSE).
