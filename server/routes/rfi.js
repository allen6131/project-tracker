const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticateToken } = require('../middleware/auth');
const EmailService = require('../services/emailService');
const PDFService = require('../services/pdfService');
const router = express.Router();

// POST /api/rfi/create - Create RFI (draft or send immediately)
router.post('/create', [
  authenticateToken,
  body('project_id').isInt().withMessage('Project ID must be an integer'),
  body('customer_id').isInt().withMessage('Customer ID must be an integer'),
  body('contact_id').isInt().withMessage('Contact ID must be an integer'),
  body('subject').trim().notEmpty().withMessage('Subject is required').isLength({ max: 200 }).withMessage('Subject must be 200 characters or less'),
  body('message').trim().notEmpty().withMessage('Message is required').isLength({ max: 5000 }).withMessage('Message must be 5000 characters or less'),
  body('priority').optional().isIn(['low', 'medium', 'high']).withMessage('Priority must be low, medium, or high'),
  body('response_needed_by').optional().isISO8601().withMessage('Response needed by must be a valid date'),
  body('action').isIn(['draft', 'send']).withMessage('Action must be either draft or send'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ message: 'Validation errors', errors: errors.array() });
    }

    const { project_id, customer_id, contact_id, subject, message, priority = 'medium', response_needed_by, action } = req.body;

    // Verify project exists and user has access
    const projectResult = await req.app.locals.db.query(
      'SELECT p.*, c.name as customer_name FROM projects p LEFT JOIN customers c ON p.customer_id = c.id WHERE p.id = $1',
      [project_id]
    );

    if (projectResult.rows.length === 0) {
      return res.status(404).json({ message: 'Project not found' });
    }

    const project = projectResult.rows[0];

    // Verify customer exists and is associated with the project
    const customerResult = await req.app.locals.db.query(
      'SELECT * FROM customers WHERE id = $1',
      [customer_id]
    );

    if (customerResult.rows.length === 0) {
      return res.status(404).json({ message: 'Customer not found' });
    }

    const customer = customerResult.rows[0];

    // Verify contact exists and belongs to the customer
    const contactResult = await req.app.locals.db.query(
      'SELECT * FROM contacts WHERE id = $1 AND customer_id = $2',
      [contact_id, customer_id]
    );

    if (contactResult.rows.length === 0) {
      return res.status(404).json({ message: 'Contact not found or does not belong to this customer' });
    }

    const contact = contactResult.rows[0];

    if (!contact.email) {
      return res.status(400).json({ message: 'Contact does not have an email address' });
    }

    // Get sender information
    const senderResult = await req.app.locals.db.query(
      'SELECT username, email FROM users WHERE id = $1',
      [req.user.userId]
    );

    const sender = senderResult.rows[0];

    // Determine initial status based on action
    const initialStatus = action === 'draft' ? 'draft' : 'sent';

    // Create RFI record in database
    const rfiResult = await req.app.locals.db.query(
      `INSERT INTO rfis (project_id, customer_id, contact_id, sent_by, subject, message, priority, response_needed_by, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())
       RETURNING *`,
      [project_id, customer_id, contact_id, req.user.userId, subject, message, priority, response_needed_by, initialStatus]
    );

    const rfi = rfiResult.rows[0];

    // If action is 'send', send the email immediately
    if (action === 'send') {
      try {
        await EmailService.sendRFIEmail({
          project,
          customer,
          contact,
          sender,
          rfi: {
            id: rfi.id,
            subject,
            message,
            priority,
            response_needed_by,
            created_at: rfi.created_at
          }
        });

        // Update RFI status to sent and set sent_at
        await req.app.locals.db.query(
          'UPDATE rfis SET status = $1, sent_at = NOW() WHERE id = $2',
          ['sent', rfi.id]
        );

        res.json({ 
          message: 'RFI email sent successfully',
          rfi_id: rfi.id
        });

      } catch (emailError) {
        console.error('Failed to send RFI email:', emailError);
        
        // Update RFI status to failed
        await req.app.locals.db.query(
          'UPDATE rfis SET status = $1, error_message = $2 WHERE id = $3',
          ['failed', emailError.message, rfi.id]
        );

        res.status(500).json({ message: 'Failed to send RFI email: ' + emailError.message });
      }
    } else {
      // Action is 'draft', just return success
      res.json({ 
        message: 'RFI saved as draft successfully',
        rfi_id: rfi.id
      });
    }

  } catch (error) {
    console.error('Create RFI error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// POST /api/rfi/send/:id - Send an existing draft RFI
router.post('/send/:id', [
  authenticateToken,
  body('recipient_email').optional().isEmail().withMessage('Recipient email must be valid'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ message: 'Validation errors', errors: errors.array() });
    }

    const rfiId = parseInt(req.params.id);
    if (isNaN(rfiId)) {
      return res.status(400).json({ message: 'Invalid RFI ID' });
    }

    // Get RFI with related data
    const rfiResult = await req.app.locals.db.query(
      `SELECT r.*, p.name as project_name, p.address as project_address,
              c.name as customer_name, ct.first_name, ct.last_name, ct.email as contact_email,
              u.username as sender_name, u.email as sender_email
       FROM rfis r
       JOIN projects p ON r.project_id = p.id
       JOIN customers c ON r.customer_id = c.id
       JOIN contacts ct ON r.contact_id = ct.id
       JOIN users u ON r.sent_by = u.id
       WHERE r.id = $1`,
      [rfiId]
    );

    if (rfiResult.rows.length === 0) {
      return res.status(404).json({ message: 'RFI not found' });
    }

    const rfi = rfiResult.rows[0];

    // Check if user owns this RFI or is admin
    if (rfi.sent_by !== req.user.userId && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'You can only send your own RFIs' });
    }

    // Check if RFI is in draft status
    if (rfi.status !== 'draft') {
      return res.status(400).json({ message: 'Only draft RFIs can be sent' });
    }

    const contactEmail = req.body.recipient_email || rfi.contact_email;
    if (!contactEmail) {
      return res.status(400).json({ message: 'Contact email is required' });
    }

    // Prepare data for email service
    const project = {
      id: rfi.project_id,
      name: rfi.project_name,
      address: rfi.project_address
    };

    const customer = {
      id: rfi.customer_id,
      name: rfi.customer_name
    };

    const contact = {
      id: rfi.contact_id,
      first_name: rfi.first_name,
      last_name: rfi.last_name,
      email: contactEmail
    };

    const sender = {
      username: rfi.sender_name,
      email: rfi.sender_email
    };

    // Send email
    try {
      await EmailService.sendRFIEmail({
        project,
        customer,
        contact,
        sender,
        rfi: {
          id: rfi.id,
          subject: rfi.subject,
          message: rfi.message,
          priority: rfi.priority,
          response_needed_by: rfi.response_needed_by,
          created_at: rfi.created_at
        }
      });

      // Update RFI status to sent
      await req.app.locals.db.query(
        'UPDATE rfis SET status = $1, sent_at = NOW(), updated_at = NOW() WHERE id = $2',
        ['sent', rfiId]
      );

      res.json({ 
        message: 'RFI sent successfully',
        rfi_id: rfiId
      });

    } catch (emailError) {
      console.error('Failed to send RFI email:', emailError);
      
      // Update RFI status to failed
      await req.app.locals.db.query(
        'UPDATE rfis SET status = $1, error_message = $2, updated_at = NOW() WHERE id = $3',
        ['failed', emailError.message, rfiId]
      );

      res.status(500).json({ message: 'Failed to send RFI email: ' + emailError.message });
    }

  } catch (error) {
    console.error('Send RFI error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// PUT /api/rfi/:id - Update RFI (only drafts can be updated)
router.put('/:id', [
  authenticateToken,
  body('subject').optional().trim().isLength({ max: 200 }).withMessage('Subject must be 200 characters or less'),
  body('message').optional().trim().isLength({ max: 5000 }).withMessage('Message must be 5000 characters or less'),
  body('priority').optional().isIn(['low', 'medium', 'high']).withMessage('Priority must be low, medium, or high'),
  body('response_needed_by').optional().isISO8601().withMessage('Response needed by must be a valid date'),
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ message: 'Validation errors', errors: errors.array() });
    }

    const rfiId = parseInt(req.params.id);
    if (isNaN(rfiId)) {
      return res.status(400).json({ message: 'Invalid RFI ID' });
    }

    const { subject, message, priority, response_needed_by } = req.body;

    // Get current RFI
    const rfiResult = await req.app.locals.db.query(
      'SELECT * FROM rfis WHERE id = $1',
      [rfiId]
    );

    if (rfiResult.rows.length === 0) {
      return res.status(404).json({ message: 'RFI not found' });
    }

    const rfi = rfiResult.rows[0];

    // Check if user owns this RFI or is admin
    if (rfi.sent_by !== req.user.userId && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'You can only edit your own RFIs' });
    }

    // Check if RFI is in draft status
    if (rfi.status !== 'draft') {
      return res.status(400).json({ message: 'Only draft RFIs can be edited' });
    }

    // Build update query dynamically
    const updates = {};
    if (subject !== undefined) updates.subject = subject;
    if (message !== undefined) updates.message = message;
    if (priority !== undefined) updates.priority = priority;
    if (response_needed_by !== undefined) updates.response_needed_by = response_needed_by || null;

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: 'No valid fields to update' });
    }

    const setClause = Object.keys(updates).map((key, index) => `${key} = $${index + 1}`).join(', ');
    const values = Object.values(updates);
    values.push(rfiId);

    const query = `
      UPDATE rfis 
      SET ${setClause}, updated_at = NOW() 
      WHERE id = $${values.length} 
      RETURNING *
    `;

    const result = await req.app.locals.db.query(query, values);

    res.json({
      message: 'RFI updated successfully',
      rfi: result.rows[0]
    });

  } catch (error) {
    console.error('Update RFI error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// GET /api/rfi/project/:projectId - Get RFI history for a project
router.get('/project/:projectId', authenticateToken, async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    
    if (isNaN(projectId)) {
      return res.status(400).json({ message: 'Invalid project ID' });
    }

    // Verify project exists and user has access
    const projectResult = await req.app.locals.db.query(
      'SELECT id FROM projects WHERE id = $1',
      [projectId]
    );

    if (projectResult.rows.length === 0) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Get RFI history with customer and contact info
    const rfisResult = await req.app.locals.db.query(
      `SELECT 
        r.*,
        c.name as customer_name,
        co.first_name,
        co.last_name,
        co.email as contact_email,
        u.username as sent_by_username
      FROM rfis r
      LEFT JOIN customers c ON r.customer_id = c.id
      LEFT JOIN contacts co ON r.contact_id = co.id
      LEFT JOIN users u ON r.sent_by = u.id
      WHERE r.project_id = $1
      ORDER BY r.created_at DESC`,
      [projectId]
    );

    res.json({ rfis: rfisResult.rows });

  } catch (error) {
    console.error('Get RFI history error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// GET /api/rfi - Global RFI listing with basic pagination
router.get('/', authenticateToken, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    const search = (req.query.search || '').trim();
    const status = (req.query.status || '').trim();

    const where = [];
    const params = [];
    const countParams = [];

    if (search) {
      where.push(`(r.subject ILIKE $${params.length + 1} OR r.message ILIKE $${params.length + 1})`);
      params.push(`%${search}%`);
      countParams.push(`%${search}%`);
    }
    if (status && ['draft','sent','responded','closed','failed'].includes(status)) {
      where.push(`r.status = $${params.length + 1}`);
      params.push(status);
      countParams.push(status);
    }

    let baseQuery = `
      FROM rfis r
      LEFT JOIN customers c ON r.customer_id = c.id
      LEFT JOIN contacts co ON r.contact_id = co.id
      LEFT JOIN users u ON r.sent_by = u.id
      LEFT JOIN projects p ON r.project_id = p.id
    `;
    if (where.length) {
      baseQuery += ' WHERE ' + where.join(' AND ');
    }

    const dataQuery = `
      SELECT r.*, c.name as customer_name, co.first_name, co.last_name, co.email as contact_email,
             u.username as sent_by_username, p.name as project_name ${baseQuery}
      ORDER BY r.created_at DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;
    const countQuery = `SELECT COUNT(*) ${baseQuery}`;

    const [dataRes, countRes] = await Promise.all([
      req.app.locals.db.query(dataQuery, [...params, limit, offset]),
      req.app.locals.db.query(countQuery, countParams)
    ]);

    const total = parseInt(countRes.rows[0].count || '0', 10);
    const totalPages = Math.max(1, Math.ceil(total / limit));

    res.json({
      rfis: dataRes.rows,
      pagination: {
        currentPage: page,
        totalPages,
        totalRFIs: total,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1
      }
    });
  } catch (error) {
    console.error('Get RFIs error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// GET /api/rfi/:id/pdf - Generate and stream RFI PDF
router.get('/:id/pdf', authenticateToken, async (req, res) => {
  try {
    const rfiId = parseInt(req.params.id);
    if (isNaN(rfiId)) return res.status(400).json({ message: 'Invalid RFI ID' });

    const rfiRes = await req.app.locals.db.query(
      `SELECT r.*, p.name as project_name, p.address as project_address,
              c.name as customer_name, co.first_name, co.last_name,
              u.username as sent_by_username
       FROM rfis r
       LEFT JOIN projects p ON r.project_id = p.id
       LEFT JOIN customers c ON r.customer_id = c.id
       LEFT JOIN contacts co ON r.contact_id = co.id
       LEFT JOIN users u ON r.sent_by = u.id
       WHERE r.id = $1`,
      [rfiId]
    );
    if (rfiRes.rows.length === 0) return res.status(404).json({ message: 'RFI not found' });
    const rfi = rfiRes.rows[0];

    const pdf = await PDFService.generateRFIPDF(rfi, req.app.locals.db);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="rfi-${rfi.id}.pdf"`);
    return res.send(pdf);
  } catch (error) {
    console.error('RFI PDF error:', error);
    res.status(500).json({ message: 'Failed to generate RFI PDF' });
  }
});

// GET /api/rfi/:id/download - Download RFI PDF as attachment
router.get('/:id/download', authenticateToken, async (req, res) => {
  try {
    const rfiId = parseInt(req.params.id);
    if (isNaN(rfiId)) return res.status(400).json({ message: 'Invalid RFI ID' });

    const rfiRes = await req.app.locals.db.query(
      `SELECT r.*, p.name as project_name, p.address as project_address,
              c.name as customer_name, co.first_name, co.last_name,
              u.username as sent_by_username
       FROM rfis r
       LEFT JOIN projects p ON r.project_id = p.id
       LEFT JOIN customers c ON r.customer_id = c.id
       LEFT JOIN contacts co ON r.contact_id = co.id
       LEFT JOIN users u ON r.sent_by = u.id
       WHERE r.id = $1`,
      [rfiId]
    );
    if (rfiRes.rows.length === 0) return res.status(404).json({ message: 'RFI not found' });
    const rfi = rfiRes.rows[0];

    const pdf = await PDFService.generateRFIPDF(rfi, req.app.locals.db);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="rfi-${rfi.id}.pdf"`);
    return res.send(pdf);
  } catch (error) {
    console.error('RFI PDF download error:', error);
    res.status(500).json({ message: 'Failed to download RFI PDF' });
  }
});


module.exports = router; 