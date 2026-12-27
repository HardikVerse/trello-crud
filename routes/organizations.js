const express = require("express");
const mongoose = require("mongoose");

const User = require("../models/User");
const Organisation = require("../models/Organisation");
const Board = require("../models/Board");
const Task = require("../models/Task");

const isAuthenticated = require("../middleware/auth");

const {
    isOrgMember,
    isOrgAdmin
} = require("../middleware/access");

const router = express.Router();


router.post("/organizations", isAuthenticated, async (req, res) => {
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
router.get("/organizations", isAuthenticated, async (req, res) => {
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
router.patch("/organizations/:orgId", isAuthenticated, isOrgMember, isOrgAdmin, async (req, res,) => {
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
router.delete("/organizations/:orgId", isAuthenticated, isOrgMember, isOrgAdmin, async (req, res) => {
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
router.get("/organizations/:orgId", isAuthenticated, isOrgMember, (req, res) => {
    res.status(200).json({
        organization: req.organization
    });
});
router.post("/organizations/:orgId/members", isAuthenticated, isOrgMember, isOrgAdmin, async (req, res) => {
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
router.delete("/organizations/:orgId/members/:memberId", isAuthenticated, isOrgMember, isOrgAdmin, async (req, res) => {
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

module.exports = router;