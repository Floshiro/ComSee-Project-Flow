import { db } from "../db";
import { wordpressSites, wordpressContent, wordpressPostTypes, wordpressContentHistory } from "@shared/schema";
import { eq, and, desc } from "drizzle-orm";
import { encryptPassword, decryptPassword } from "../encryption";

interface WPPost {
  id: number;
  title: { rendered: string };
  slug: string;
  status: string;
  modified: string;
  content?: { rendered: string };
  acf?: Record<string, any>;
}

interface WPPostType {
  name: string;
  slug: string;
  rest_base: string;
  _builtin: boolean;
}

export class WordPressService {
  
  private sanitizeAcfFieldsForUpdate(fields: Record<string, any>, parentKey: string = ''): Record<string, any> {
    const imageFieldPatterns = ['image', 'icon', 'photo', 'logo', 'background', 'thumbnail', 'avatar', 'picture', 'banner', 'cover'];
    
    const isLikelyImageField = (key: string): boolean => {
      const lowerKey = key.toLowerCase();
      return imageFieldPatterns.some(pattern => lowerKey.includes(pattern));
    };
    
    const sanitize = (value: any, key: string = ''): any => {
      if (value === null || value === undefined) {
        return null;
      }
      
      // Convert empty strings to null for image fields
      if (value === '' && isLikelyImageField(key)) {
        return null;
      }
      
      if (Array.isArray(value)) {
        return value.map((item, idx) => sanitize(item, key));
      }
      
      if (typeof value === 'object') {
        // Convert image objects to their ID
        if ('id' in value && ('url' in value || 'sizes' in value || 'filename' in value)) {
          return typeof value.id === 'number' ? value.id : parseInt(value.id, 10) || null;
        }
        
        if ('ID' in value && ('url' in value || 'sizes' in value || 'filename' in value)) {
          return typeof value.ID === 'number' ? value.ID : parseInt(value.ID, 10) || null;
        }
        
        const sanitizedObj: Record<string, any> = {};
        for (const objKey of Object.keys(value)) {
          sanitizedObj[objKey] = sanitize(value[objKey], objKey);
        }
        return sanitizedObj;
      }
      
      // Ensure integers for image fields that might be strings
      if (isLikelyImageField(key) && typeof value === 'string' && value !== '') {
        const parsed = parseInt(value, 10);
        return isNaN(parsed) ? null : parsed;
      }
      
      return value;
    };
    
    return sanitize(fields) as Record<string, any>;
  }

  private async getAuthHeaders(site: { username: string | null; applicationPassword: string | null }): Promise<HeadersInit> {
    if (!site.username || !site.applicationPassword) {
      return {};
    }

    const decryptedPassword = decryptPassword(site.applicationPassword);
    const credentials = Buffer.from(`${site.username}:${decryptedPassword}`).toString('base64');
    
    return {
      'Authorization': `Basic ${credentials}`,
      'Content-Type': 'application/json',
    };
  }

  async testConnection(siteUrl: string, username: string, applicationPassword: string): Promise<{ success: boolean; message: string; postTypes?: string[] }> {
    try {
      const apiUrl = siteUrl.replace(/\/$/, '') + '/wp-json/wp/v2';
      const credentials = Buffer.from(`${username}:${applicationPassword}`).toString('base64');
      
      const response = await fetch(`${apiUrl}/users/me`, {
        headers: {
          'Authorization': `Basic ${credentials}`,
        },
      });

      if (!response.ok) {
        if (response.status === 401) {
          return { success: false, message: "Identifiants invalides. Vérifiez le nom d'utilisateur et le mot de passe d'application." };
        }
        return { success: false, message: `Erreur de connexion: ${response.status} ${response.statusText}` };
      }

      const typesResponse = await fetch(`${apiUrl}/types`, {
        headers: { 'Authorization': `Basic ${credentials}` },
      });

      let postTypes: string[] = ['post', 'page'];
      if (typesResponse.ok) {
        const types = await typesResponse.json() as Record<string, WPPostType>;
        postTypes = Object.keys(types).filter(key => !['attachment', 'nav_menu_item', 'wp_block', 'wp_template', 'wp_template_part', 'wp_navigation'].includes(key));
      }

      return { success: true, message: "Connexion réussie!", postTypes };
    } catch (error) {
      console.error("WordPress connection test error:", error);
      return { success: false, message: `Erreur de connexion: ${(error as Error).message}` };
    }
  }

