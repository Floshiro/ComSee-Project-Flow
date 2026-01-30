import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';
import { Readable } from 'stream';

export class GoogleDriveService {
  private oauth2Client: OAuth2Client;

  constructor(oauth2Client: OAuth2Client) {
    this.oauth2Client = oauth2Client;
  }

  /**
   * Upload une image sur Google Drive
   * @param imageBuffer Buffer de l'image
   * @param fileName Nom du fichier
   * @param folderId ID du dossier Drive (optionnel)
   * @returns Informations sur le fichier uploadé
   */
  async uploadImage(imageBuffer: Buffer, fileName: string, folderId?: string): Promise<{
    id: string;
    name: string;
    webViewLink: string;
    webContentLink: string;
  }> {
    const drive = google.drive({ version: 'v3', auth: this.oauth2Client });

    // Créer un stream à partir du buffer
    const bufferStream = new Readable();
    bufferStream.push(imageBuffer);
    bufferStream.push(null);

    const fileMetadata: any = {
      name: fileName,
      mimeType: 'image/png'
    };

    if (folderId) {
      fileMetadata.parents = [folderId];
    }

    const response = await drive.files.create({
      requestBody: fileMetadata,
      media: {
        mimeType: 'image/png',
        body: bufferStream
      },
      fields: 'id, name, webViewLink, webContentLink'
    });

    // Rendre le fichier accessible via lien
    await drive.permissions.create({
      fileId: response.data.id!,
      requestBody: {
        role: 'reader',
        type: 'anyone'
      }
    });

    // Récupérer les liens mis à jour
    const fileInfo = await drive.files.get({
      fileId: response.data.id!,
      fields: 'id, name, webViewLink, webContentLink'
    });

    return {
      id: fileInfo.data.id!,
      name: fileInfo.data.name!,
      webViewLink: fileInfo.data.webViewLink!,
      webContentLink: fileInfo.data.webContentLink || `https://drive.google.com/uc?id=${fileInfo.data.id}&export=download`
    };
  }

  /**
   * Créer ou trouver un dossier sur Drive
   */
  async findOrCreateFolder(folderName: string, parentFolderId?: string): Promise<string> {
    const drive = google.drive({ version: 'v3', auth: this.oauth2Client });

    // Chercher si le dossier existe déjà
    let query = `name='${folderName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
    if (parentFolderId) {
      query += ` and '${parentFolderId}' in parents`;
    }

    const searchResult = await drive.files.list({
      q: query,
      fields: 'files(id, name)'
    });

    if (searchResult.data.files && searchResult.data.files.length > 0) {
      return searchResult.data.files[0].id!;
    }

    // Créer le dossier
    const folderMetadata: any = {
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder'
    };

    if (parentFolderId) {
      folderMetadata.parents = [parentFolderId];
    }

    const folder = await drive.files.create({
      requestBody: folderMetadata,
      fields: 'id'
    });

    return folder.data.id!;
  }

  /**
   * Lister les fichiers dans un dossier
   */
  async listFiles(folderId?: string): Promise<Array<{ id: string; name: string; webViewLink: string }>> {
    const drive = google.drive({ version: 'v3', auth: this.oauth2Client });

    let query = "mimeType contains 'image/' and trashed=false";
    if (folderId) {
      query += ` and '${folderId}' in parents`;
    }

    const result = await drive.files.list({
      q: query,
      fields: 'files(id, name, webViewLink)',
      orderBy: 'createdTime desc',
      pageSize: 100
    });

    return (result.data.files || []).map(f => ({
      id: f.id!,
      name: f.name!,
      webViewLink: f.webViewLink!
    }));
  }

  /**
   * Créer un Google Document
   * @param title Titre du document
   * @param folderId ID du dossier Drive (optionnel)
   * @returns Informations sur le document créé
   */
  async createDocument(title: string, folderId?: string): Promise<{
    id: string;
    name: string;
    webViewLink: string;
  }> {
    const drive = google.drive({ version: 'v3', auth: this.oauth2Client });

    const fileMetadata: any = {
      name: title,
      mimeType: 'application/vnd.google-apps.document'
    };

    if (folderId) {
      fileMetadata.parents = [folderId];
    }

    const response = await drive.files.create({
      requestBody: fileMetadata,
      fields: 'id, name, webViewLink'
    });

    // Rendre le document accessible en écriture via lien
    await drive.permissions.create({
      fileId: response.data.id!,
      requestBody: {
        role: 'writer',
        type: 'anyone'
      }
    });

    // Récupérer les liens mis à jour
    const fileInfo = await drive.files.get({
      fileId: response.data.id!,
      fields: 'id, name, webViewLink'
    });

    return {
      id: fileInfo.data.id!,
      name: fileInfo.data.name!,
      webViewLink: fileInfo.data.webViewLink!
    };
  }
}
