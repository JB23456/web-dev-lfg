GATHER // LFG
Web Development CA - Looking For Group application

PREREQUISITES
- Node.js 20 or newer is recommended. Node.js 24 is supported by the current better-sqlite3 release.
- npm.

INSTALL AND RUN
1. Open a terminal in this folder.
2. Run: npm install
3. Copy .env.example to .env and replace SESSION_SECRET with a long random value.
4. Run: npm run db:init
5. Run: npm start
6. Open http://localhost:3000

For development, npm run dev starts Node's watch mode. npm run lint checks the JavaScript source.
The database initializer drops and recreates the local SQLite database, which is useful for development and demo resets.

DEMO ACCOUNT
Username: player1
Password: PlayTogether123!

The seed creates six demo accounts, fifteen games, eight tags, and forty LFG posts. All demo accounts use the same password above.

FEATURES
- Public home page with popular games loaded asynchronously from the API.
- Browse page with server-side search, game, genre, sort, pagination, and empty states.
- Registration, login, logout, session-backed authentication, and CSRF protection.
- Personal account settings, name and username changes, password changes, account deletion, and own-post management with success notifications.
- Responsive mobile-first layout with a navy, cyan, and coral visual system.
- Accessible labels, focus styles, confirmation for destructive account deletion, and loading/error states.

API OVERVIEW
GET  /api/csrf
POST /api/auth/register
POST /api/auth/login
POST /api/auth/logout
GET  /api/auth/me
GET  /api/games
GET  /api/games/popular
GET  /api/tags
GET  /api/posts?game=&genre=&tag=&username=&q=&fullness=&sort=&page=&limit=
GET  /api/posts/:id
POST /api/posts
PUT  /api/posts/:id
DELETE /api/posts/:id
GET  /api/users/me
PUT  /api/users/me
PUT  /api/users/me/password
DELETE /api/users/me
GET  /api/users/me/posts

API responses use JSON objects with an error object for failures. Protected endpoints return 401 when logged out and 403 when ownership or CSRF checks fail. Validation failures return 422 and duplicate usernames return 409.

PACKAGE CHOICES AND CODE COMMENTS
Express owns HTTP routing and middleware. better-sqlite3 was chosen for a small local app because its synchronous prepared statements are simple to audit and do not need an ORM. connect-sqlite3 keeps sessions persistent without adding another database service. bcrypt handles password hashing, Helmet supplies HTTP security headers, express-rate-limit limits abuse, and morgan provides lightweight request logging. Comments in the source mark these boundaries and explain the less obvious SQL, authentication, CSRF, and fetch decisions.

PROJECT STRUCTURE
server.js                 HTTP entry point
app.js                    Express middleware and REST routes
config/                   Environment and SQLite connection
 db/schema.sql             Tables, constraints, foreign keys, indexes
 db/init.js                Repeatable development seed script
public/                   Static HTML, CSS, and ES module frontend
public/js/api.js          Fetch wrapper with credentials, CSRF, and errors
public/js/*.js            Small page-specific controllers

SECURITY NOTES
- Passwords are hashed with bcrypt cost 12 and hashes never leave the server.
- SQLite foreign keys and cascades protect related records.
- SQL values are parameterized; user content is escaped before UI rendering.
- Helmet CSP, same-origin session cookies, request limits, rate limiting, and generic login errors are enabled.
- SESSION_SECRET and the SQLite files are ignored by Git. Set secure cookies automatically in production.

ASSUMPTIONS AND NEXT STEPS
This first implementation keeps the optional RAWG integration out so the app works without external credentials. The form currently covers create/delete flows; a future pass can add inline post editing and preferred-game controls without changing the API shape. The included SQLite session store is created in db/sessions.sqlite at runtime.