  async createSite(data: {
    clientId?: number | null;
    name: string;
    siteUrl: string;
    username?: string;
    applicationPassword?: string;
  }) {
    const apiUrl = data.siteUrl.replace(/\/$/, '') + '/wp-json/wp/v2';
    const encryptedPassword = data.applicationPassword ? encryptPassword(data.applicationPassword) : null;

    const [site] = await db.insert(wordpressSites).values({
      clientId: data.clientId || null,
      name: data.name,
      siteUrl: data.siteUrl.replace(/\/$/, ''),
      apiUrl,
      username: data.username || null,
      applicationPassword: encryptedPassword,
      isActive: true,
      syncStatus: 'pending',
    }).returning();

    return site;
  }

  async updateSite(id: number, data: {
    clientId?: number | null;
    name?: string;
    siteUrl?: string;
    username?: string;
    applicationPassword?: string;
    isActive?: boolean;
  }) {
    const updateData: any = { updatedAt: new Date() };
    
    if (data.clientId !== undefined) updateData.clientId = data.clientId;
    if (data.name) updateData.name = data.name;
    if (data.siteUrl) {
      updateData.siteUrl = data.siteUrl.replace(/\/$/, '');
      updateData.apiUrl = data.siteUrl.replace(/\/$/, '') + '/wp-json/wp/v2';
    }
    if (data.username) updateData.username = data.username;
    if (data.applicationPassword) {
      updateData.applicationPassword = encryptPassword(data.applicationPassword);
    }
    if (data.isActive !== undefined) updateData.isActive = data.isActive;

    const [site] = await db.update(wordpressSites)
      .set(updateData)
      .where(eq(wordpressSites.id, id))
      .returning();

    return site;
  }

  async deleteSite(id: number) {
    await db.delete(wordpressContent).where(eq(wordpressContent.siteId, id));
    await db.delete(wordpressPostTypes).where(eq(wordpressPostTypes.siteId, id));
    await db.delete(wordpressSites).where(eq(wordpressSites.id, id));
  }

  async getSites(clientId?: number | null) {
    if (clientId) {
      return db.select().from(wordpressSites).where(eq(wordpressSites.clientId, clientId));
    }
    return db.select().from(wordpressSites);
  }

  async getSiteById(id: number) {
    const [site] = await db.select().from(wordpressSites).where(eq(wordpressSites.id, id));
    return site;
  }

