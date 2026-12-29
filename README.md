
# 💊 MedFind — Medicine Availability & Pharmacy Network

MedFind is a full-stack, serverless healthcare web application designed to connect individuals searching for medicines with pharmacies managing their inventory.

The platform simplifies medicine discovery by enabling users to search for medicines, compare prices, explore generic alternatives, check stock availability, and locate nearby participating pharmacies through an interactive interface.

---

## 🌐 Live Demo

**Explore MedFind:** [Launch Application](https://moonlit-eclair-5e3342.netlify.app/)

---

## 📌 Problem Statement

Finding a specific medicine can be a time-consuming process, especially when customers are unaware of its availability at nearby pharmacies.

Traditional medicine discovery often involves:

- Visiting multiple pharmacies physically.
- Calling pharmacies individually to check stock.
- Limited visibility into medicine pricing.
- Difficulty identifying available generic alternatives.
- Lack of centralized pharmacy inventory information.

MedFind aims to address these challenges by providing a centralized digital platform that connects medicine seekers with participating pharmacies.

---

## 🎯 Project Objectives

- Simplify medicine discovery and improve accessibility.
- Reduce unnecessary visits to pharmacies.
- Enable pharmacies to digitally manage and publish their inventory.
- Provide visibility into medicine availability and pricing.
- Facilitate location-based pharmacy discovery.
- Enable users to explore generic medicine alternatives.
- Provide a responsive and user-friendly experience.

---

## ✨ Key Features

### 👤 User Portal

- User registration and authentication.
- Medicine search by brand name or active ingredient.
- Catalogue of 52 medicines.
- Medicine stock availability filters.
- Comparison of medicine prices across participating pharmacies.
- Discovery of generic medicine alternatives.
- Location-based pharmacy search.
- GPS-based location detection.
- Interactive pharmacy proximity map.
- Pharmacy profiles and contact information.
- Pharmacy reviews and ratings.
- Directions through OpenStreetMap.
- Medicine stock history visibility.

### 🏥 Pharmacy Portal

- Independent pharmacy account registration.
- Pharmacy profile and license information management.
- Dedicated pharmacy inventory dashboard.
- Addition and removal of medicine listings.
- Stock quantity and availability updates.
- Medicine price management.
- Batch and expiry date management.
- Registration of new medicines.
- Generic medicine association.
- Bulk inventory import and export using CSV.
- Pharmacy profile management.
- Stock modification history.

### 🎨 User Interface

- Responsive and intuitive interface.
- Dedicated dashboards for different user roles.
- Light and dark theme support.
- Persistent theme preferences.
- Search and filtering functionality.
- Interactive location-based navigation.

---

## 🛠️ Technology Stack

| Category | Technology |
|----------|------------|
| Frontend | HTML5, CSS3, JavaScript |
| Backend | Node.js |
| Serverless Computing | Netlify Functions |
| Cloud Storage | Netlify Blobs |
| Authentication | JSON Web Tokens (JWT) |
| Password Security | scrypt Password Hashing |
| API Architecture | REST API |
| Mapping and Directions | OpenStreetMap |
| Local Development | Node.js Server |
| Testing | Node.js Test Runner |
| Deployment | Netlify |
| Version Control | Git and GitHub |

---

## 🏗️ System Architecture

MedFind uses a serverless architecture for its deployed version, separating the frontend interface, application logic, and persistent cloud storage.

```mermaid
flowchart TD
    A[Medicine Seeker] --> C[MedFind Frontend]
    B[Pharmacy] --> C

    C --> D[REST API]
    D --> E[Netlify Functions]

    E --> F[Authentication and Authorization]
    E --> G[Medicine Catalogue]
    E --> H[Inventory Management]
    E --> I[Pharmacy Management]

    F --> J[Netlify Blobs]
    G --> J
    H --> J
    I --> J

    C --> K[Maps and Geolocation]
```

### Architecture Overview

1. **Presentation Layer:** Provides the user interface through HTML, CSS and JavaScript.

2. **Application Layer:** Processes user requests and implements business logic through Node.js and Netlify Functions.

3. **Data Layer:** Provides persistent cloud storage using Netlify Blobs.

4. **Security Layer:** Manages authentication, sessions and role-based access control.

5. **Location Layer:** Supports pharmacy discovery, proximity mapping and directions.

---

## 🔄 Application Workflow

### User Workflow

1. Register or sign in as a user.
2. Select a preferred location.
3. Search for a medicine by brand or active ingredient.
4. View availability across participating pharmacies.
5. Compare medicine prices and explore alternatives.
6. View pharmacy details and directions.

### Pharmacy Workflow

1. Register or sign in as a pharmacy.
2. Access the dedicated pharmacy dashboard.
3. Manage medicine listings and inventory.
4. Update prices, quantities and availability.
5. Maintain batch and expiry information.
6. Publish updated stock information to the platform.

---

## 🔐 Authentication and Security

MedFind incorporates security mechanisms designed to protect user accounts and restrict unauthorized access.

The documented security implementation includes:

- Password hashing using scrypt with individual salts.
- JWT-based authentication using HS256.
- HttpOnly authentication cookies.
- SameSite cookie protection.
- Revocable server-side sessions.
- Role-based authorization.
- Input handling and XSS-safe rendering.
- Content Security Policy and security headers.
- CSV formula-injection protection.

Users and pharmacies have separate permissions and access to role-specific functionality.

---

## 📂 Project Structure

```text
MedFind/
│
├── README.md
├── .gitignore
│
└── medfind/
    ├── lib/
    │   ├── catalog.js
    │   ├── security.js
    │   ├── store.js
    │   └── handler.js
    │
    ├── netlify/
    │   └── functions/
    │       └── api.mjs
    │
    ├── public/
    │   └── js/
    │       ├── app.js
    │       ├── api.js
    │       └── utils.js
    │
    ├── tests/
    │   └── api.test.js
    │
    ├── server.js
    ├── start-server.ps1
    ├── netlify.toml
    ├── package.json
    └── package-lock.json
```

### Directory Overview

| File / Directory | Purpose |
|------------------|---------|
| `public/` | Frontend interface and application assets |
| `lib/` | Core business logic and reusable backend modules |
| `netlify/functions/` | Serverless API implementation |
| `tests/` | API tests |
| `server.js` | Local development server |
| `catalog.js` | Medicine catalogue management |
| `security.js` | Authentication and security utilities |
| `store.js` | Data persistence and storage operations |
| `handler.js` | Application request handling |
| `netlify.toml` | Netlify deployment configuration |
| `package.json` | Dependencies and project scripts |

Generated databases and installed dependencies are excluded from version control.

---

## ⚙️ Getting Started

### Prerequisites

Ensure the following tools are installed:

- Node.js version 20 or above
- npm
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/khushi-Sidana/MedFind.git
```

### 2. Navigate to the Project Directory

```bash
cd MedFind/medfind
```

### 3. Install Dependencies

```bash
npm ci
```

### 4. Start the Application

```bash
npm start
```

Open the local application URL displayed in the terminal.

### Development Mode

```bash
npm run dev
```

Development mode restarts the server when source files are modified.

---

## 🧪 Testing

The project includes API tests using the built-in Node.js Test Runner.

To execute the tests:

```bash
npm test
```

To perform JavaScript syntax validation:

```bash
npm run check
```

Testing helps validate application functionality and maintain code reliability during development.

---

## ☁️ Deployment

MedFind is deployed on Netlify using a serverless architecture.

### Deployment Components

- **Netlify Hosting:** Frontend hosting.
- **Netlify Functions:** Backend API execution.
- **Netlify Blobs:** Persistent cloud data storage.
- **Netlify Configuration:** Deployment and application settings.

The deployed architecture eliminates the need to maintain a separate dedicated backend server for the application.

**Live Application:**  
https://moonlit-eclair-5e3342.netlify.app/

---

## 💡 Use Cases

### For Individuals

- Finding medicines available at participating pharmacies.
- Comparing medicine prices.
- Discovering nearby pharmacies.
- Checking stock before visiting a pharmacy.
- Exploring generic medicine alternatives.

### For Pharmacies

- Managing medicine inventory digitally.
- Publishing medicine availability.
- Updating stock quantities and prices.
- Maintaining batch and expiry details.
- Increasing visibility to potential customers.

---

## 📈 Future Enhancements

- AI-powered medicine search assistance.
- Optical character recognition for prescription text.
- Medicine availability notifications.
- Multilingual support.
- Advanced pharmacy analytics dashboard.
- Expiry and low-stock alerts.
- Online medicine reservation requests.
- Pharmacy license verification.
- Progressive Web App (PWA) support.
- Enhanced accessibility features.

---

## 🧠 Learning Outcomes

Through the development of MedFind, I gained practical exposure to:

- Full-stack web application development.
- Serverless computing and cloud deployment.
- REST API development and integration.
- Authentication and authorization.
- Role-based application architecture.
- Cloud-based data persistence.
- Inventory management systems.
- Location-based application functionality.
- Responsive web design.
- Software testing and version control.
- Real-world problem-solving through software engineering.

---

## ⚠️ Disclaimer

MedFind is an educational software project designed to demonstrate medicine availability and pharmacy inventory management functionality.

The platform does not provide medical advice, diagnosis, prescriptions or treatment recommendations.

Medicine availability and pricing depend on information published by participating pharmacies. Users should confirm information directly with the pharmacy before visiting or purchasing medication.

Generic alternatives are provided for informational purposes and should not be used to substitute prescribed medicines without consulting a qualified healthcare professional.

---

## 👩‍💻 Developer

### Khushi Sidana

B.Tech Computer Engineering  
J.C. Bose University of Science and Technology, YMCA, Faridabad

- **GitHub:** [khushi-Sidana](https://github.com/khushi-Sidana)
- **Project Repository:** [MedFind](https://github.com/khushi-Sidana/MedFind)
- **Live Application:** [MedFind Live](https://moonlit-eclair-5e3342.netlify.app/)

---

## ⭐ Support

If you find this project interesting, consider giving the repository a star.

Feedback and suggestions for improvement are always welcome.
