# Recipes REST API

A RESTful API for managing recipes, built with **Node.js, Express 5 and MongoDB (Mongoose)**, with **JWT-protected write endpoints**.

## Features

- Full CRUD for recipes
- Filter recipes by category
- Register and log in with email and password (hashed with bcrypt); login returns a JWT
- Reading is public; creating requires a token; only the owner can update or delete a recipe
- Input validation and a central error handler (invalid IDs → `400`, missing recipe → `404`)
- MVC structure: routes → controllers → models, with separate middleware

## Tech Stack

Node.js · Express 5 · MongoDB · Mongoose · JSON Web Tokens · bcrypt · dotenv

## Project Structure

```
app.js                  # App setup, routes, error handler, DB connection
config/db.js            # MongoDB connection
models/                 # Mongoose schemas (Recipe, User)
controllers/            # Request handlers
routes/                 # /recipes and /users routers
middleware/             # JWT verification, error handling
```

## Getting Started

```bash
npm install
cp .env.example .env    # then fill in your values
npm start               # or: npm run dev (auto-reload)
npm test                # no database needed
```

| Variable | Description |
| --- | --- |
| `DATABASE_URI` | MongoDB connection string |
| `ACCESS_TOKEN_SECRET` | Secret used to sign JWTs |
| `PORT` | Server port (default `3000`) |

## API

### Auth

| Method | Endpoint | Body | Returns |
| --- | --- | --- | --- |
| POST | `/users/register` | `{ "name", "email", "password" }` (password: 8+ characters) | The new user, without the password |
| POST | `/users/login` | `{ "email", "password" }` | `{ "accessToken" }` (valid for 1 hour) |

Send the token on protected requests as `Authorization: Bearer <token>`.

### Recipes

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/recipes` | – | All recipes (optional `?category=...`) |
| GET | `/recipes/:id` | – | One recipe |
| POST | `/recipes` | ✔ | Create a recipe |
| PUT | `/recipes/:id` | ✔ owner | Update a recipe |
| DELETE | `/recipes/:id` | ✔ owner | Delete a recipe |

Recipe shape:

```json
{
  "name": "Lentil soup",
  "time": 40,
  "ingredients": ["lentils", "onion", "carrot"],
  "category": "soups",
  "isFavorite": false
}
```

> Recipes that were created before owners existed have no owner, so nobody can edit them through the API.
