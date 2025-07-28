// Socket Server initialization file with debug logic
const express = require('express');
const app = express();
const RoomManager = require('./room-manager');

const manager = new RoomManager();

console.log("SketchSync Server Initialized with RoomManager");
