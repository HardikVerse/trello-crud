const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
require("dotenv").config();


const app = express();
const JWT_SECRET = process.env.JWT_SECRET; 

app.use(express.json());

if (!JWT_SECRET) {
    console.error("JWT_SECRET is missing");
    process.exit(1);
};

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
        console.error(error);
        res.status(401).json({
            message: "Invalid token"
        });
    };
};

const isOrgMember = async (req, res, next) => {
    try {
        const userId = req.userId;
        const orgId = req.params.orgId;

        const orgIdValid = mongoose.isObjectIdOrHexString(orgId);

        if(!orgIdValid) {
            return res.status(400).json({
                message: "Invalid organization"
            });
        };

        const organization = await Organisation.findOne({
            _id: orgId,
            members: userId
        });

        if (!organization) {
            return res.status(404).json({
                message: "Organization not found"
            });
        };

        req.organization = organization;
        next();
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Internal server error"
        });
    };
};

const isBoardMember = async (req, res, next) => {
    try {
        const userId = req.userId;
        const boardId = req.params.boardId;

        if (!mongoose.isObjectIdOrHexString(boardId)) {
            return res.status(400).json({
                message: "Invalid board ID"
            });
        }
        const board = await Board.findOne({
            _id: boardId
        });

        if(!board) {
            return res.status(404).json({
                message: "Board not found"
            });
        };

        const orgId = board.org;

        const organization = await Organisation.findOne({
            _id: orgId,
            members: userId
        });

        if(!organization) {
            return res.status(404).json({
                message: "Board not found"
            });
        };

        req.organization = organization;
        req.board = board;

        next();
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Internal server error"
        });
    };
};

const isTaskMember = async (req, res, next) => {
    try {
        const userId = req.userId;
        const taskId = req.params.taskId;

        if(!mongoose.isObjectIdOrHexString(taskId)) {
            return res.status(400).json({
                message: "Invalid task ID"
            });
        };

        const task = await Task.findOne({
            _id: taskId
        });

        if(!task) {
            return res.status(404).json({
                message: "Task not found"
            });
        };

        const board = await Board.findOne({
            _id: task.board
        });

        if (!board) {
            return res.status(404).json({
                message: "Task not found"
            });
        };

        const organization = await Organisation.findOne({
            _id: board.org,
            members: userId
        });

        if(!organization) {
            return res.status(404).json({
                message: "Task not found"
            });
        };

        req.organization = organization;
        req.board = board;
        req.task = task;
        next();

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Internal server error"
        });
    };
};

const isOrgAdmin = (req, res, next) => {
    try {
        const isAdmin = req.organization.admin.some(id => id.toString() === req.userId);

        if (!isAdmin) {
            return res.status(403).json({
                message: "User is not an admin"
            });
        };

        next();
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "internal server error"
        })
    }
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
app.patch("/organizations/:orgId", isAuthenticated, isOrgMember, isOrgAdmin, async (req, res,) => {
    try {  
        const {orgName, description } = req.body ?? {};
        const updates = {};

        if (orgName !== undefined) {
            if (typeof orgName !== "string" ||
                !orgName.trim()
            ) {
                return res.status(400).json({
                    message: "Invalid organization name"
                }); 
            };

            updates.orgName = orgName.trim();
        };

        if (description !== undefined) {
            if(typeof description !== "string" || !description.trim()) {
                return res.status(400).json({
                    message: "Invalid description"
                });
            };

            updates.description = description.trim();
        };

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                message: "No fields to update"
            });
        };

        Object.assign(req.organization, updates);

        await req.organization.save();

        res.status(200).json({
            message: "Organization Updated succesfully",
            organization: req.organization
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Internal server error"
        });
    };
});
app.delete("/organizations/:orgId", isAuthenticated, isOrgMember, isOrgAdmin, async (req, res) => {
    try {
        const orgId = req.organization._id;
        const boards = await Board.find({
            org: orgId
        }).select("_id");

        const boardIds = boards.map(board => board._id);

        await Task.deleteMany({
            board: { $in: boardIds}
        });

        await Board.deleteMany({
            org: orgId
        });

        await req.organization.deleteOne();

        res.status(200).json({
            message: "Organization deleted succesfully"
        });
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            message: "Internal server error"
        });
    };
});
app.get("/organizations/:orgId", isAuthenticated, isOrgMember, (req, res) => {
    res.status(200).json({
        organization: req.organization
    });
});
app.post("/organizations/:orgId/members", isAuthenticated, isOrgMember, isOrgAdmin, async (req, res) => {
    try {
        const orgId = req.params.orgId;
        const { username } = req.body ?? {};

        if (typeof username !== "string" || !username.trim()) {
            return res.status(400).json({
                message: "Invalid username"
            });
        };

        const normalizedUsername = username.trim().toLowerCase();

        const user = await User.findOne({
        username: normalizedUsername 
        });

        if (!user) {
            return res.status(404).json({
                message: "No user exists"
            });
        };

        const result = await Organisation.updateOne(
            { _id: orgId },
            { $addToSet: { members: user._id }}
        );

        if (!result.acknowledged) {
            return res.status(500).json({
                message: "Database error"
            });
        };

        if (!result.matchedCount) {
            return res.status(404).json({
                message: "Organization not found"
            });
        };

        if (!result.modifiedCount) {
            return res.status(409).json({
                message: "User is already a member"
            });
        };

        res.status(201).json({
            message: "Member added successfully"
        })
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Internal server error"
        });
    };
});
app.delete("/organizations/:orgId/members/:memberId", isAuthenticated, isOrgMember, isOrgAdmin, async (req, res) => {
    try {
        const orgId = req.params.orgId;
        const memberId = req.params.memberId;

        const memberIdValid = mongoose.isObjectIdOrHexString(memberId);

        if(!memberIdValid) {
            return res.status(400).json({
                message: "Invalid member"
            });
        };
         
        const memberAdmin = req.organization.admin.some(id => id.equals(memberId));
        
        if (memberAdmin) {
            return res.status(403).json({
                message: "Member is an admin"
            });
        };
        
        const result = await Organisation.updateOne(
            { _id: orgId },
            { $pull: { members: memberId } }
        );
        
        if (!result.acknowledged) {
                return res.status(500).json({
                    message: "Database error"
                });
            };

        if (!result.matchedCount) {
            return res.status(404).json({
                message: "Organization not found"
            });
        };

        if (!result.modifiedCount) {
            return res.status(404).json({
                message: "Member not found"
            });
        };

        res.status(200).json({
            message: "Member removed succesfully"
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Internal server error"
        }); 
    };
});

