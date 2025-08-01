# Deployment Troubleshooting Guide

This guide covers common deployment issues and their solutions.

## Common Issues

### 1. Database Connection Errors

**Symptoms:**
- "Connection refused" errors
- "Authentication failed" errors
- "Database does not exist" errors

**Solutions:**

1. **Check DATABASE_URL format:**
   ```
   postgresql://username:password@host:port/database?sslmode=require
   ```

2. **For Neon databases, ensure SSL is enabled:**
   ```javascript
   // config.js
   DATABASE_URL: 'postgresql://username:password@ep-xxx.us-east-1.aws.neon.tech/dbname?sslmode=require'
   ```

3. **Run database initialization:**
   ```bash
   cd server
   npm run init-db
   npm run update-db
   ```

### 2. Email Service Not Working

**Symptoms:**
- "Email service not configured" errors
- Emails not being sent
- "Invalid API Key" errors

**Solutions:**

1. **Verify SendGrid configuration:**
   - Ensure SENDGRID_API_KEY is set correctly
   - API key should start with "SG."
   - Check that sender email is verified in SendGrid

2. **Test email configuration:**
   ```javascript
   // In server/config.js or environment variables
   SENDGRID_API_KEY: 'SG.your-actual-api-key-here',
   FROM_EMAIL: 'verified-email@yourdomain.com',
   FROM_NAME: 'Your Company Name'
   ```

3. **Common SendGrid errors:**
   - "The from address does not match" - Verify sender in SendGrid dashboard
   - "Unauthorized" - Check API key permissions
   - "Rate limit exceeded" - Check your SendGrid plan limits

### 3. File Upload Issues

**Symptoms:**
- "ENOENT: no such file or directory" errors
- Files not uploading
- "Permission denied" errors

**Solutions:**

1. **Create upload directories:**
   ```bash
   mkdir -p uploads/{estimates,invoices,change-orders,logos,project-files}
   chmod -R 755 uploads
   ```

2. **Check disk space:**
   ```bash
   df -h
   ```

3. **For Heroku deployments:**
   - Files are ephemeral and will be lost on restart
   - Consider using cloud storage (AWS S3, Cloudinary)

### 4. JWT/Authentication Issues

**Symptoms:**
- "Invalid token" errors
- Users getting logged out frequently
- "jwt malformed" errors

**Solutions:**

1. **Ensure JWT_SECRET is set:**
   ```javascript
   JWT_SECRET: process.env.JWT_SECRET || 'your-secure-secret-key'
   ```

2. **Check token expiry:**
   ```javascript
   JWT_EXPIRES_IN: '7d' // Adjust as needed
   ```

### 5. Environment Variables Not Loading

**Symptoms:**
- Configuration values are undefined
- Services not initializing properly

**Solutions:**

1. **For local development:**
   ```bash
   # Create .env file in server directory
   cp config.example.js config.js
   # Edit config.js with your values
   ```

2. **For production (Heroku/Railway/Render):**
   ```bash
   # Set environment variables in platform dashboard or CLI
   # Example for Heroku:
   heroku config:set SENDGRID_API_KEY=SG.your-api-key
   heroku config:set FROM_EMAIL=noreply@yourdomain.com
   ```

### 6. Deployment Platform Specific

#### Heroku

1. **Add buildpacks:**
   ```bash
   heroku buildpacks:add --index 1 https://github.com/jontewks/puppeteer-heroku-buildpack
   heroku buildpacks:add heroku/nodejs
   ```

2. **Set environment variables:**
   ```bash
   heroku config:set NODE_ENV=production
   heroku config:set DATABASE_URL=your-database-url
   heroku config:set SENDGRID_API_KEY=SG.your-api-key
   ```

#### Railway/Render

1. **Environment variables in dashboard**
2. **Build command:** `npm install`
3. **Start command:** `npm start`

## Essential Environment Variables

```bash
# Required
DATABASE_URL=postgresql://...
JWT_SECRET=your-secure-secret

# Email Service (SendGrid)
SENDGRID_API_KEY=SG.your-api-key
FROM_EMAIL=noreply@yourdomain.com
FROM_NAME=Your Company Name

# Optional but recommended
CLIENT_URL=https://your-frontend-url.com
NODE_ENV=production
PORT=6000

# Payment Processing (if using)
STRIPE_SECRET_KEY=sk_live_...
STRIPE_PUBLISHABLE_KEY=pk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

## Debugging Steps

1. **Check logs:**
   ```bash
   # Heroku
   heroku logs --tail
   
   # Local
   npm run dev
   ```

2. **Test database connection:**
   ```javascript
   // Add to server/index.js temporarily
   app.get('/test-db', async (req, res) => {
     try {
       const result = await app.locals.db.query('SELECT NOW()');
       res.json({ success: true, time: result.rows[0].now });
     } catch (error) {
       res.json({ success: false, error: error.message });
     }
   });
   ```

3. **Test email service:**
   ```javascript
   // Add to a test route
   const { EmailService } = require('./services/emailService');
   
   app.get('/test-email', async (req, res) => {
     if (!EmailService.isAvailable()) {
       return res.json({ success: false, error: 'Email service not configured' });
     }
     
     try {
       await EmailService.sendEmail({
         to: 'test@example.com',
         subject: 'Test Email',
         htmlBody: '<h1>Test</h1><p>This is a test email.</p>'
       });
       res.json({ success: true });
     } catch (error) {
       res.json({ success: false, error: error.message });
     }
   });
   ```

## Missing Server-Side Endpoints

### Invoice Email Functionality
The client-side now supports sending invoice emails with preview functionality, but the server-side endpoint needs to be implemented:

**Endpoint needed:** `POST /api/invoices/:id/send-email`
- Should accept: `{ recipient_email: string, sender_name: string }`
- Should send email with invoice PDF attachment
- Should return: `{ message: string }`
- Should be similar to the existing estimate email endpoint

## Getting Help

1. **Check error logs** - Most issues are clearly logged
2. **Verify all environment variables** are set correctly
3. **Test services individually** to isolate issues
4. **Review platform-specific documentation**
5. **Check service dashboards** (SendGrid, Stripe, etc.)

## Common Fixes Summary

- **Database**: Ensure SSL mode, correct credentials, run migrations
- **Email**: Verify SendGrid API key and sender authentication
- **Files**: Create upload directories, check permissions
- **Auth**: Set JWT_SECRET, check token expiry
- **Environment**: Use config.js locally, set env vars in production 