  async syncSiteContent(siteId: number): Promise<{ success: boolean; message: string; syncedCount?: number }> {
    const site = await this.getSiteById(siteId);
    if (!site) {
      return { success: false, message: "Site non trouvé" };
    }

    try {
      await db.update(wordpressSites)
        .set({ syncStatus: 'syncing', syncError: null })
        .where(eq(wordpressSites.id, siteId));

      const headers = await this.getAuthHeaders(site);
      
      const typesResponse = await fetch(`${site.apiUrl}/types`, { headers });
      if (!typesResponse.ok) {
        throw new Error(`Impossible de récupérer les types de contenu: ${typesResponse.status}`);
      }

      const types = await typesResponse.json() as Record<string, WPPostType>;
      const validTypes = Object.entries(types).filter(([key]) => 
        !['attachment', 'nav_menu_item', 'wp_block', 'wp_template', 'wp_template_part', 'wp_navigation'].includes(key)
      );

      await db.delete(wordpressPostTypes).where(eq(wordpressPostTypes.siteId, siteId));
      
      for (const [slug, typeData] of validTypes) {
        await db.insert(wordpressPostTypes).values({
          siteId,
          slug,
          name: typeData.name,
          isBuiltin: typeData._builtin || false,
          restBase: typeData.rest_base || slug,
          supportsAcf: true,
        });
      }

      let totalSynced = 0;

      for (const [, typeData] of validTypes) {
        const restBase = typeData.rest_base || typeData.slug;
        
        try {
          // Fetch posts with all fields first (including ACF if plugin exposes them)
          const postsUrl = `${site.apiUrl}/${restBase}?per_page=100`;
          const postsResponse = await fetch(postsUrl, { headers });
          if (!postsResponse.ok) continue;

          const posts = await postsResponse.json() as WPPost[];
          
          for (const post of posts) {
            // Try multiple approaches to get ACF fields
            let acfFields: Record<string, any> = {};
            
            // Method 1: ACF fields directly on post (if ACF to REST API is enabled)
            if (post.acf && Object.keys(post.acf).length > 0) {
              acfFields = post.acf;
            }
            
            // Method 2: Try fetching individual post with acf_format parameter
            if (Object.keys(acfFields).length === 0) {
              try {
                const singlePostUrl = `${site.apiUrl}/${restBase}/${post.id}?acf_format=standard`;
                const singleResponse = await fetch(singlePostUrl, { headers });
                if (singleResponse.ok) {
                  const singlePost = await singleResponse.json() as WPPost;
                  if (singlePost.acf && Object.keys(singlePost.acf).length > 0) {
                    acfFields = singlePost.acf;
                  }
                }
              } catch (e) {
                // Silently continue if this method fails
              }
            }
            
            // Method 3: Try ACF REST API v3 endpoint
            if (Object.keys(acfFields).length === 0) {
              try {
                const acfUrl = `${site.siteUrl}/wp-json/acf/v3/${restBase}/${post.id}`;
                const acfResponse = await fetch(acfUrl, { headers });
                if (acfResponse.ok) {
                  const acfData = await acfResponse.json();
                  if (acfData.acf && Object.keys(acfData.acf).length > 0) {
                    acfFields = acfData.acf;
                  }
                }
              } catch (e) {
                // Silently continue if this method fails
              }
            }
            
            // Method 4: Check meta fields as fallback
            if (Object.keys(acfFields).length === 0 && (post as any).meta) {
              acfFields = (post as any).meta;
            }
            
            console.log(`[WordPress] ${typeData.slug}/${post.id}: ${Object.keys(acfFields).length} ACF fields found`);
            
            const existingContent = await db.select()
              .from(wordpressContent)
              .where(and(
                eq(wordpressContent.siteId, siteId),
                eq(wordpressContent.wpId, post.id),
                eq(wordpressContent.postType, typeData.slug)
              ));

            const contentData = {
              siteId,
              wpId: post.id,
              postType: typeData.slug,
              title: post.title.rendered,
              slug: post.slug,
              status: post.status,
              wpModified: new Date(post.modified),
              acfFields,
              lastSyncAt: new Date(),
              syncStatus: 'synced' as const,
            };

            if (existingContent.length > 0) {
              await db.update(wordpressContent)
                .set({ ...contentData, updatedAt: new Date() })
                .where(eq(wordpressContent.id, existingContent[0].id));
            } else {
              await db.insert(wordpressContent).values(contentData);
            }
            totalSynced++;
          }
        } catch (err) {
          console.error(`Error syncing ${typeData.slug}:`, err);
        }
      }

      await db.update(wordpressSites)
        .set({ 
          syncStatus: 'success', 
          lastSyncAt: new Date(),
          syncError: null,
          updatedAt: new Date()
        })
        .where(eq(wordpressSites.id, siteId));

      return { success: true, message: `Synchronisation réussie`, syncedCount: totalSynced };
    } catch (error) {
      const errorMessage = (error as Error).message;
      await db.update(wordpressSites)
        .set({ syncStatus: 'error', syncError: errorMessage, updatedAt: new Date() })
        .where(eq(wordpressSites.id, siteId));

      return { success: false, message: `Erreur de synchronisation: ${errorMessage}` };
    }
  }

  async getContent(siteId: number, postType?: string) {
    if (postType) {
      return db.select()
        .from(wordpressContent)
        .where(and(
          eq(wordpressContent.siteId, siteId),
          eq(wordpressContent.postType, postType)
        ))
        .orderBy(desc(wordpressContent.wpModified));
    }
    return db.select()
      .from(wordpressContent)
      .where(eq(wordpressContent.siteId, siteId))
      .orderBy(desc(wordpressContent.wpModified));
  }

  async getContentById(contentId: number) {
    const [content] = await db.select()
      .from(wordpressContent)
      .where(eq(wordpressContent.id, contentId));
    return content;
  }

