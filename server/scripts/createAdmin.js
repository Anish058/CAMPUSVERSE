// Usage (from /server): node scripts/createAdmin.js you@email.com yourusername "YourPassword123"
require('dotenv').config();
const bcrypt = require('bcrypt');
const pool = require('../config/db');
(async () => {
  const [email, username, password] = process.argv.slice(2);
  if (!email || !username || !password) { console.log('Usage: node scripts/createAdmin.js email username password'); process.exit(1); }
  await pool.query(`INSERT INTO users (full_name, username, email, password_hash, course, semester, role, status)
                    VALUES (?,?,?,?,?,?, 'admin', 'verified')`, ['Administrator', username, email.toLowerCase(), await bcrypt.hash(password, 12), 'Staff', 1]);
  console.log('Admin created.'); process.exit(0);
})().catch((e) => { console.error(e.message); process.exit(1); });
