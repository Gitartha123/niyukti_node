import crypto from 'crypto';
import dotenv from 'dotenv';
dotenv.config();

const PRIVATE_KEY = process.env.RSA_PRIVATE_KEY?.replace(/\\n/g, '\n') || "";

const base64Encrypted = "W3o/dG22wM..."; // I will grab an actual test encrypted string to verify. Wait, I will just encrypt and decrypt in the script.

const testText = "my_password123";

// Encrypt using PUBLIC_KEY
const PUBLIC_KEY = process.env.RSA_PUBLIC_KEY?.replace(/\\n/g, '\n') || "";

const encryptedBuffer = crypto.publicEncrypt(
    {
        key: PUBLIC_KEY,
        padding: crypto.constants.RSA_PKCS1_PADDING,
    },
    Buffer.from(testText, 'utf8')
);

const encryptedBase64 = encryptedBuffer.toString('base64');
console.log("Encrypted:", encryptedBase64);

// Decrypt using PRIVATE_KEY
try {
    const decryptedBuffer = crypto.privateDecrypt(
        {
            key: PRIVATE_KEY,
            padding: crypto.constants.RSA_PKCS1_PADDING,
        },
        Buffer.from(encryptedBase64, 'base64')
    );
    console.log("Decrypted:", decryptedBuffer.toString('utf8'));
} catch (e) {
    console.error("Decryption Error:", e);
}
