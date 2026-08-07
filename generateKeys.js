const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

function generateKeys() {
    console.log("Generating RSA Key Pair...");
    const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", {
        modulusLength: 2048,
        publicKeyEncoding: {
            type: "spki",
            format: "pem",
        },
        privateKeyEncoding: {
            type: "pkcs8",
            format: "pem",
        },
    });

    // Formatting for .env file (replacing newlines with \n so it fits on one line)
    const privKeyFormatted = privateKey.replace(/\n/g, "\\n");
    const pubKeyFormatted = publicKey.replace(/\n/g, "\\n");
    
    // Generate JWT secret
    const jwtSecret = crypto.randomBytes(64).toString("hex");

    const envContent = `\n# --- AUTHENTICATION SECRETS ---\nRSA_PRIVATE_KEY="${privKeyFormatted}"\nRSA_PUBLIC_KEY="${pubKeyFormatted}"\nJWT_SECRET="${jwtSecret}"\n`;

    const envPath = path.join(__dirname, ".env");
    const envExamplePath = path.join(__dirname, ".env.example");

    // Append to .env
    if (fs.existsSync(envPath)) {
        fs.appendFileSync(envPath, envContent);
        console.log("✅ Keys appended to .env");
    } else {
        fs.writeFileSync(envPath, envContent);
        console.log("✅ Created .env and added keys");
    }

    // Append to .env.example with dummy values
    if (fs.existsSync(envExamplePath)) {
        fs.appendFileSync(envExamplePath, `\n# --- AUTHENTICATION SECRETS ---\nRSA_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\\n...\\n-----END PRIVATE KEY-----"\nRSA_PUBLIC_KEY="-----BEGIN PUBLIC KEY-----\\n...\\n-----END PUBLIC KEY-----"\nJWT_SECRET="your_jwt_secret_here"\n`);
        console.log("✅ Added placeholder keys to .env.example");
    }

    console.log("\n--- PUBLIC KEY FOR FRONTEND ---");
    console.log(publicKey);
    console.log("-------------------------------");
}

generateKeys();
