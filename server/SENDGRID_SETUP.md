# SendGrid Setup for AmpTrack Email Services

This guide walks you through setting up SendGrid for the AmpTrack project to enable email functionality.

## Features That Use Email

- **Welcome emails** - Sent when new users are created
- **Password reset emails** - Sent when users request password resets
- **Estimate emails** - Send estimates to customers with PDF attachments
- **Change order emails** - Send change orders to customers with PDF attachments
- **RFI (Request for Information)** - Send information requests to customers

## Prerequisites

1. A SendGrid account (free tier works for development)
2. A verified sender email address or domain

## Step 1: Create SendGrid Account

1. Go to [SendGrid](https://sendgrid.com/)
2. Sign up for a free account
3. Complete the account verification process

## Step 2: Create API Key

1. In your SendGrid dashboard, go to **Settings** → **API Keys**
2. Click **Create API Key**
3. Give your key a name (e.g., "AmpTrack Production")
4. Select **Full Access** (or create custom permissions if preferred)
5. Click **Create & View**
6. **Important**: Copy the API key immediately - you won't be able to see it again!

## Step 3: Verify Sender

### Option A: Single Sender Verification (Quick Setup)
1. Go to **Settings** → **Sender Authentication**
2. Click **Verify a Single Sender**
3. Fill in your sender details
4. Verify the email address you'll be sending from

### Option B: Domain Authentication (Recommended for Production)
1. Go to **Settings** → **Sender Authentication**
2. Click **Authenticate Your Domain**
3. Follow the DNS setup instructions for your domain provider

## Step 4: Configure AmpTrack

### Update config.js

```javascript
// SendGrid Configuration
SENDGRID_API_KEY: 'SG.your-actual-api-key-here',
FROM_EMAIL: 'noreply@yourdomain.com',
FROM_NAME: 'Your Company Name',
```

### Environment Variables (Alternative)

Set these in your deployment environment:

```bash
export SENDGRID_API_KEY=SG.your-actual-api-key-here
export FROM_EMAIL=noreply@yourdomain.com
export FROM_NAME="Your Company Name"
```

## Step 5: Test Email Configuration

You can test the email service by:

1. Creating a new user (triggers welcome email)
2. Using the password reset feature
3. Sending an estimate or change order

## Troubleshooting

### Common Issues

1. **"Email service not configured"**
   - Ensure SENDGRID_API_KEY is set correctly
   - Check that the API key starts with "SG."
   - Verify the key has proper permissions

2. **"The from address does not match a verified Sender"**
   - Complete sender verification in SendGrid dashboard
   - Ensure FROM_EMAIL matches your verified sender

3. **Emails not being received**
   - Check SendGrid dashboard for email activity
   - Verify recipient email addresses
   - Check spam folders

### SendGrid Dashboard

Monitor your email activity:
- Go to **Activity** → **Activity Feed** to see sent emails
- Check **Suppressions** for bounced or blocked emails
- Review **Statistics** for delivery rates

## API Limits

### Free Tier
- 100 emails/day forever

### Paid Tiers
- Various options starting at 40,000 emails/month

## Security Best Practices

1. **Never commit API keys** to version control
2. Use environment variables for production
3. Create separate API keys for different environments
4. Regularly rotate API keys
5. Use the principle of least privilege for API key permissions

## Additional Resources

- [SendGrid Documentation](https://docs.sendgrid.com/)
- [SendGrid Node.js Library](https://github.com/sendgrid/sendgrid-nodejs)
- [Email Best Practices](https://sendgrid.com/blog/email-best-practices/)

## Support

If you encounter issues:
1. Check the SendGrid dashboard for error details
2. Review server logs for detailed error messages
3. Consult SendGrid's documentation and support 