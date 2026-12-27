const mongoose = require("mongoose");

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

const Task = mongoose.model("Task", taskSchema);

module.exports = Task;