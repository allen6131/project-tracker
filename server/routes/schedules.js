const express = require('express');
const { body, validationResult } = require('express-validator');
const { authenticateToken, requireActive } = require('../middleware/auth');

const router = express.Router();

// All schedule routes require authentication
router.use(authenticateToken);
router.use(requireActive);

// GET /api/schedules - Get all schedules with filtering
router.get('/', async (req, res) => {
    try {
        const { 
            startDate, 
            endDate, 
            technicianId, 
            projectId,
            status = 'scheduled',
            page = 1,
            limit = 50
        } = req.query;

        let query = `
            SELECT 
                ts.*,
                u.username as technician_name,
                u.email as technician_email,
                p.name as project_name,
                p.address as project_address,
                p.status as project_status,
                c.name as customer_name,
                cb.username as created_by_name
            FROM technician_schedules ts
            JOIN users u ON ts.technician_id = u.id
            JOIN projects p ON ts.project_id = p.id
            LEFT JOIN customers c ON p.customer_id = c.id
            LEFT JOIN users cb ON ts.created_by = cb.id
            WHERE 1=1
        `;

        const params = [];
        let paramIndex = 1;

        if (startDate) {
            query += ` AND ts.scheduled_date >= $${paramIndex}`;
            params.push(startDate);
            paramIndex++;
        }

        if (endDate) {
            query += ` AND ts.scheduled_date <= $${paramIndex}`;
            params.push(endDate);
            paramIndex++;
        }

        if (technicianId) {
            query += ` AND ts.technician_id = $${paramIndex}`;
            params.push(parseInt(technicianId));
            paramIndex++;
        }

        if (projectId) {
            query += ` AND ts.project_id = $${paramIndex}`;
            params.push(parseInt(projectId));
            paramIndex++;
        }

        if (status && status !== 'all') {
            query += ` AND ts.status = $${paramIndex}`;
            params.push(status);
            paramIndex++;
        }

        query += ` ORDER BY ts.scheduled_date DESC, ts.start_time ASC`;

        // Add pagination
        const offset = (page - 1) * limit;
        query += ` LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
        params.push(limit, offset);

        const result = await req.app.locals.db.query(query, params);

        // Get total count for pagination
        let countQuery = `
            SELECT COUNT(*) as total
            FROM technician_schedules ts
            WHERE 1=1
        `;
        
        const countParams = params.slice(0, -2); // Remove limit and offset params
        let countParamIndex = 1;

        if (startDate) {
            countQuery += ` AND ts.scheduled_date >= $${countParamIndex}`;
            countParamIndex++;
        }
        if (endDate) {
            countQuery += ` AND ts.scheduled_date <= $${countParamIndex}`;
            countParamIndex++;
        }
        if (technicianId) {
            countQuery += ` AND ts.technician_id = $${countParamIndex}`;
            countParamIndex++;
        }
        if (projectId) {
            countQuery += ` AND ts.project_id = $${countParamIndex}`;
            countParamIndex++;
        }
        if (status && status !== 'all') {
            countQuery += ` AND ts.status = $${countParamIndex}`;
            countParamIndex++;
        }

        const countResult = await req.app.locals.db.query(countQuery, countParams);
        const total = parseInt(countResult.rows[0].total);

        res.json({
            schedules: result.rows,
            pagination: {
                currentPage: parseInt(page),
                totalPages: Math.ceil(total / limit),
                totalSchedules: total,
                hasNextPage: page * limit < total,
                hasPrevPage: page > 1
            }
        });
    } catch (error) {
        console.error('Get schedules error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// GET /api/schedules/calendar - Get schedules in calendar format
router.get('/calendar', async (req, res) => {
    try {
        const { startDate, endDate, view = 'month' } = req.query;

        if (!startDate || !endDate) {
            return res.status(400).json({ message: 'Start date and end date are required' });
        }

        const query = `
            SELECT 
                ts.*,
                u.username as technician_name,
                u.email as technician_email,
                p.name as project_name,
                p.address as project_address,
                p.status as project_status,
                c.name as customer_name
            FROM technician_schedules ts
            JOIN users u ON ts.technician_id = u.id
            JOIN projects p ON ts.project_id = p.id
            LEFT JOIN customers c ON p.customer_id = c.id
            WHERE ts.scheduled_date BETWEEN $1 AND $2
            ORDER BY ts.scheduled_date ASC, ts.start_time ASC
        `;

        const result = await req.app.locals.db.query(query, [startDate, endDate]);

        // Group schedules by date
        const schedulesByDate = {};
        result.rows.forEach(schedule => {
            const date = schedule.scheduled_date.toISOString().split('T')[0];
            if (!schedulesByDate[date]) {
                schedulesByDate[date] = [];
            }
            schedulesByDate[date].push(schedule);
        });

        res.json({
            schedules: result.rows,
            schedulesByDate
        });
    } catch (error) {
        console.error('Get calendar schedules error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// POST /api/schedules - Create a new schedule
router.post('/', [
    body('project_id').isInt({ min: 1 }).withMessage('Valid project ID is required'),
    body('technician_id').isInt({ min: 1 }).withMessage('Valid technician ID is required'),
    body('scheduled_date').isISO8601().toDate().withMessage('Valid scheduled date is required'),
    body('start_time').optional().matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Start time must be in HH:mm format'),
    body('end_time').optional().matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('End time must be in HH:mm format'),
    body('notes').optional().isString().trim(),
    body('status').optional().isIn(['scheduled', 'in_progress', 'completed', 'cancelled']).withMessage('Invalid status')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    try {
        const { project_id, technician_id, scheduled_date, start_time, end_time, notes, status = 'scheduled' } = req.body;

        // Validate project exists
        const projectCheck = await req.app.locals.db.query('SELECT id FROM projects WHERE id = $1', [project_id]);
        if (projectCheck.rows.length === 0) {
            return res.status(404).json({ message: 'Project not found' });
        }

        // Validate technician exists and is active
        const technicianCheck = await req.app.locals.db.query(
            'SELECT id FROM users WHERE id = $1 AND is_active = true',
            [technician_id]
        );
        if (technicianCheck.rows.length === 0) {
            return res.status(404).json({ message: 'Technician not found or inactive' });
        }

        // Check for conflicts if start_time is provided
        if (start_time) {
            const conflictCheck = await req.app.locals.db.query(
                `SELECT id FROM technician_schedules 
                 WHERE technician_id = $1 AND scheduled_date = $2 AND start_time = $3`,
                [technician_id, scheduled_date, start_time]
            );
            if (conflictCheck.rows.length > 0) {
                return res.status(409).json({ message: 'Technician already has an assignment at this time' });
            }
        }

        const result = await req.app.locals.db.query(
            `INSERT INTO technician_schedules 
             (project_id, technician_id, scheduled_date, start_time, end_time, notes, status, created_by)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             RETURNING *`,
            [project_id, technician_id, scheduled_date, start_time, end_time, notes, status, req.user.userId]
        );

        // Get the created schedule with joined data
        const scheduleResult = await req.app.locals.db.query(
            `SELECT 
                ts.*,
                u.username as technician_name,
                u.email as technician_email,
                p.name as project_name,
                p.address as project_address,
                p.status as project_status,
                c.name as customer_name
            FROM technician_schedules ts
            JOIN users u ON ts.technician_id = u.id
            JOIN projects p ON ts.project_id = p.id
            LEFT JOIN customers c ON p.customer_id = c.id
            WHERE ts.id = $1`,
            [result.rows[0].id]
        );

        res.status(201).json(scheduleResult.rows[0]);
    } catch (error) {
        console.error('Create schedule error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// PUT /api/schedules/:id - Update a schedule
router.put('/:id', [
    body('project_id').optional().isInt({ min: 1 }).withMessage('Valid project ID is required'),
    body('technician_id').optional().isInt({ min: 1 }).withMessage('Valid technician ID is required'),
    body('scheduled_date').optional().isISO8601().toDate().withMessage('Valid scheduled date is required'),
    body('start_time').optional().matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Start time must be in HH:mm format'),
    body('end_time').optional().matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('End time must be in HH:mm format'),
    body('notes').optional().isString().trim(),
    body('status').optional().isIn(['scheduled', 'in_progress', 'completed', 'cancelled']).withMessage('Invalid status')
], async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }

    try {
        const scheduleId = parseInt(req.params.id);
        const { project_id, technician_id, scheduled_date, start_time, end_time, notes, status } = req.body;

        // Check if schedule exists
        const existingSchedule = await req.app.locals.db.query(
            'SELECT * FROM technician_schedules WHERE id = $1',
            [scheduleId]
        );

        if (existingSchedule.rows.length === 0) {
            return res.status(404).json({ message: 'Schedule not found' });
        }

        const current = existingSchedule.rows[0];

        // Validate project if provided
        if (project_id) {
            const projectCheck = await req.app.locals.db.query('SELECT id FROM projects WHERE id = $1', [project_id]);
            if (projectCheck.rows.length === 0) {
                return res.status(404).json({ message: 'Project not found' });
            }
        }

        // Validate technician if provided
        if (technician_id) {
            const technicianCheck = await req.app.locals.db.query(
                'SELECT id FROM users WHERE id = $1 AND is_active = true',
                [technician_id]
            );
            if (technicianCheck.rows.length === 0) {
                return res.status(404).json({ message: 'Technician not found or inactive' });
            }
        }

        // Check for conflicts if time/date/technician is being changed
        const newTechnicianId = technician_id || current.technician_id;
        const newScheduledDate = scheduled_date || current.scheduled_date;
        const newStartTime = start_time !== undefined ? start_time : current.start_time;

        if (newStartTime && (technician_id || scheduled_date || start_time !== undefined)) {
            const conflictCheck = await req.app.locals.db.query(
                `SELECT id FROM technician_schedules 
                 WHERE technician_id = $1 AND scheduled_date = $2 AND start_time = $3 AND id != $4`,
                [newTechnicianId, newScheduledDate, newStartTime, scheduleId]
            );
            if (conflictCheck.rows.length > 0) {
                return res.status(409).json({ message: 'Technician already has an assignment at this time' });
            }
        }

        // Build update query
        const updateFields = [];
        const updateValues = [];
        let paramIndex = 1;

        if (project_id !== undefined) {
            updateFields.push(`project_id = $${paramIndex}`);
            updateValues.push(project_id);
            paramIndex++;
        }
        if (technician_id !== undefined) {
            updateFields.push(`technician_id = $${paramIndex}`);
            updateValues.push(technician_id);
            paramIndex++;
        }
        if (scheduled_date !== undefined) {
            updateFields.push(`scheduled_date = $${paramIndex}`);
            updateValues.push(scheduled_date);
            paramIndex++;
        }
        if (start_time !== undefined) {
            updateFields.push(`start_time = $${paramIndex}`);
            updateValues.push(start_time);
            paramIndex++;
        }
        if (end_time !== undefined) {
            updateFields.push(`end_time = $${paramIndex}`);
            updateValues.push(end_time);
            paramIndex++;
        }
        if (notes !== undefined) {
            updateFields.push(`notes = $${paramIndex}`);
            updateValues.push(notes);
            paramIndex++;
        }
        if (status !== undefined) {
            updateFields.push(`status = $${paramIndex}`);
            updateValues.push(status);
            paramIndex++;
        }

        if (updateFields.length === 0) {
            return res.status(400).json({ message: 'No fields to update' });
        }

        updateFields.push(`updated_at = CURRENT_TIMESTAMP`);
        updateValues.push(scheduleId);

        const updateQuery = `
            UPDATE technician_schedules 
            SET ${updateFields.join(', ')} 
            WHERE id = $${paramIndex}
            RETURNING *
        `;

        const result = await req.app.locals.db.query(updateQuery, updateValues);

        // Get the updated schedule with joined data
        const scheduleResult = await req.app.locals.db.query(
            `SELECT 
                ts.*,
                u.username as technician_name,
                u.email as technician_email,
                p.name as project_name,
                p.address as project_address,
                p.status as project_status,
                c.name as customer_name
            FROM technician_schedules ts
            JOIN users u ON ts.technician_id = u.id
            JOIN projects p ON ts.project_id = p.id
            LEFT JOIN customers c ON p.customer_id = c.id
            WHERE ts.id = $1`,
            [scheduleId]
        );

        res.json(scheduleResult.rows[0]);
    } catch (error) {
        console.error('Update schedule error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

// DELETE /api/schedules/:id - Delete a schedule
router.delete('/:id', async (req, res) => {
    try {
        const scheduleId = parseInt(req.params.id);

        const result = await req.app.locals.db.query(
            'DELETE FROM technician_schedules WHERE id = $1 RETURNING *',
            [scheduleId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Schedule not found' });
        }

        res.status(204).send();
    } catch (error) {
        console.error('Delete schedule error:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
});

module.exports = router; 