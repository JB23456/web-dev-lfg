GATHER // LFG
Web Development CA - Looking For Group application

PREREQUISITES
- Node.js 20 or newer.
- npm.
- Docker Desktop with the local MySQL 8.4 container running.

INSTALL AND RUN
1. Open a terminal in this folder.
2. Run: npm install
3. Copy .env.example to .env and replace SESSION_SECRET with a long random value.
4. Start the MySQL container:

   docker run --hostname=64f1b727ce6f --env=MYSQL_ROOT_PASSWORD=webdev --env=MYSQL_DATABASE=lfg_app --env=MYSQL_USER=lfg_user --env=MYSQL_PASSWORD=webdev --volume=lfg-mysql-data:/var/lib/mysql -p 3306:3306 --restart=no -d mysql:8.4

5. Run: npm run db:init
6. Run: npm start
7. Open http://localhost:3000

The application connects to localhost:3306 using the MySQL database lfg_app,
user lfg_user, and password webdev. These values are also in .env.example for
the supplied local Docker setup. Change them in .env if your container differs.

To stop and restart the database:

   docker stop 64f1b727ce6f
   docker start 64f1b727ce6f

For development, npm run dev starts Node's watch mode. npm run lint checks the JavaScript source.
The database initializer drops and recreates the MySQL tables, which is useful for development and demo resets. The named Docker volume keeps the
database files when the container stops. Do not remove the volume unless the
database data should be deleted.

DEMO ACCOUNT
Username: player1
Password: PlayTogether123!

The seed creates six demo accounts, fifteen games, eight tags, and forty LFG posts. All demo accounts use the same password above.

FEATURES
- Public home page with popular games loaded asynchronously from the API.
- Browse page with server-side search, game, genre, sort, pagination, and empty states.
- Registration, login, logout, session-backed authentication, and CSRF protection.
- Personal account settings, name and username changes, password changes, account deletion, and own-post creation, editing, and deletion.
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

API responses use JSON objects with an error object for failures. The authenticated My posts page lets users edit and delete their own posts. Updates use `PUT /api/posts/:id`; deletions use `DELETE /api/posts/:id`. Both require login, a valid CSRF token, and post ownership. Protected endpoints return 401 when logged out and 403 when ownership or CSRF checks fail. Validation failures return 422 and duplicate usernames return 409.

PACKAGE CHOICES AND CODE COMMENTS
Express owns HTTP routing and middleware. mysql2 provides a pooled,
parameterized MySQL connection without adding an ORM. express-mysql-session keeps
sessions persistent in the same local MySQL database. bcrypt handles password
hashing, Helmet supplies HTTP security headers, express-rate-limit limits abuse,
and morgan provides lightweight request logging. Comments in the source mark
these boundaries and explain the less obvious SQL, authentication, CSRF, and
fetch decisions.

PROJECT STRUCTURE
server.js                 HTTP entry point
app.js                    Express middleware and REST routes
config/                   Environment and MySQL connection
 db/schema.sql             Tables, constraints, foreign keys, indexes
 db/init.js                Repeatable development seed script
public/                   Static HTML, CSS, and ES module frontend
public/js/api.js          Fetch wrapper with credentials, CSRF, and errors
public/js/*.js            Small page-specific controllers

SECURITY NOTES
- Passwords are hashed with bcrypt cost 12 and hashes never leave the server.
- MySQL foreign keys and cascades protect related records.
- SQL values are parameterized; user content is escaped before UI rendering.
- Helmet CSP, same-origin session cookies, request limits, rate limiting, and generic login errors are enabled.
- SESSION_SECRET and local environment files are ignored by Git. Set secure cookies automatically in production.

ASSUMPTIONS AND NEXT STEPS
This first implementation keeps the optional RAWG integration out so the app works without external credentials. Preferred-game controls remain a possible future improvement. The MySQL session store creates its sessions table automatically at runtime.
