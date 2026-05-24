const express = require('express');
const router = express.Router();
const { login, getMe, getUsers, createUser, updateUser, deleteUser, seedAdmin, resetUserData, updateProfile } = require('../controller/AuthController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

// Public
router.post('/login', login);
router.post('/seed-admin', seedAdmin); // one-time setup only

// Authenticated
router.get('/me', protect, getMe);
router.put('/profile', protect, updateProfile);
router.delete('/reset-data', protect, resetUserData);

// Admin only
router.get('/users', protect, adminOnly, getUsers);
router.post('/users', protect, adminOnly, createUser);
router.put('/users/:id', protect, adminOnly, updateUser);
router.delete('/users/:id', protect, adminOnly, deleteUser);

module.exports = router;
