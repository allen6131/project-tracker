const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const router = express.Router();

// Configure multer for logo uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '..', 'uploads', 'logos');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'logo-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|svg/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only image files (jpeg, jpg, png, gif, svg) are allowed'));
    }
  }
});

// Apply authentication to all routes
router.use(authenticateToken);

// GET /api/company-profile - Get company profile
router.get('/', async (req, res) => {
  try {
    const result = await req.app.locals.db.query(
      'SELECT * FROM company_profiles ORDER BY id DESC LIMIT 1'
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Company profile not found' });
    }
    
    res.json({ profile: result.rows[0] });
  } catch (error) {
    console.error('Get company profile error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// PUT /api/company-profile - Update company profile (admin only)
router.put('/', requireAdmin, upload.single('logo'), [
  body('company_name')
    .optional()
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Company name must be between 1 and 255 characters'),
  body('email')
    .optional()
    .trim()
    .isEmail()
    .withMessage('Invalid email address'),
  body('website')
    .optional()
    .trim()
    .isURL()
    .withMessage('Invalid website URL'),
  body('phone')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Phone number must not exceed 50 characters'),
  body('address')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Address must not exceed 500 characters'),
  body('city')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('City must not exceed 100 characters'),
  body('state')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('State must not exceed 100 characters'),
  body('postal_code')
    .optional()
    .trim()
    .isLength({ max: 20 })
    .withMessage('Postal code must not exceed 20 characters'),
  body('country')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Country must not exceed 100 characters'),
  body('tax_id')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Tax ID must not exceed 100 characters'),
  body('footer_text')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Footer text must not exceed 1000 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    // Check if profile exists
    const checkResult = await req.app.locals.db.query(
      'SELECT * FROM company_profiles ORDER BY id DESC LIMIT 1'
    );
    
    let profileId;
    let oldLogoPath = null;
    
    if (checkResult.rows.length === 0) {
      // Create new profile
      const createResult = await req.app.locals.db.query(
        'INSERT INTO company_profiles (company_name, created_by) VALUES ($1, $2) RETURNING id',
        ['AmpTrack', req.user.userId]
      );
      profileId = createResult.rows[0].id;
    } else {
      profileId = checkResult.rows[0].id;
      oldLogoPath = checkResult.rows[0].logo_path;
    }

    // Build update query
    const updates = {};
    const allowedFields = [
      'company_name', 'address', 'city', 'state', 'postal_code',
      'country', 'phone', 'email', 'website', 'tax_id', 'footer_text'
    ];
    
    allowedFields.forEach(field => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    // Handle logo upload
    if (req.file) {
      updates.logo_path = req.file.path;
      updates.logo_url = `/uploads/logos/${req.file.filename}`;
      
      // Delete old logo if exists
      if (oldLogoPath && fs.existsSync(oldLogoPath)) {
        fs.unlinkSync(oldLogoPath);
      }
    }

    // If no updates, return current profile
    if (Object.keys(updates).length === 0) {
      return res.json({ 
        message: 'No changes made',
        profile: checkResult.rows[0] 
      });
    }

    // Build dynamic update query
    const setClause = Object.keys(updates).map((key, index) => `${key} = $${index + 1}`).join(', ');
    const values = Object.values(updates);
    values.push(profileId);

    const query = `
      UPDATE company_profiles 
      SET ${setClause}, updated_at = CURRENT_TIMESTAMP 
      WHERE id = $${values.length} 
      RETURNING *
    `;

    const result = await req.app.locals.db.query(query, values);

    res.json({
      message: 'Company profile updated successfully',
      profile: result.rows[0]
    });

  } catch (error) {
    console.error('Update company profile error:', error);
    
    // Clean up uploaded file if there was an error
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    res.status(500).json({ message: 'Internal server error' });
  }
});

// DELETE /api/company-profile/logo - Remove company logo (admin only)
router.delete('/logo', requireAdmin, async (req, res) => {
  try {
    const result = await req.app.locals.db.query(
      'SELECT logo_path FROM company_profiles ORDER BY id DESC LIMIT 1'
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({ message: 'Company profile not found' });
    }
    
    const logoPath = result.rows[0].logo_path;
    
    // Delete logo file if exists
    if (logoPath && fs.existsSync(logoPath)) {
      fs.unlinkSync(logoPath);
    }
    
    // Update database
    await req.app.locals.db.query(
      'UPDATE company_profiles SET logo_path = NULL, logo_url = NULL WHERE id = $1',
      [result.rows[0].id]
    );
    
    res.json({ message: 'Logo removed successfully' });
    
  } catch (error) {
    console.error('Delete logo error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

module.exports = router; 