const mongoose = require("mongoose");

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

const Board = mongoose.model("Board", boardSchema);

module.exports = Board;