require("dotenv").config();

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
    console.error("JWT_SECRET is missing");
    process.exit(1);
}

module.exports = { JWT_SECRET };