app.post("/organizations/:orgId/boards", isAuthenticated, isOrgMember, async (req, res) => {
    try {
        const { boardName } = req.body ?? {};

        if(typeof boardName !== "string" ||
            !boardName.trim()
        ) {
            return res.status(400).json({
                message: "Invalid Board Name"
            })
        };

        const normalizedBoardName = boardName.trim();

        const newBoard = await Board.create({
            boardName: normalizedBoardName,
            org: req.organization._id
        });

        res.status(201).json({
            message: "Board Created Succesfully",
            newBoard
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Internal server error"
        });
    };
});

app.get("/organizations/:orgId/boards", isAuthenticated, isOrgMember, async (req, res) => {
    try {
        const boards = await Board.find({
            org: req.organization._id
        });

        res.status(200).json({
            boards
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Internal server error"
        });
    };
});

app.get("/boards/:boardId", isAuthenticated, isBoardMember, (req, res) => {
    res.status(200).json({
        board: req.board
    });
});
app.patch("/boards/:boardId", isAuthenticated, isBoardMember, isOrgAdmin, async (req, res) => {
    try {
        const { boardName } = req.body ?? {};

        if (boardName !== undefined) {
            if (typeof boardName !== "string" ||
                !boardName.trim()
            ) {
                return res.status(400).json({
                    message: "Invalid Board Name"
                });
            };
            req.board.boardName = boardName.trim();

            await req.board.save();

            res.status(200).json({
                message: "Board Name updated succesfully"
            });

        } else {
            return res.status(400).json({
                message: "No field to update"
            });
        };
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Internal server error"
        });
    }
});
app.delete("/boards/:boardId", isAuthenticated, isBoardMember, isOrgAdmin, async (req, res) => {
    try {
        await Task.deleteMany({
            board: req.board._id
        });

        await req.board.deleteOne();

        res.status(200).json({
            message: "Deleted succesfully"
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Internal server error"
        });
    };
});

app.post("/boards/:boardId/tasks", isAuthenticated, isBoardMember, async (req, res) => {
    try {
        const { taskName } = req.body ?? {};

        if (typeof taskName !== "string" ||
            !taskName.trim()
        ) {
            return res.status(400).json({
                message: "Invalid task"
            });
        };

        const normalizedTask = taskName.trim();

        const newTask = await Task.create({
            taskName: normalizedTask,
            board: req.board._id
        });

        res.status(201).json({
            task: newTask
        });
    } catch(error) {
        console.error(error);
        return res.status(500).json({
            message: "Internal server error"
        });
    };
});
app.get("/boards/:boardId/tasks", isAuthenticated, isBoardMember, async (req, res) => {
    try {
        const tasks = await Task.find({
            board: req.board._id
        });

        res.status(200).json({
            tasks
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Internal server error"
        });  
    };
});

app.get("/tasks/:taskId", isAuthenticated, isTaskMember, async(req, res) => {
    res.status(200).json({
        task: req.task
    })
});

app.patch("/tasks/:taskId", isAuthenticated, isTaskMember, async(req, res) => {
    try {
        const { taskName, status } = req.body ?? {};
        const updates = {};
        const validStatuses = ["up_next", "in_progress", "done"];

        if (taskName !== undefined) {
            if (typeof taskName !== "string" || 
                !taskName.trim()
            ) {
                return res.status(400).json({
                    message: "Invalid task name"
                });
            };

            updates.taskName = taskName.trim();
        };

        if (status !== undefined) {
            if(!validStatuses.includes(status)) {
                return res.status(400).json({
                    message: "Invalid task status"
                });
            };

            updates.status = status;
        };

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                message: "No fields to update"
            });
        };

        Object.assign(req.task, updates);
        
        await req.task.save();

        res.status(200).json({
            message: "Task updated succesfully",
            task: req.task
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Internal server error"
        });  
    };
});

app.delete("/tasks/:taskId", isAuthenticated, isTaskMember, isOrgAdmin, async (req, res) => {
    try {
        await req.task.deleteOne();
        res.status(200).json({
            message: "Task deleted succesfully"
        });      
    } catch (error) {
        console.error(error);
        res.status(500).json({
            message: "Internal server error"
        });
    };
});
startServer();
