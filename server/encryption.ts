import crypto from 'crypto';

// Algorithm for encryption
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16; // For AES, this is always 16
const SALT_LENGTH = 64;
const TAG_LENGTH = 16;
const KEY_LENGTH = 32;
const ITERATIONS = 100000;

// Get encryption key from environment or use a default for development
// IMPORTANT: In production, this MUST be set as an environment variable
const getEncryptionKey = (): string => {
  const key = process.env.ENCRYPTION_KEY;
  if (!key) {
    console.warn('WARNING: ENCRYPTION_KEY not set in environment variables. Using default key for development only!');
    return 'dev-key-not-for-production-use-please-set-encryption-key-env-var';
  }
  return key;
};

/**
 * Derives a key from the master password using PBKDF2
 */
const deriveKey = (password: string, salt: Buffer): Buffer => {
  return crypto.pbkdf2Sync(password, salt, ITERATIONS, KEY_LENGTH, 'sha256');
};

/**
 * Encrypts a password using AES-256-GCM
 * Returns a string in the format: salt:iv:authTag:encryptedData (all base64 encoded)
 */
export const encryptPassword = (password: string): string => {
  try {
    const masterPassword = getEncryptionKey();
    
    // Generate random salt and IV
    const salt = crypto.randomBytes(SALT_LENGTH);
    const iv = crypto.randomBytes(IV_LENGTH);
    
    // Derive key from master password
    const key = deriveKey(masterPassword, salt);
    
    // Create cipher
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    
    // Encrypt the password
    let encrypted = cipher.update(password, 'utf8', 'base64');
    encrypted += cipher.final('base64');
    
    // Get the authentication tag
    const authTag = cipher.getAuthTag();
    
    // Combine salt, IV, auth tag, and encrypted data
    const result = [
      salt.toString('base64'),
      iv.toString('base64'),
      authTag.toString('base64'),
      encrypted
    ].join(':');
    
    return result;
  } catch (error) {
    console.error('Encryption error:', error);
    throw new Error('Failed to encrypt password');
  }
};

/**
 * Decrypts a password that was encrypted with encryptPassword
 * Expects a string in the format: salt:iv:authTag:encryptedData
 */
export const decryptPassword = (encryptedPassword: string): string => {
  try {
    const masterPassword = getEncryptionKey();
    
    // Split the encrypted password into its components
    const parts = encryptedPassword.split(':');
    if (parts.length !== 4) {
      throw new Error('Invalid encrypted password format');
    }
    
    const [saltB64, ivB64, authTagB64, encrypted] = parts;
    
    // Convert from base64
    const salt = Buffer.from(saltB64, 'base64');
    const iv = Buffer.from(ivB64, 'base64');
    const authTag = Buffer.from(authTagB64, 'base64');
    
    // Derive the same key
    const key = deriveKey(masterPassword, salt);
    
    // Validate auth tag length to prevent truncation attacks
    if (authTag.length !== TAG_LENGTH) {
      throw new Error('Invalid authentication tag length');
    }
    
    // Create decipher with explicit auth tag length
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LENGTH });
    decipher.setAuthTag(authTag);
    
    // Decrypt
    let decrypted = decipher.update(encrypted, 'base64', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  } catch (error) {
    console.error('Decryption error:', error);
    throw new Error('Failed to decrypt password');
  }
};

/**
 * Generates a secure random password
 */
export const generateSecurePassword = (length: number = 20): string => {
  const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()_+-=[]{}|;:,.<>?';
  const randomBytes = crypto.randomBytes(length);
  let password = '';
  
  for (let i = 0; i < length; i++) {
    password += charset[randomBytes[i] % charset.length];
  }
  
  return password;
};

/**
 * Check if a token is already encrypted (has the salt:iv:tag:data format)
 */
const isEncrypted = (token: string): boolean => {
  const parts = token.split(':');
  return parts.length === 4 && parts.every(p => p.length > 0);
};

/**
 * Encrypts a token (Google tokens, API keys, etc.)
 * Returns the encrypted string, or null if input is null/undefined
 * Safe from double-encryption: checks if already encrypted
 */
export const encryptToken = (token: string | null | undefined): string | null => {
  if (!token) return null;
  if (isEncrypted(token)) {
    return token;
  }
  return encryptPassword(token);
};

/**
 * Decrypts a token that was encrypted with encryptToken
 * Returns the decrypted string, or null if input is null/undefined
 * Returns the original token if it's not encrypted (for backwards compatibility)
 */
export const decryptToken = (encryptedToken: string | null | undefined): string | null => {
  if (!encryptedToken) return null;
  if (!isEncrypted(encryptedToken)) {
    return encryptedToken;
  }
  try {
    return decryptPassword(encryptedToken);
  } catch (error) {
    console.error('Token decryption failed:', error);
    return encryptedToken;
  }
};
