# Deniz Teknik Admin

A full-stack admin panel built for **Deniz Teknik**. It manages users and their permissions, visitor and contact-form records, website content, regional restrictions, reminders and push notifications from one place. The UI is available in Turkish and English.

- **Frontend:** React 19 + Vite 7 single-page app
- **Backend:** Java 17 + Spring Boot 3 REST API (`/api/*`)
- **Database:** PostgreSQL (hosted on Supabase)

## Screenshots

The screenshots use sample data and the English interface.

![Login page](login.png)

| Customer table (visitors and contact forms) | Settings |
| --- | --- |
| ![Customer table](visitors.png) | ![Settings](settings.png) |

![User account management](user-management-expanded.png)

## Features

- **Authentication:** login with Google reCAPTCHA, JWT-based sessions, and password / username / security-question reset flows
- **User management:** role-based permissions, hierarchical teams, and an approval workflow for permission changes
- **Visitors and contact forms:** browse and manage records submitted from the public website
- **Content and settings:** manage site content, general settings and customer policy records
- **Disabled regions:** enable or disable Turkish provinces and districts (`src/data/turkeyData.json`)
- **IP reputation checks:** flags Tor, proxy and known-abuser traffic through the ipdata API
- **Reminders:** reminder queue with scheduled digest notifications
- **Web Push notifications:** VAPID keys and a service worker (`public/sw.js`)
- **Mail viewer:** read-only Gmail integration (Gmail API)
- **Export:** PDF, Excel and password-protected ZIP exports, with Google Drive logging through a service account
- **i18n:** Turkish and English with i18next

## Tech stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, Vite 7, React Router 7, i18next, Axios, SCSS modules, react-google-recaptcha |
| Backend | Java 17, Spring Boot 3.1, Spring Data JPA, WebFlux `WebClient`, JJWT, Spring Security Crypto (bcrypt), Jakarta Mail |
| Integrations | Google Drive API, Gmail API, Web Push (VAPID), ipdata, Supabase |
| Documents | OpenPDF, Apache PDFBox, Apache POI, zip4j |

## Project structure

```
.
├── src/                      # React app (pages, components, routes, i18n, utils)
├── public/                   # Static files and the push-notification service worker
├── vite.config.js            # Dev server on :5174, proxies /api to the backend on :8081
├── .env.example              # Frontend environment variables
└── backend/admin-backend/    # Spring Boot application
    ├── pom.xml
    └── src/main/
        ├── java/com/denizteknic/backend/
        │   ├── controller/   # REST controllers
        │   ├── service/      # Business logic, Gmail / Drive / push / export services
        │   ├── scheduler/    # Reminder and digest schedulers
        │   ├── security/     # JWT utilities
        │   └── model/        # JPA entities and request models
        └── resources/
            └── application.properties.example
```

## Getting started

### Prerequisites

- Node.js 20 or newer
- Java 17
- A PostgreSQL database (the project was built against Supabase)

### 1. Backend

1. Copy the example configuration and fill in your own values:

   ```bash
   cd backend/admin-backend/src/main/resources
   cp application.properties.example application.properties
   ```

   Every `CHANGE_ME` value must be replaced: database credentials, SMTP account, reCAPTCHA secret, Gmail OAuth credentials, VAPID keys, and `jwt.secret` (a random string of at least 32 characters).

2. Put your Google service account key somewhere outside version control and set `gcp.credentials.file` to its path.

3. Start the API:

   ```bash
   cd backend/admin-backend
   ./mvnw spring-boot:run        # Windows: mvnw.cmd spring-boot:run
   ```

   The API listens on `http://localhost:8081`.

### 2. Frontend

```bash
npm install
cp .env.example .env            # then fill in the values
npm run dev
```

Open `http://localhost:5174`. Requests to `/api` are proxied to the backend.

| Variable | Purpose |
| --- | --- |
| `VITE_API_BASE` | API base URL. Defaults to `/api`, which the dev proxy handles |
| `VITE_RECAPTCHA_SITE_KEY` | Google reCAPTCHA site key (public) |
| `VITE_VAPID_PUBLIC_KEY` | Web Push VAPID public key |

Other scripts: `npm run build`, `npm run preview`, `npm run lint`.

## Security notes

Secrets are kept out of the repository on purpose:

- `.env`, `application.properties`, `application-*.properties` and Google service account keys are listed in `.gitignore`.
- The JWT signing key and the initial admin password are read from configuration and have no hard-coded defaults.
- Use `application.properties.example` and `.env.example` as templates for your own local configuration.
