import * as nodemailer from 'nodemailer';

// Create a reusable transporter object using the default SMTP transport
// For production, you should use your actual SMTP credentials (e.g., from environment variables)
// Here we use a test account for development/testing if env vars are missing
let transporter: nodemailer.Transporter | null = null;

const createTransporter = async () => {
    if (transporter) return transporter;

    const host = process.env.SMTP_HOST || 'smtp.ethereal.email';
    const port = parseInt(process.env.SMTP_PORT || '587');
    let user = process.env.SMTP_USER;
    let pass = process.env.SMTP_PASS;

    if (!user || !pass) {
        // Generate test SMTP service account from ethereal.email
        // Only needed if you don't have a real mail account for testing
        console.log("No SMTP credentials provided. Creating a test Ethereal account...");
        const testAccount = await nodemailer.createTestAccount();
        user = testAccount.user;
        pass = testAccount.pass;
    }

    transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465, // true for 465, false for other ports
        auth: {
            user,
            pass,
        },
    });

    return transporter;
};

export const sendEmail = async (to: string, subject: string, text: string, html?: string) => {
    try {
        const mailTransporter = await createTransporter();

        const info = await mailTransporter.sendMail({
            from: process.env.SMTP_FROM || '"Niyukti Admin" <noreply@niyukti.gov.in>',
            to,
            subject,
            text,
            html: html || text,
        });

        console.log("Message sent: %s", info.messageId);
        // Preview only available when sending through an Ethereal account
        if (info.messageId && !process.env.SMTP_USER) {
            console.log("Preview URL: %s", nodemailer.getTestMessageUrl(info));
        }

        return info;
    } catch (error) {
        console.error("Error sending email:", error);
        throw error;
    }
};
