# Chat Backend API

A backend chat application built using **Node.js, TypeScript, PostgreSQL, Prisma ORM, and Firebase Firestore**.

This project provides REST APIs for creating one-to-one chats, sending and retrieving messages, managing read receipts, tracking last-seen status, and retrieving a user's chats.

## Tech Stack

- **Node.js** – Backend runtime
- **TypeScript** – Strictly typed development
- **Express.js** – REST API framework
- **PostgreSQL** – Relational database
- **Prisma ORM** – Database operations
- **Firebase Firestore** – Message storage and real-time data
- **Firebase Admin SDK** – Server-side Firebase integration
- **Zod** – Request validation

## Architecture

The project uses a hybrid database architecture.

### PostgreSQL

Stores relational data:
- Users
- Chats
- Chat memberships

### Firebase Firestore

Stores chat-related data:
- Messages
- Message timestamps
- Read receipts
- Last-seen information

## Project Structure

```text
chat-backend/
│
├── src/
│   ├── config/
│   │   └── firebase.ts
│   │
│   ├── prisma/
│   │   ├── contract.prisma
│   │   ├── contract.json
│   │   ├── contract.d.ts
│   │   └── db.ts
│   │
│   ├── routes/
│   │   ├── chat.routes.ts
│   │   └── user.routes.ts
│   │
│   └── server.ts
│
├── credentials/              # Firebase credentials (not committed)
├── prisma.config.ts
├── .env.example
├── .gitignore
├── package.json
├── tsconfig.json
└── README.md
```

## Prerequisites

Make sure the following are installed:

- Node.js
- npm
- PostgreSQL
- Firebase project with Firestore enabled

## Installation and Setup

### 1. Clone the repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd chat-backend
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the project root.

```env
PORT=3000
DATABASE_URL="postgresql://USERNAME:PASSWORD@localhost:5433/chat_backend"
GOOGLE_APPLICATION_CREDENTIALS="./credentials/firebase-service-account.json"
```

Replace the PostgreSQL username, password, host, and port with your local configuration.

### 4. Configure Firebase

1. Create a Firebase project.
2. Enable Cloud Firestore.
3. Create a service account and download its JSON key.
4. Store the JSON file at:

```text
credentials/firebase-service-account.json
```

Do not commit Firebase credentials or private keys to GitHub.

### 5. Set up the PostgreSQL database

Create a PostgreSQL database named:

```text
chat_backend
```

Apply the database migrations:

```bash
npx prisma db migrate
```

### 6. Generate the Prisma contract

If required after modifying the Prisma contract:

```bash
npx prisma contract emit
```

### 7. Run the application

Development mode:

```bash
npm run dev
```

Build the application:

```bash
npm run build
```

Production mode:

```bash
npm start
```

The server runs at:

```text
http://localhost:3000
```

## API Documentation

All request and response bodies use JSON.

### 1. Create Chat

**Endpoint**

```http
POST /chat/create
```

**Request Body**

```json
{
  "userAId": 2,
  "userBId": 3
}
```

**Success Response**

```json
{
  "success": true,
  "message": "Chat created successfully",
  "chatId": 1
}
```

Creates a one-to-one chat between two existing users. An existing chat between the same pair of users is returned instead of creating a duplicate.

### 2. Send Message

**Endpoint**

```http
POST /chat/:chatId/message/send
```

**Request Body**

```json
{
  "senderId": 2,
  "text": "Hello!"
}
```

**Success Response**

```json
{
  "success": true,
  "message": "Message sent successfully",
  "messageId": "FIRESTORE_MESSAGE_ID"
}
```

Stores a message in Firestore with a server-generated timestamp and initializes the sender's read receipt.

### 3. Get Chat Messages

**Endpoint**

```http
GET /chat/:chatId/messages?limit=50
```

**Success Response**

```json
{
  "success": true,
  "chatId": 1,
  "count": 1,
  "messages": [
    {
      "messageId": "FIRESTORE_MESSAGE_ID",
      "senderId": 2,
      "text": "Hello!",
      "readBy": [2]
    }
  ]
}
```

Retrieves chat messages in chronological order. The optional `limit` parameter defaults to 50 and accepts values from 1 to 100.

### 4. Mark Message as Read

**Endpoint**

```http
POST /chat/:chatId/message/:messageId/read
```

**Request Body**

```json
{
  "userId": 3
}
```

**Success Response**

```json
{
  "success": true,
  "message": "Message marked as read"
}
```

Updates the message's `readBy` array in Firestore using an atomic array operation.

### 5. Update Last Seen

**Endpoint**

```http
POST /chat/:chatId/lastseen
```

**Request Body**

```json
{
  "userId": 3,
  "messageId": "FIRESTORE_MESSAGE_ID"
}
```

**Success Response**

```json
{
  "success": true,
  "message": "Last seen updated successfully"
}
```

Stores the last-seen message ID and server timestamp for each user in the chat.

### 6. Get User Chats

**Endpoint**

```http
GET /user/:userId/chats
```

**Success Response**

```json
{
  "success": true,
  "userId": 2,
  "count": 1,
  "chats": [
    {
      "chatId": 1,
      "memberIds": [2, 3]
    }
  ]
}
```

Retrieves all chats associated with a user, including the member IDs of each chat.

## Validation and Error Handling

- Request bodies are validated using Zod.
- Invalid IDs and request data return HTTP 400.
- Missing users, chats, or messages return HTTP 404.
- Non-members attempting chat operations receive HTTP 403.
- Unexpected server errors return HTTP 500.

## Security

- Environment variables are stored in `.env`.
- Firebase service-account credentials are excluded from version control.
- `.env` and credential files must never be committed to the public repository.

## Author

Developed as part of the Codes For Tomorrow Chat Backend technical assignment.