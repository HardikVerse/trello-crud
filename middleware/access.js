const mongoose = require("mongoose");

const Organisation = require("../models/Organisation");
const Board = require("../models/Board");
const Task = require("../models/Task");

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


module.exports = {
    isOrgMember,
    isBoardMember,
    isTaskMember,
    isOrgAdmin
};