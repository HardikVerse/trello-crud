const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const { JWT_SECRET } = require("../config/env");

const isAuthenticated = (req, res, next) => {
    try {
        const authHead = req.headers.authorization;

        if(!authHead || !authHead.startsWith("Bearer ")) {
            return res.status(401).json({
                message: "Missing or Invalid Authorization Header"
            });
        };

        const token = authHead.split(" ")[1];
        
        const decode = jwt.verify(token, JWT_SECRET, 
            { algorithms: ["HS256"] }
        );

        if (!mongoose.isObjectIdOrHexString(decode.userId)) {
            return res.status(401).json({
                message: "Invalid token payload"
            });
        }
        req.userId = decode.userId; 
        next();

    } catch (error) {
        console.error(error);
        res.status(401).json({
            message: "Invalid token"
        });
    };
};

module.exports = isAuthenticated;

