# CampusVerse
Your campus. Your people. Your world. A private student network for ISMT College.

## Download Desktop App
* **Windows (10 / 11):** [Download CampusVerse.Setup.1.0.0.exe](https://github.com/sugal-darlami/CAMPUSVERSE/releases)
* **macOS (Apple Silicon):** [Download CampusVerse-1.0.0-arm64.dmg](https://github.com/sugal-darlami/CAMPUSVERSE/releases)



## What works in this first version
Registration, admin-approval verification, login/logout (server sessions, bcrypt, HTTP-only cookie),
home feed with pagination, posts, edit/delete, likes, comments, anonymous posts and comments
(authors never exposed by the API), reporting, and a staff panel to approve students and resolve reports.

## Setup
1. Install Node 18+ and MySQL 8. Check: `node -v` and `mysql --version`
2. Create the database (from the project root): `mysql -u root -p < database/schema.sql`
3. Create an app DB user (inside the mysql shell):
   `CREATE USER 'campusverse_app'@'localhost' IDENTIFIED BY 'your_password';`
   `GRANT SELECT,INSERT,UPDATE,DELETE,CREATE ON campusverse.* TO 'campusverse_app'@'localhost';`
   (the session store creates its own table on first run, hence CREATE)
4. Server (from `server/`): `cp .env.example .env`, edit it (DB password, long random SESSION_SECRET), then
   `npm install` and `npm run dev`
5. Make your admin (from `server/`): `node scripts/createAdmin.js you@email.com adminname "StrongPass123"`
6. Client (from `client/`): `npm install` and `npm run dev`, then open http://localhost:5173

## Test it
Register a student -> log in as admin -> /admin -> Approve -> log in as the student -> post, comment, post anonymously
(check the Network tab: anonymous responses have no username), report a post, then remove it from /admin.
