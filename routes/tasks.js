const express = require("express");

const Task = require("../models/Task");

const isAuthenticated = require("../middleware/auth");

const {
    isBoardMember,
    isTaskMember,
    isOrgAdmin
} = require("../middleware/access");

const router = express.Router();

router.post("/boards/:boardId/tasks", isAuthenticated, isBoardMember, async (req, res) => {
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
router.get("/boards/:boardId/tasks", isAuthenticated, isBoardMember, async (req, res) => {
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
router.get("/tasks/:taskId", isAuthenticated, isTaskMember, async(req, res) => {
    res.status(200).json({
        task: req.task
    })
});
router.patch("/tasks/:taskId", isAuthenticated, isTaskMember, async(req, res) => {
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
router.delete("/tasks/:taskId", isAuthenticated, isTaskMember, isOrgAdmin, async (req, res) => {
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

module.exports = router;