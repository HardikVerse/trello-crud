const mongoose = require("mongoose");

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

const Organisation = mongoose.model("Organisation", organisationSchema);

module.exports = Organisation;