# 🌌 Orizon - Credit-Based Old Items Trading Platform

Orizon is a modern, web-based platform that allows users to trade their old items seamlessly using virtual credits instead of real money. By eliminating monetary transactions and replacing them with a credit-based economy, Orizon encourages sustainable reuse of goods and fosters a cashless, community-driven marketplace.

---

## 🚀 Git Repository Description (~300 Characters)
> **Orizon is a credit-based trading platform built with Angular, Node.js (Express), and PostgreSQL. It enables users to exchange old items using virtual credits instead of money, promoting sustainable reuse and a cashless local economy. Includes secure auth, product listings, and trading workflows.** (297 characters)

---

## 🌟 Key Features

- **Virtual Credit Economy:** Users earn virtual credits by listing and trading away their items, which they can then spend to acquire other listed goods.
- **Secure Authentication:** Complete registration and login system with JWT-based sessions, password hashing (bcrypt), and roles (Admin/User).
- **Product Management:** Add, edit, list, and categorize items with details like condition, credit price, images, location, and featured flags.
- **Interactive Trade Workflow:** Send trade requests, accept/reject trades, and automatically transfer credit balances once a trade is finalized.
- **User Dashboard & Ratings:** Track your listed items, view trade history, check current credit balance, manage profile details, and review user ratings.
- **Admin Dashboard:** Seed and manage platform administrators, monitor database status, and manage listings/reports.

---

## 🛠️ Tech Stack

### Frontend
- **Framework:** [Angular (v21.x)](https://angular.dev/)
- **Programming Language:** TypeScript
- **Styling:** Vanilla CSS
- **State Management:** Reactive Extensions for JavaScript (RxJS)

### Backend
- **Runtime Environment:** [Node.js](https://nodejs.org/)
- **Framework:** [Express.js](https://expressjs.com/)
- **Security & Session:** JWT (JsonWebToken) & `bcryptjs`
- **File Uploads:** Multer (for handling product/avatar images)

### Database
- **Engine:** [PostgreSQL](https://www.postgresql.org/)
- **Database Driver:** `pg` (node-postgres)
- **Primary Keys:** UUID (v4) for secure, non-sequential resource identification
- **Performance:** Optimized query indexes on foreign keys and frequently queried fields

---

## 📁 Project Structure

```text
orizon/
├── backend/            # Express API Server (Backend code)
│   ├── config/         # Database init, schema.sql and admin seeder
│   ├── middleware/     # Auth and file upload check middlewares
│   ├── models/         # Database models and queries
│   ├── routes/         # Express API routes
│   ├── server.js       # Main server entrypoint
│   ├── .env.example    # Standard template for environment variables configuration
│   └── .env            # Private local environment variables (ignored in Git)
├── frontend/           # Angular Frontend Application (Client code)
│   ├── src/            # Angular components, services, and routing
│   └── angular.json    # Angular CLI configuration
├── .gitignore          # Rules for ignoring files in Git (e.g. node_modules, .env)
└── README.md           # Project documentation (this file)
```

---

## ⚙️ Setup & Installation

### 1. Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- [PostgreSQL](https://www.postgresql.org/) (Running locally or in the cloud)
- [Angular CLI](https://angular.dev/tools/cli) (Installed globally via `npm install -g @angular/cli`)

### 2. Backend Setup
1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Configure your environment variables. Create a `.env` file in the `backend/` directory by copying `.env.example`:
   ```bash
   copy .env.example .env
   ```
4. Open the newly created `.env` file and update it with your actual database credentials:
   ```ini
   PORT=5000
   JWT_SECRET=your_jwt_secret_key_here
   JWT_EXPIRE=7d
   DATABASE_URL=postgresql://postgres:password@localhost:5432/orizon
   ```
5. Start the backend server in development mode:
   ```bash
   npm run dev
   ```
   The backend API will run on `http://localhost:5000`.

### 3. Frontend Setup
1. Open a new terminal and navigate to the frontend directory:
   ```bash
   cd ../frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the Angular development server:
   ```bash
   npm start
   ```
   Open your browser and navigate to `http://localhost:4200/`.

---

## 🛡️ Git & Security Configuration
- **`.gitignore` File:** Added to the root directory to ensure local system files, environment configurations, and external dependency libraries are not committed to your remote repository.
- **`.env.example` File:** Acts as a template for other developers to set up their backend configuration environment.

---

## 🤝 Contributing
Feel free to open issues or submit pull requests for bugs, feature requests, or performance improvements.

## 📄 License
This project is licensed under the MIT License.
