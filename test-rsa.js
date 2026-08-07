const crypto = require('crypto');
const dotenv = require('dotenv');
dotenv.config();

const PRIVATE_KEY = process.env.RSA_PRIVATE_KEY ? process.env.RSA_PRIVATE_KEY.replace(/\\n/g, '\n') : "";
const PUBLIC_KEY = process.env.RSA_PUBLIC_KEY ? process.env.RSA_PUBLIC_KEY.replace(/\\n/g, '\n') : "";

const testText = "my_password123";

try {
    const encryptedBuffer = crypto.publicEncrypt(
        {
            key: PUBLIC_KEY,
            padding: crypto.constants.RSA_PKCS1_PADDING,
        },
        Buffer.from(testText, 'utf8')
    );
    const encryptedBase64 = encryptedBuffer.toString('base64');
    console.log("Encrypted successfully.");

    const decryptedBuffer = crypto.privateDecrypt(
        {
            key: PRIVATE_KEY,
            padding: crypto.constants.RSA_PKCS1_PADDING,
        },
        Buffer.from(encryptedBase64, 'base64')
    );
    console.log("Decrypted successfully:", decryptedBuffer.toString('utf8'));
} catch (e) {
    console.error("Encryption/Decryption Error:", e);
}
