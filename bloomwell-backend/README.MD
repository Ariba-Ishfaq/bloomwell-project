# 🌸 BloomWell Backend API

**PCOS Information & Lifestyle Support Platform**
Built with **Node.js · Express.js · MongoDB · Anthropic Claude API**

> Final Year Project – Ariba Ishfaq · IUB Software Engineering

---

## 📦 Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 18+ |
| Framework | Express.js |
| Database | MongoDB + Mongoose |
| AI (BloomBot) | Anthropic Claude API (claude-sonnet-4) |
| Auth | JWT + bcrypt |
| Email | Nodemailer |
| File Upload | Multer |
| Security | Helmet, CORS, Rate Limiting |

---

## 🚀 Quick Start

### 1. Install dependencies
```bash
cd bloomwell-backend
npm install
```

### 2. Configure environment
```bash
cp .env.example .env
# Edit .env with your values:
# - MONGO_URI (MongoDB connection string)
# - ANTHROPIC_API_KEY (from console.anthropic.com)
# - SMTP credentials (for emails)
# - JWT_SECRET (any strong random string)
```

### 3. Seed the database
```bash
npm run seed
```

### 4. Start the server
```bash
# Development (with auto-reload)
npm run dev

# Production
npm start
```

Server runs at: `http://localhost:5000`

---

## 🗂️ Project Structure

```
bloomwell-backend/
├── src/
│   ├── server.js           # Express app entry point
│   ├── config/
│   │   └── db.js           # MongoDB connection
│   ├── models/
│   │   ├── User.js         # User schema (patients, doctors, admins)
│   │   ├── Doctor.js       # Doctor profile + availability
│   │   ├── Appointment.js  # Appointment booking
│   │   ├── Blog.js         # Blog posts + comments
│   │   └── ChatSession.js  # BloomBot chat history
│   ├── controllers/
│   │   ├── authController.js        # Register, login, password reset
│   │   ├── chatController.js        # BloomBot AI chatbot
│   │   ├── blogController.js        # Blog CRUD + likes + comments
│   │   ├── doctorController.js      # Doctor profiles + availability
│   │   └── appointmentController.js # Booking + management
│   ├── routes/
│   │   ├── auth.js
│   │   ├── chat.js
│   │   ├── blogs.js
│   │   ├── doctors.js
│   │   └── appointments.js
│   ├── middleware/
│   │   ├── auth.js          # JWT protect + role authorize
│   │   ├── asyncHandler.js  # Wraps async controllers
│   │   ├── errorHandler.js  # Global error handler
│   │   └── upload.js        # Multer image upload
│   └── utils/
│       ├── ErrorResponse.js  # Custom error class
│       ├── emailService.js   # Nodemailer templates
│       └── seeder.js         # Database seeder
├── uploads/
│   └── blog-images/         # Uploaded cover images
├── .env.example
├── package.json
└── README.md
```

---

## 🔐 Authentication

All protected routes require:
```
Authorization: Bearer <JWT_TOKEN>
```

### Roles
- `user` – Patients (register, book appointments, comment on blogs)
- `doctor` – Can create blogs, manage their schedule, complete appointments
- `admin` – Full access to everything

---

## 📡 API Endpoints

### Auth `/api/auth`
| Method | Route | Access | Description |
|---|---|---|---|
| POST | `/register` | Public | Register new user |
| POST | `/login` | Public | Login |
| POST | `/logout` | Private | Logout |
| GET | `/me` | Private | Get current user |
| PUT | `/me` | Private | Update profile |
| PUT | `/change-password` | Private | Change password |
| POST | `/forgot-password` | Public | Send password reset email |
| PUT | `/reset-password/:token` | Public | Reset password |

---

### BloomBot Chat `/api/chat`
| Method | Route | Access | Description |
|---|---|---|---|
| POST | `/message` | Public* | Send message to BloomBot |
| GET | `/session/:sessionId` | Public | Get chat history |
| POST | `/new-session` | Public | Start new chat session |
| GET | `/sessions` | Private | Get user's chat history |
| DELETE | `/session/:sessionId` | Private | Delete chat session |

*Optional auth — links session to user if token provided

**Request body for `/message`:**
```json
{
  "message": "What should I eat for PCOS?",
  "sessionId": "optional-existing-session-id"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "sessionId": "uuid-here",
    "reply": "BloomBot's response...",
    "totalMessages": 2
  }
}
```

---