  async getPostTypes(siteId: number) {
    return db.select()
      .from(wordpressPostTypes)
      .where(eq(wordpressPostTypes.siteId, siteId));
  }

  async updateContent(contentId: number, userId: string, acfFields: Record<string, any>): Promise<{ success: boolean; message: string }> {
    const content = await this.getContentById(contentId);
    if (!content) {
      return { success: false, message: "Contenu non trouvé" };
    }

    const site = await this.getSiteById(content.siteId);
    if (!site) {
      return { success: false, message: "Site non trouvé" };
    }

    await db.insert(wordpressContentHistory).values({
      contentId,
      userId,
      action: 'update',
      previousData: content.acfFields as any,
      newData: acfFields,
    });

    await db.update(wordpressContent)
      .set({ 
        acfFields,
        syncStatus: 'modified',
        updatedAt: new Date()
      })
      .where(eq(wordpressContent.id, contentId));

    return { success: true, message: "Contenu mis à jour localement" };
  }

  async pushContentToWordPress(contentId: number, userId: string): Promise<{ success: boolean; message: string }> {
    const content = await this.getContentById(contentId);
    if (!content) {
      return { success: false, message: "Contenu non trouvé" };
    }

    const site = await this.getSiteById(content.siteId);
    if (!site) {
      return { success: false, message: "Site non trouvé" };
    }

    try {
      const headers = await this.getAuthHeaders(site);
      
      const postTypes = await this.getPostTypes(site.id);
      const postType = postTypes.find(pt => pt.slug === content.postType);
      const restBase = postType?.restBase || content.postType;

      const sanitizedAcf = this.sanitizeAcfFieldsForUpdate(content.acfFields as Record<string, any> || {});
      
      console.log('[WordPress] Pushing sanitized ACF to WP:', JSON.stringify(sanitizedAcf).substring(0, 500));
      
      const response = await fetch(`${site.apiUrl}/${restBase}/${content.wpId}`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          acf: sanitizedAcf,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Erreur WordPress: ${response.status} - ${errorText}`);
      }

      await db.insert(wordpressContentHistory).values({
        contentId,
        userId,
        action: 'push_to_wp',
        previousData: null,
        newData: content.acfFields as any,
      });

      await db.update(wordpressContent)
        .set({ 
          syncStatus: 'synced',
          lastSyncAt: new Date(),
          updatedAt: new Date()
        })
        .where(eq(wordpressContent.id, contentId));

      return { success: true, message: "Contenu publié sur WordPress" };
    } catch (error) {
      const errorMessage = (error as Error).message;
      await db.update(wordpressContent)
        .set({ syncStatus: 'error', updatedAt: new Date() })
        .where(eq(wordpressContent.id, contentId));

      return { success: false, message: errorMessage };
    }
  }

  async getContentHistory(contentId: number) {
    return db.select()
      .from(wordpressContentHistory)
      .where(eq(wordpressContentHistory.contentId, contentId))
      .orderBy(desc(wordpressContentHistory.createdAt));
  }

  // Parse ACF export JSON and extract field definitions
  parseAcfSchema(acfExportJson: any[]): Record<string, any> {
    const parsedSchema: Record<string, any> = {};
    
    const parseField = (field: any): any => {
      const fieldDef: any = {
        key: field.key,
        name: field.name,
        label: field.label,
        type: field.type,
        instructions: field.instructions || '',
        required: field.required || false,
      };
      
      // Handle grouped fields
      if (field.sub_fields && Array.isArray(field.sub_fields)) {
        fieldDef.subFields = field.sub_fields.map(parseField);
      }
      
      // Handle repeater fields
      if (field.type === 'repeater' && field.sub_fields) {
        fieldDef.subFields = field.sub_fields.map(parseField);
        fieldDef.min = field.min || 0;
        fieldDef.max = field.max || 0;
        fieldDef.buttonLabel = field.button_label || 'Ajouter';
      }
      
      // Handle select/checkbox/radio choices
      if (field.choices) {
        fieldDef.choices = field.choices;
      }
      
      return fieldDef;
    };
    
    for (const group of acfExportJson) {
      if (!group.key || !group.fields) continue;
      
      const groupKey = group.key;
      parsedSchema[groupKey] = {
        title: group.title || groupKey,
        fields: [],
        location: group.location || [],
      };
      
      for (const field of group.fields) {
        // Skip tab fields (they're just for UI organization)
        if (field.type === 'tab') continue;
        
        const parsedField = parseField(field);
        if (parsedField.name) {
          parsedSchema[groupKey].fields.push(parsedField);
        }
      }
    }
    
    return parsedSchema;
  }

  async importAcfSchema(siteId: number, acfExportJson: any[]): Promise<{ success: boolean; message: string; fieldCount?: number }> {
    const site = await this.getSiteById(siteId);
    if (!site) {
      return { success: false, message: "Site non trouvé" };
    }

    try {
      const parsedSchema = this.parseAcfSchema(acfExportJson);
      
      // Count total fields
      let fieldCount = 0;
      for (const groupKey of Object.keys(parsedSchema)) {
        fieldCount += parsedSchema[groupKey].fields.length;
        for (const field of parsedSchema[groupKey].fields) {
          if (field.subFields) {
            fieldCount += field.subFields.length;
          }
        }
      }
      
      await db.update(wordpressSites)
        .set({ 
          acfSchema: parsedSchema,
          updatedAt: new Date()
        })
        .where(eq(wordpressSites.id, siteId));

      console.log(`[WordPress] ACF schema imported for site ${siteId}: ${Object.keys(parsedSchema).length} groups, ${fieldCount} fields`);
      
      return { 
        success: true, 
        message: `Schéma ACF importé: ${Object.keys(parsedSchema).length} groupe(s), ${fieldCount} champ(s)`,
        fieldCount
      };
    } catch (error) {
      const errorMessage = (error as Error).message;
      console.error(`[WordPress] Error importing ACF schema:`, error);
      return { success: false, message: `Erreur d'importation: ${errorMessage}` };
    }
  }

  async getAcfSchema(siteId: number): Promise<Record<string, any> | null> {
    const site = await this.getSiteById(siteId);
    return site?.acfSchema as Record<string, any> | null;
  }

  async uploadMedia(siteId: number, file: { buffer: Buffer; filename: string; mimetype: string }): Promise<{ success: boolean; mediaId?: number; url?: string; message: string }> {
    const site = await this.getSiteById(siteId);
    if (!site) {
      return { success: false, message: "Site non trouvé" };
    }

    if (!site.username || !site.applicationPassword) {
      return { success: false, message: "Identifiants WordPress requis pour l'upload" };
    }

    try {
      const decryptedPassword = decryptPassword(site.applicationPassword);
      const credentials = Buffer.from(`${site.username}:${decryptedPassword}`).toString('base64');
      
      const formData = new FormData();
      const blob = new Blob([file.buffer], { type: file.mimetype });
      formData.append('file', blob, file.filename);

      const response = await fetch(`${site.apiUrl}/media`, {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${credentials}`,
          'Content-Disposition': `attachment; filename="${file.filename}"`,
        },
        body: formData,
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`[WordPress] Media upload error:`, errorText);
        return { 
          success: false, 
          message: `Erreur d'upload: ${response.status} - ${response.statusText}` 
        };
      }

      const media = await response.json() as { id: number; source_url: string };
      console.log(`[WordPress] Media uploaded: ID ${media.id}, URL: ${media.source_url}`);
      
      return { 
        success: true, 
        mediaId: media.id, 
        url: media.source_url,
        message: "Image uploadée avec succès" 
      };
    } catch (error) {
      console.error(`[WordPress] Media upload error:`, error);
      return { success: false, message: `Erreur d'upload: ${(error as Error).message}` };
    }
  }

  // Get flattened field list for UI rendering
  getFlattenedFields(schema: Record<string, any> | null): Array<{ name: string; label: string; type: string; groupTitle: string; subFields?: any[] }> {
    if (!schema) return [];
    
    const fields: Array<{ name: string; label: string; type: string; groupTitle: string; subFields?: any[] }> = [];
    
    for (const groupKey of Object.keys(schema)) {
      const group = schema[groupKey];
      for (const field of group.fields || []) {
        fields.push({
          name: field.name,
          label: field.label,
          type: field.type,
          groupTitle: group.title,
          subFields: field.subFields,
        });
      }
    }
    
    return fields;
  }
}

export const wordpressService = new WordPressService();
