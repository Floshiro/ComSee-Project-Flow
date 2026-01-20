import { Request, Response, NextFunction } from 'express';
import { validateApiKey } from './apiKeysRoutes';

export interface ApiKeyRequest extends Request {
  apiKey?: {
    id: number;
    name: string;
    permissions: string[];
  };
}

export const requireApiKey = async (
  req: ApiKeyRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  const apiKeyHeader = req.headers['x-api-key'] as string | undefined;
  
  let apiKey: string | undefined;
  
  if (authHeader && authHeader.startsWith('Bearer ')) {
    apiKey = authHeader.substring(7);
  } else if (apiKeyHeader) {
    apiKey = apiKeyHeader;
  }
  
  if (!apiKey) {
    return res.status(401).json({ 
      error: 'Clé API requise',
      message: 'Fournissez une clé API via le header Authorization: Bearer <key> ou X-API-Key: <key>'
    });
  }
  
  try {
    const result = await validateApiKey(apiKey);
    
    if (!result.valid) {
      return res.status(401).json({ 
        error: 'Clé API invalide ou expirée'
      });
    }
    
    req.apiKey = result.keyData;
    next();
  } catch (error) {
    console.error('Error validating API key:', error);
    return res.status(500).json({ error: 'Erreur serveur' });
  }
};

export const requireApiKeyPermission = (permission: string) => {
  return async (req: ApiKeyRequest, res: Response, next: NextFunction) => {
    if (!req.apiKey) {
      return res.status(401).json({ error: 'Clé API requise' });
    }
    
    const permissions = req.apiKey.permissions as string[];
    
    if (!permissions.includes(permission) && !permissions.includes('admin')) {
      return res.status(403).json({ 
        error: 'Permission insuffisante',
        required: permission,
        available: permissions
      });
    }
    
    next();
  };
};

export const optionalApiKey = async (
  req: ApiKeyRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  const apiKeyHeader = req.headers['x-api-key'] as string | undefined;
  
  let apiKey: string | undefined;
  
  if (authHeader && authHeader.startsWith('Bearer ')) {
    apiKey = authHeader.substring(7);
  } else if (apiKeyHeader) {
    apiKey = apiKeyHeader;
  }
  
  if (apiKey) {
    try {
      const result = await validateApiKey(apiKey);
      if (result.valid) {
        req.apiKey = result.keyData;
      }
    } catch (error) {
      console.error('Error validating optional API key:', error);
    }
  }
  
  next();
};