### Blogs `/api/blogs`
| Method | Route | Access | Description |
|---|---|---|---|
| GET | `/` | Public | List blogs (filter, search, paginate) |
| GET | `/categories` | Public | Blog categories with counts |
| GET | `/my-blogs` | Private | Author's own blogs |
| GET | `/:slug` | Public | Single blog |
| GET | `/:slug/related` | Public | Related blogs |
| POST | `/` | Doctor/Admin | Create blog |
| PUT | `/:id` | Author/Admin | Update blog |
| DELETE | `/:id` | Author/Admin | Delete blog |
| POST | `/:id/image` | Author/Admin | Upload cover image |
| POST | `/:id/like` | Private | Like/unlike blog |
| POST | `/:id/comments` | Private | Add comment |
| DELETE | `/:id/comments/:commentId` | Owner/Admin | Delete comment |

**Query params for GET /blogs:**
```
?page=1&limit=9&category=Diet+%26+Nutrition&search=insulin&tag=pcos&featured=true&sort=-publishedAt
```

---

### Doctors `/api/doctors`
| Method | Route | Access | Description |
|---|---|---|---|
| GET | `/` | Public | List doctors (filter by specialty, city, fee, type) |
| GET | `/my-profile` | Doctor | Own doctor profile |
| GET | `/:id` | Public | Single doctor |
| GET | `/:id/slots` | Public | Available time slots |
| POST | `/` | Doctor/Admin | Create doctor profile |
| PUT | `/:id` | Doctor/Admin | Update profile |

**Query params for GET /doctors:**
```
?specialization=Gynecology&pcosSpecialty=Endocrinology&city=Islamabad&type=online&maxFee=2000&minRating=4&language=Urdu
```

**Get time slots:**
```
GET /api/doctors/:id/slots?date=2024-06-15&type=online
```

---

### Appointments `/api/appointments`
| Method | Route | Access | Description |
|---|---|---|---|
| POST | `/` | Private | Book appointment |
| GET | `/my` | Private | Patient's appointments |
| GET | `/doctor-schedule` | Doctor | Doctor's schedule |
| GET | `/stats` | Admin | Appointment statistics |
| GET | `/:id` | Owner/Doctor/Admin | Get single appointment |
| PUT | `/:id/cancel` | Owner/Doctor/Admin | Cancel appointment |
| PUT | `/:id/confirm` | Doctor/Admin | Confirm appointment |
| PUT | `/:id/complete` | Doctor/Admin | Mark complete + add notes |

**Book appointment request body:**
```json
{
  "doctorId": "doctor_id_here",
  "appointmentDate": "2024-06-15",
  "appointmentTime": "10:00",
  "type": "online",
  "patientDetails": {
    "name": "Fatima Khan",
    "email": "fatima@example.com",
    "phone": "+92-300-1234567",
    "age": 26,
    "chiefComplaint": "Irregular periods and weight gain for 8 months",
    "currentMedications": "None",
    "previousDiagnosis": "None"
  }
}
```

---

## 📧 Automated Emails

The backend sends automated emails for:
- ✅ **Welcome email** on registration
- ✅ **Appointment confirmation** with meeting link or clinic address
- ✅ **Appointment cancellation** with reason
- ✅ **Password reset** link

---

## 🛡️ Security Features

- JWT authentication with httpOnly cookies
- Password hashing with bcrypt (12 salt rounds)
- Rate limiting (200 req/15min global, 20 msg/min for chat, 10/15min for auth)
- Helmet.js security headers
- CORS configuration
- Input validation
- Role-based access control
- XSS protection via express validator

---

## 🌱 Seed Data

After running `npm run seed`:

| Account | Email | Password | Role |
|---|---|---|---|
| Admin | admin@bloomwell.com | Admin@1234 | admin |
| Dr. Sarah Ahmed | sarah@bloomwell.com | Doctor@1234 | doctor |
| Dr. Zara Malik | zara@bloomwell.com | Doctor@1234 | doctor |
| Dr. Hassan Ali | hassan@bloomwell.com | Doctor@1234 | doctor |
| Dr. Nadia Khan | nadia@bloomwell.com | Doctor@1234 | doctor |

To clear all data: `npm run seed -- --clear`

---

## 🔗 Connecting to Frontend

In your `index.html`, replace the static `getBotReply()` function with API calls:

```javascript
// Replace the old getBotReply with this:
async function sendMessage() {
  const input = document.getElementById('chatInput');
  const msg = input.value.trim();
  if (!msg) return;

  // Add user message to UI
  appendMessage('user', msg);
  input.value = '';

  // Show typing indicator
  showTyping();

  try {
    const response = await fetch('http://localhost:5000/api/chat/message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: msg, sessionId: localStorage.getItem('chatSessionId') })
    });
    
    const data = await response.json();
    
    if (data.success) {
      localStorage.setItem('chatSessionId', data.data.sessionId);
      hideTyping();
      appendMessage('bot', data.data.reply);
    }
  } catch (err) {
    hideTyping();
    appendMessage('bot', 'Sorry, BloomBot is unavailable right now. Please try again later. 🌸');
  }
}
```

---

*Made with 💕 · BloomWell · IUB Software Engineering FYP 2026*