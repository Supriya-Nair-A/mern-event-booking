# EventPulse — Event Booking & Ticketing Platform (MERN + TypeScript + Razorpay)

A full-stack event discovery, booking, Razorpay checkout, and QR-ticket check-in platform built with:

- **MongoDB (Local)** + **Mongoose**
- **Express** + **Node.js** + **TypeScript**
- **React** + **Vite** + **Tailwind CSS** + **TypeScript**
- **Razorpay** payments with server-side HMAC-SHA256 signature verification
- **JWT** access & refresh tokens in `HttpOnly` cookies

## Key Features

- **Role-based access**: `attendee` and `organizer` roles
- **Overselling protection**: atomic conditional MongoDB inventory reservation (`remainingCount` with `$elemMatch` + `$inc`) — safe on standalone local MongoDB without requiring a replica set
- **Razorpay Checkout flow**:
  1. Reserve tickets atomically (`pending` booking with 15-minute expiry)
  2. Create Razorpay Order on the server (amount in paise)
  3. Open Razorpay Checkout modal in React
  4. Verify `razorpay_order_id | razorpay_payment_id` HMAC-SHA256 signature on the server
  5. Confirm booking & issue unique QR code tickets
- **Organizer features**: create/edit/publish events, view sales & check-in stats via MongoDB aggregation, verify/check in tickets by code or camera/manual entry
- **Auto-release expired pending bookings**: periodic cleanup job releases unpaid reservations back to inventory

## Prerequisites

1. **Node.js** 18+
2. **Local MongoDB** running on `mongodb://127.0.0.1:27017`
3. **Razorpay Test Keys** from the [Razorpay Dashboard](https://dashboard.razorpay.com/) (Test Mode → Settings → API Keys)

## Setup

### 1. Install dependencies

```bash
npm run install:all
```

### 2. Configure environment variables

Copy the example files and fill in your Razorpay test keys:

```powershell
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```

In `server/.env`:
- `MONGODB_URI=mongodb://127.0.0.1:27017/event_booking`
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` (any strong random strings)
- `RAZORPAY_KEY_ID` & `RAZORPAY_KEY_SECRET` (your Razorpay Test Mode keys)

In `client/.env`:
- `VITE_API_URL=http://localhost:5000/api`
- `VITE_RAZORPAY_KEY_ID` (same public Test Key ID as `server/.env`)

### 3. Seed sample data (optional)

```bash
npm run seed
```

Demo accounts created by the seed script:
- **Organizer**: `organizer@eventpulse.dev` / `Password123!`
- **Attendee**: `attendee@eventpulse.dev` / `Password123!`

### 4. Run development servers

Open two terminals:

```bash
# Terminal 1 — Backend (http://localhost:5000)
npm run dev:server

# Terminal 2 — Frontend (http://localhost:5173)
npm run dev:client
```

## API Overview

| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register attendee or organizer |
| `POST` | `/api/auth/login` | Public | Login & set HttpOnly JWT cookies |
| `POST` | `/api/auth/refresh` | Public | Rotate access token |
| `POST` | `/api/auth/logout` | Public | Clear auth cookies |
| `GET` | `/api/auth/me` | Auth | Get current user |
| `GET` | `/api/events` | Public | Search, filter & paginate published events |
| `GET` | `/api/events/:id` | Public | Event details |
| `GET` | `/api/events/organizer/mine` | Organizer | List organizer's own events |
| `POST` | `/api/events` | Organizer | Create event |
| `PATCH` | `/api/events/:id` | Organizer | Update event |
| `DELETE` | `/api/events/:id` | Organizer | Delete draft/unpublished event |
| `GET` | `/api/events/:id/dashboard` | Organizer | Sales & check-in stats |
| `GET` | `/api/events/:id/attendees` | Organizer | List bookings/tickets for event |
| `POST` | `/api/bookings/create-order` | Auth | Atomically reserve seats & create Razorpay order |
| `POST` | `/api/bookings/verify-payment` | Auth | Verify Razorpay HMAC signature & issue QR tickets |
| `POST` | `/api/bookings/:id/release` | Auth | Release pending booking on checkout dismiss/failure |
| `POST` | `/api/bookings/:id/cancel` | Auth | Cancel confirmed booking & release inventory |
| `GET` | `/api/bookings/me` | Auth | Current user's bookings with tickets |
| `GET` | `/api/tickets/:code` | Auth | View single ticket with QR code |
| `POST` | `/api/tickets/check-in` | Organizer | Verify & mark ticket as `used` |
