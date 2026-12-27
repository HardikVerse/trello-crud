const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const User = require("../models/User");
const isAuthenticated = require("../middleware/auth");
const { JWT_SECRET } = require("../config/env");

const router = express.Router();


router.post("/register", async (req, res) => {
    try {
        const { username, password } = req.body ?? {};

        if (typeof username !== "string" ||
            !username.trim() ||
            typeof password !== "string" ||
            !password.trim() ||
            password.length < 8
        ) {
            return res.status(400).json({
                message: "Invalid username or password"
            });
        };

        const normalizedUsername = username.trim().toLowerCase();

        const userExist = await User.findOne({
            username: normalizedUsername
        });

        if(userExist) {
            return res.status(409).json({
                message: "User already exists"
            });
        };

        const hashedPassword = await bcrypt.hash(password, 12);

        const newUser = await User.create({
            username: normalizedUsername,
            passwordHash: hashedPassword
        });

        res.status(201).json({
            message: "Account created succesfully",
            userId: newUser._id.toString()
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "User already exists"
            });
        }
        console.error(error);
        res.status(500).json({ 
            message: "Internal server error"
        });
    };
});
router.post("/login", async (req, res) => {
    try {
        const { username, password } = req.body ?? {};

        if (typeof username !== "string" || 
            !username.trim() ||
            typeof password !== "string" ||
            !password.trim() 
        ) {
            return res.status(400).json({
                message: "Invalid username or password"
            });
        };

        const user = await User.findOne({
            username: username.trim().toLowerCase()
        });

        if (!user) {
            return res.status(401).json({
                message: "Invalid username or password"
            });
        };

        const isPassword = await bcrypt.compare(
            password,
            user.passwordHash
        );

        if (!isPassword) {
            return res.status(401).json({
                message: "Invalid username or password"
            });
        };

        const token = jwt.sign(
            { userId: user._id.toString() },
            JWT_SECRET,
            { expiresIn: "1h"}
        );

        res.status(200).json({
            message: "Login successful",
            token
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Internal server error"
        });
    };
});
router.get("/profile", isAuthenticated, (req, res) => {
    res.json({
        userId: req.userId
    });
});

module.exports = router;