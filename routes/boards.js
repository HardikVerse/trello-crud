const express = require("express");

const Board = require("../models/Board");
const Task = require("../models/Task");

const isAuthenticated = require("../middleware/auth");

const {
    isOrgMember,
    isBoardMember,
    isOrgAdmin
} = require("../middleware/access");

const router = express.Router();

router.post("/organizations/:orgId/boards", isAuthenticated, isOrgMember, async (req, res) => {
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
router.get("/organizations/:orgId/boards", isAuthenticated, isOrgMember, async (req, res) => {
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
router.get("/boards/:boardId", isAuthenticated, isBoardMember, (req, res) => {
    res.status(200).json({
        board: req.board
    });
});
router.patch("/boards/:boardId", isAuthenticated, isBoardMember, isOrgAdmin, async (req, res) => {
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
router.delete("/boards/:boardId", isAuthenticated, isBoardMember, isOrgAdmin, async (req, res) => {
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


module.exports = router;