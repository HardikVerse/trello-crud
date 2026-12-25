const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
require("dotenv").config();


const app = express();
const JWT_SECRET = process.env.JWT_SECRET; 

app.use(express.json());

const startServer = async () => {
    try {
        await mongoose.connect("mongodb://127.0.0.1:27017/trello");
        console.log("Database connnected");

        app.listen(3000, ()=> {
            console.log("Server runnning on port 3000");
        });
    } catch (error) {
        console.error("Database connection failed,", error.message);
        process.exit(1) // 1 represents failure and 0 is for success
    };
};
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
        console.log(error);
        res.status(401).json({
            message: "Invalid token"
        });
    };
};

// Database 

const userSchema = new mongoose.Schema({
    username: {
        type: String,
        required: true,
        unique: true
    },
    passwordHash: {
        type: String,
        required: true
    }
});
const organisationSchema = new mongoose.Schema({
    orgName: {
        type: String,
        required: true,
    },
    description: {
        type: String,
        required: true
    },
    admin: {
        type: [mongoose.Schema.Types.ObjectId], //Maybe a org have multiple admin
        ref: "User",
        required: true,
    },
    members: {
        type: [mongoose.Schema.Types.ObjectId],
        ref: "User",
        required: true
    }
});
const boardSchema = new mongoose.Schema({
    boardName: {
        type: String,
        required: true,
    },
    org: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Organisation",
        required: true
    }
});
const taskSchema = new mongoose.Schema({
    taskName: {
        type: String,
        required: true
    },
    status: {
        type: String,
        enum: ["up_next", "in_progress", "done"],
        default: "up_next",
        required: true
    },
    board: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Board",
        required: true
    }
});

const User = mongoose.model("User", userSchema);
const Organisation = mongoose.model("Organisation", organisationSchema);
const Board = mongoose.model("Board", boardSchema);
const Task = mongoose.model("Task", taskSchema);

app.post("/register", async (req, res) => {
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
app.post("/login", async (req, res) => {
    try {
        const { username, password } = req.body ?? {};

        if (typeof username !== "string" || 
            !username.trim() ||
            typeof password !== "string" ||
            !password.trim() 
        ) {
            return res.status(401).json({
                message: "Invalid username or password"
            });
        };

        const user = await User.findOne({
            username: username.trim().toLowerCase()
        });

        if (!user) {
            return res.status(401).json({
                message: "Invalid username"
            });
        };

        const isPassword = await bcrypt.compare(
            password,
            user.passwordHash
        );

        if (!isPassword) {
            return res.status(401).json({
                message: "Invalid password"
            });
        };

        const token = jwt.sign(
            { userId: user._id.toString() },
            JWT_SECRET,
            { expiresIn: "1h"}
        );

        res.status(200).json({
            message: "Login succesfull",
            token
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Internal server error"
        });
    };
});
app.get("/profile", isAuthenticated, (req, res) => {
    res.json({
        userId: req.userId
    });
});

app.post("/organizations", isAuthenticated, async (req, res) => {
    try {
        const userId = req.userId;
        const { orgName, description } = req.body ?? {};

        if (typeof orgName !== "string" ||
            typeof description !== "string" ||
            !orgName.trim() ||
            !description.trim()
        ) {
            return res.status(400).json({
                message: "Invalid organziation name or description."
            });  
        };

        const normalizedOrgName = orgName.trim();
        const normalizedDescription = description.trim();

        const newOrg = await Organisation.create({
            orgName: normalizedOrgName,
            description: normalizedDescription,
            admin: [userId],
            members: [userId]
        });

        res.status(201).json({
            message: "Organization created succesfully",
            orgId: newOrg._id.toString()
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Internal server error"
        });
    };
});
app.get("/organizations", isAuthenticated, async (req, res) => {
    try {
        const userId = req.userId;
        console.log(userId);

        const userOrgs = await Organisation.find({
            members: userId
        });

        res.status(200).json({
            userOrgs
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Internal server error"
        });
    };
});

app.post("/organization/:orgId/boards", isAuthenticated, (req, res) => {
    
});



startServer();
