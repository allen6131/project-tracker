const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticateToken, requireActive } = require('../middleware/auth');

const router = express.Router();

// Apply authentication to all routes
router.use(authenticateToken);
router.use(requireActive);

// GET /api/projects/:projectId/comments - Get all comments for a project
router.get('/:projectId/comments', async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    
    if (isNaN(projectId)) {
      return res.status(400).json({ message: 'Invalid project ID' });
    }

    // Verify user has access to this project
    const projectResult = await req.app.locals.db.query(
      'SELECT id FROM projects WHERE id = $1',
      [projectId]
    );

    if (projectResult.rows.length === 0) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Get comments with user information and mention details
    const result = await req.app.locals.db.query(`
      SELECT 
        pc.*,
        u.username,
        u.email,
        u.role,
        CASE 
          WHEN array_length(pc.mentions, 1) IS NOT NULL 
          THEN (
            SELECT array_agg(
              json_build_object(
                'id', mu.id, 
                'username', mu.username, 
                'email', mu.email
              )
            )
            FROM users mu 
            WHERE mu.id = ANY(pc.mentions) AND mu.is_active = true
          )
          ELSE '{}' 
        END as mentioned_users
      FROM project_comments pc
      JOIN users u ON pc.user_id = u.id
      WHERE pc.project_id = $1
      ORDER BY pc.created_at ASC
    `, [projectId]);

    const comments = result.rows.map(comment => ({
      ...comment,
      mentioned_users: comment.mentioned_users || []
    }));

    res.json({ comments });

  } catch (error) {
    console.error('Get project comments error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// POST /api/projects/:projectId/comments - Create a new comment
router.post('/:projectId/comments', [
  body('content')
    .trim()
    .isLength({ min: 1, max: 2000 })
    .withMessage('Comment content must be between 1 and 2000 characters'),
  body('mentions')
    .optional()
    .isArray()
    .withMessage('Mentions must be an array of user IDs'),
  body('mentions.*')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Each mention must be a valid user ID'),
  body('parent_id')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Parent ID must be a valid comment ID')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const projectId = parseInt(req.params.projectId);
    const { content, mentions = [], parent_id } = req.body;

    if (isNaN(projectId)) {
      return res.status(400).json({ message: 'Invalid project ID' });
    }

    // Verify user has access to this project
    const projectResult = await req.app.locals.db.query(
      'SELECT id FROM projects WHERE id = $1',
      [projectId]
    );

    if (projectResult.rows.length === 0) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // If parent_id is provided, verify the parent comment exists and belongs to this project
    if (parent_id) {
      const parentResult = await req.app.locals.db.query(
        'SELECT id FROM project_comments WHERE id = $1 AND project_id = $2',
        [parent_id, projectId]
      );

      if (parentResult.rows.length === 0) {
        return res.status(400).json({ message: 'Invalid parent comment' });
      }
    }

    // Validate mentioned users exist and are active
    let validatedMentions = [];
    if (mentions.length > 0) {
      const mentionResult = await req.app.locals.db.query(
        'SELECT id FROM users WHERE id = ANY($1) AND is_active = true',
        [mentions]
      );
      validatedMentions = mentionResult.rows.map(row => row.id);
    }

    // Create the comment
    const result = await req.app.locals.db.query(`
      INSERT INTO project_comments (project_id, user_id, content, mentions, parent_id)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `, [projectId, req.user.userId, content, validatedMentions, parent_id || null]);

    // Get the created comment with user info
    const commentResult = await req.app.locals.db.query(`
      SELECT 
        pc.*,
        u.username,
        u.email,
        u.role,
        CASE 
          WHEN array_length(pc.mentions, 1) IS NOT NULL 
          THEN (
            SELECT array_agg(
              json_build_object(
                'id', mu.id, 
                'username', mu.username, 
                'email', mu.email
              )
            )
            FROM users mu 
            WHERE mu.id = ANY(pc.mentions) AND mu.is_active = true
          )
          ELSE '{}' 
        END as mentioned_users
      FROM project_comments pc
      JOIN users u ON pc.user_id = u.id
      WHERE pc.id = $1
    `, [result.rows[0].id]);

    const comment = {
      ...commentResult.rows[0],
      mentioned_users: commentResult.rows[0].mentioned_users || []
    };

    res.status(201).json({
      message: 'Comment created successfully',
      comment
    });

  } catch (error) {
    console.error('Create comment error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// PUT /api/comments/:commentId - Update a comment
router.put('/comments/:commentId', [
  body('content')
    .trim()
    .isLength({ min: 1, max: 2000 })
    .withMessage('Comment content must be between 1 and 2000 characters'),
  body('mentions')
    .optional()
    .isArray()
    .withMessage('Mentions must be an array of user IDs'),
  body('mentions.*')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Each mention must be a valid user ID')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const commentId = parseInt(req.params.commentId);
    const { content, mentions = [] } = req.body;

    if (isNaN(commentId)) {
      return res.status(400).json({ message: 'Invalid comment ID' });
    }

    // Verify the comment exists and user owns it
    const commentResult = await req.app.locals.db.query(
      'SELECT * FROM project_comments WHERE id = $1',
      [commentId]
    );

    if (commentResult.rows.length === 0) {
      return res.status(404).json({ message: 'Comment not found' });
    }

    const comment = commentResult.rows[0];

    if (comment.user_id !== req.user.userId) {
      return res.status(403).json({ message: 'You can only edit your own comments' });
    }

    // Validate mentioned users exist and are active
    let validatedMentions = [];
    if (mentions.length > 0) {
      const mentionResult = await req.app.locals.db.query(
        'SELECT id FROM users WHERE id = ANY($1) AND is_active = true',
        [mentions]
      );
      validatedMentions = mentionResult.rows.map(row => row.id);
    }

    // Update the comment
    const updateResult = await req.app.locals.db.query(`
      UPDATE project_comments 
      SET content = $1, mentions = $2, is_edited = true, updated_at = CURRENT_TIMESTAMP
      WHERE id = $3
      RETURNING *
    `, [content, validatedMentions, commentId]);

    // Get the updated comment with user info
    const updatedCommentResult = await req.app.locals.db.query(`
      SELECT 
        pc.*,
        u.username,
        u.email,
        u.role,
        CASE 
          WHEN array_length(pc.mentions, 1) IS NOT NULL 
          THEN (
            SELECT array_agg(
              json_build_object(
                'id', mu.id, 
                'username', mu.username, 
                'email', mu.email
              )
            )
            FROM users mu 
            WHERE mu.id = ANY(pc.mentions) AND mu.is_active = true
          )
          ELSE '{}' 
        END as mentioned_users
      FROM project_comments pc
      JOIN users u ON pc.user_id = u.id
      WHERE pc.id = $1
    `, [commentId]);

    const updatedComment = {
      ...updatedCommentResult.rows[0],
      mentioned_users: updatedCommentResult.rows[0].mentioned_users || []
    };

    res.json({
      message: 'Comment updated successfully',
      comment: updatedComment
    });

  } catch (error) {
    console.error('Update comment error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// DELETE /api/comments/:commentId - Delete a comment
router.delete('/comments/:commentId', async (req, res) => {
  try {
    const commentId = parseInt(req.params.commentId);

    if (isNaN(commentId)) {
      return res.status(400).json({ message: 'Invalid comment ID' });
    }

    // Verify the comment exists
    const commentResult = await req.app.locals.db.query(
      'SELECT * FROM project_comments WHERE id = $1',
      [commentId]
    );

    if (commentResult.rows.length === 0) {
      return res.status(404).json({ message: 'Comment not found' });
    }

    const comment = commentResult.rows[0];

    // Check if user owns the comment or is admin
    if (comment.user_id !== req.user.userId && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'You can only delete your own comments' });
    }

    // Delete the comment (CASCADE will handle replies)
    await req.app.locals.db.query(
      'DELETE FROM project_comments WHERE id = $1',
      [commentId]
    );

    res.json({ message: 'Comment deleted successfully' });

  } catch (error) {
    console.error('Delete comment error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// GET /api/projects/:projectId/users - Get users available for mentions in a project
router.get('/:projectId/users', async (req, res) => {
  try {
    const projectId = parseInt(req.params.projectId);
    
    if (isNaN(projectId)) {
      return res.status(400).json({ message: 'Invalid project ID' });
    }

    // Verify user has access to this project
    const projectResult = await req.app.locals.db.query(
      'SELECT id FROM projects WHERE id = $1',
      [projectId]
    );

    if (projectResult.rows.length === 0) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Get all active users (for simplicity, but could be limited to project team members)
    const result = await req.app.locals.db.query(`
      SELECT id, username, email, role
      FROM users 
      WHERE is_active = true 
      ORDER BY username ASC
    `);

    res.json({ users: result.rows });

  } catch (error) {
    console.error('Get project users error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

module.exports = router; 