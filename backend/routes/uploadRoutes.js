const express = require('express');
const multer = require('multer');
const { CloudinaryStorage } = require('multer-storage-cloudinary');
const cloudinary = require('cloudinary').v2;
const { protect } = require('../middleware/auth');
const { adminCheck } = require('../middleware/adminCheck');
const router = express.Router();

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME || process.env.CLOUDINARY_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Configure Storage
const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: 'PhoneStore',
    allowedFormats: ['jpg', 'png', 'jpeg', 'webp'],
  },
});

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // tối đa 5 MB
  fileFilter: (req, file, cb) => {
    if (ALLOWED_TYPES.includes(file.mimetype)) return cb(null, true);
    const err = new Error('Chỉ chấp nhận ảnh JPG, PNG hoặc WEBP');
    err.isFileFilter = true;
    cb(err);
  },
});

router.post('/', protect, adminCheck, (req, res) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ success: false, message: 'Ảnh tối đa 5 MB' });
      }
      if (err.isFileFilter) {
        return res.status(400).json({ success: false, message: err.message });
      }
      console.error('[Upload] error:', err);
      return res.status(500).json({ success: false, message: 'Upload thất bại' });
    }

    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded' });
    }

    // Cloudinary returns the secure url in req.file.path
    res.json({ success: true, url: req.file.path });
  });
});

module.exports = router;
