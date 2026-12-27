const express = require("express");

const authRoutes = require("./routes/auth");
const organizationRoutes = require("./routes/organizations");
const boardRoutes = require("./routes/boards");
const taskRoutes = require("./routes/tasks");

const app = express();

app.use(express.json());

app.use(authRoutes);
app.use(organizationRoutes);
app.use(boardRoutes);
app.use(taskRoutes);

module.exports = app;