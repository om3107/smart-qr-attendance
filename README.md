# 📱 Smart QR Attendance System

A modern, location-verified attendance system where teachers generate QR codes and students scan them to mark their presence — with GPS verification to ensure students are physically in the classroom.

---

## ✨ Features

- 🔐 **Secure Login** — Email & password authentication for teachers and students
- 📲 **QR Code Generation** — Teachers generate a unique QR code per session with a 15-minute timer
- 📷 **QR Code Scanning** — Students scan the QR code using their device camera
- 📍 **GPS Verification** — Students must be within 100 meters of the teacher to mark attendance
- 📊 **Attendance History** — Both teachers and students can view past attendance records
- ☁️ **Real-time Database** — All data is stored and synced instantly using Firebase Firestore

---

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| React + Vite | Frontend framework |
| Tailwind CSS | Styling |
| Firebase Authentication | User login & signup |
| Firebase Firestore | Database for attendance records |
| Web Geolocation API | GPS distance verification |
| QR Code Library | QR generation and scanning |

---

## 🚀 Getting Started

### Prerequisites
- Node.js installed on your machine
- A Firebase project set up

### Installation

1. **Clone the repository**
```bash
git clone https://github.com/om3107/smart-qr-attendance.git
cd smart-qr-attendance
```

2. **Install dependencies**
```bash
npm install
```

3. **Set up environment variables**

Create a `.env` file in the root folder and add your credentials:
```
VITE_FIREBASE_API_KEY=your_api_key_here
VITE_FIREBASE_AUTH_DOMAIN=your_auth_domain_here
VITE_FIREBASE_PROJECT_ID=your_project_id_here
VITE_FIREBASE_APP_ID=your_app_id_here
```

4. **Run the app**
```bash
npm run dev
```

---

## 🔥 Firebase Setup

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Create a new project
3. Enable **Email/Password** Authentication
4. Create a **Firestore Database** in test mode
5. Copy your web app credentials into the `.env` file

---

## 👥 Demo Accounts

| Role | Email | Password |
|---|---|---|
| 👩‍🏫 Teacher | sampada@qrattendance.com | teacher123 |
| 👨‍🎓 Student | onkar@qrattendance.com | student123 |

---

## 📖 How to Use

### As a Teacher
1. Log in with the teacher account
2. Click **"Generate QR Code"**
3. Enter a topic name (e.g., "Math Class")
4. Show the QR code to students — it expires in 15 minutes

### As a Student
1. Log in with the student account on your phone
2. Click **"Scan QR Code"**
3. Scan the teacher's QR code
4. The app will verify your GPS location
5. If you are within 100 meters, attendance is marked ✅

---

## 📁 Project Structure

```
smart-qr-attendance/
├── src/
│   ├── components/
│   │   ├── Login.tsx
│   │   ├── TeacherDashboard.tsx
│   │   ├── StudentDashboard.tsx
│   │   └── QRScanner.tsx
│   ├── App.tsx
│   └── main.tsx
├── .env.example
├── .gitignore
├── index.html
├── package.json
└── README.md
```

---

## 🛡️ License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

---

## 🙋‍♂️ Author

Made with ❤️ by **Onkar**  
GitHub: [@om3107](https://github.com/om3107)