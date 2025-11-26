export interface WordPressPost {
  id: number;
  link: string;
  status: string;
}

export interface WordPressCredentials {
  siteUrl: string;
  username: string;
  applicationPassword: string;
}

export class WordPressService {
  // Mapping from ACF field keys to field names (for WordPress REST API)
  private acfFieldNameMapping: Record<string, string> = {
    'field_article_title_flotacion': 'titre_h1_article_flottaison',
    'field_article_resumen_seo': 'article_resume_seo',
    'field_article_titulo_bloque_1': 'titre_bloc_1',
    'field_article_parrafo_bloque_1': 'paragraphe_bloc_1_article',
    'field_article_titulo_respuesta': 'titre_reponse_auxiliaire',
    'field_article_parrafo_respuesta': 'paragraphes_reponse_auxiliaire',
    'field_article_titulo_final': 'titre_bloc_final',
    'field_article_parrafo_final': 'paragraphe_bloc_final',
  };

  // Transform ACF values from keys to names
  private transformAcfKeysToNames(acfValues: Record<string, any>): Record<string, any> {
    const transformed: Record<string, any> = {};
    for (const [key, value] of Object.entries(acfValues)) {
      const fieldName = this.acfFieldNameMapping[key] || key;
      transformed[fieldName] = value;
      if (fieldName !== key) {
        console.log(`  Mapped ACF key ${key} → name ${fieldName}`);
      }
    }
    return transformed;
  }

  // Publish article to WordPress using REST API
  async publishArticle(
    credentials: WordPressCredentials,
    title: string,
    content: string,
    metaTitle: string,
    metaDescription: string,
    featuredImageUrl?: string,
    acfValues?: Record<string, any>
  ): Promise<WordPressPost> {
    try {
      // Clean up site URL (remove trailing slash)
      const siteUrl = credentials.siteUrl.replace(/\/$/, "");
      const apiUrl = `${siteUrl}/wp-json/wp/v2/posts`;

      // Create Basic Auth header
      const auth = Buffer.from(`${credentials.username}:${credentials.applicationPassword}`).toString("base64");

      // Upload featured image if provided
      let featuredMediaId: number | undefined;
      if (featuredImageUrl) {
        try {
          featuredMediaId = await this.uploadFeaturedImage(credentials, featuredImageUrl, title);
        } catch (error) {
          console.error("Error uploading featured image:", error);
          // Continue without image if upload fails
        }
      }

      // Prepare post data (without ACF fields - ACF fields will be sent separately)
      const postData: any = {
        title: title,
        // If we have ACF values, don't put content in the description field
        // Content will be distributed across ACF fields instead
        content: acfValues && Object.keys(acfValues).length > 0 ? "" : content,
        status: "publish",
        featured_media: featuredMediaId,
        // Add Yoast SEO meta fields if Yoast plugin is installed
        yoast_meta: {
          yoast_wpseo_title: metaTitle,
          yoast_wpseo_metadesc: metaDescription,
        },
      };

      // Create post
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Basic ${auth}`,
        },
        body: JSON.stringify(postData),
      });

      if (!response.ok) {
        const error = await response.text();
        console.error("WordPress API error:", error);
        throw new Error(`Erreur WordPress: ${response.status} - ${error}`);
      }

      const post = await response.json();
      
      // Update ACF fields AFTER post creation (if ACF values provided)
      if (acfValues && Object.keys(acfValues).length > 0) {
        try {
          // Transform ACF keys to names before sending to WordPress
          const transformedAcfValues = this.transformAcfKeysToNames(acfValues);
          await this.updateAcfFields(credentials, post.id, transformedAcfValues);
        } catch (acfError) {
          console.error("Error updating ACF fields:", acfError);
          // Continue even if ACF update fails - post was created
        }
      }
      
      return {
        id: post.id,
        link: post.link,
        status: post.status,
      };
    } catch (error) {
      console.error("Error publishing to WordPress:", error);
      throw new Error("Impossible de publier l'article sur WordPress");
    }
  }

  // Update ACF fields for a post via REST API
  private async updateAcfFields(
    credentials: WordPressCredentials,
    postId: number,
    acfValues: Record<string, any>
  ): Promise<void> {
    try {
      const siteUrl = credentials.siteUrl.replace(/\/$/, "");
      
      const auth = Buffer.from(`${credentials.username}:${credentials.applicationPassword}`).toString("base64");
      
      console.log(`Attempting to update ACF fields for post ${postId}`);
      console.log(`ACF fields to update:`, Object.keys(acfValues));
      
      // Try two different approaches for ACF field updates
      
      // Approach 1: Update via wp/v2/posts with acf field keys directly
      await this.tryUpdateAcfFieldsApproach1(siteUrl, postId, acfValues, auth);
      
      // Approach 2: Try ACF-specific endpoint if available
      await this.tryUpdateAcfFieldsApproach2(siteUrl, postId, acfValues, auth);
    } catch (error) {
      console.error("Error in updateAcfFields:", error);
      // Don't throw - post was created successfully even if ACF update fails
    }
  }

  // Try updating ACF fields at the post level
  private async tryUpdateAcfFieldsApproach1(
    siteUrl: string,
    postId: number,
    acfValues: Record<string, any>,
    auth: string
  ): Promise<void> {
    try {
      const updateUrl = `${siteUrl}/wp-json/wp/v2/posts/${postId}`;
      
      // Approach 1a: Send ACF fields directly at post level
      const updateData: any = { ...acfValues };
      
      console.log(`[Approach 1a] Sending ACF fields at post level...`);
      console.log(`  Fields:`, Object.keys(updateData));
      let response = await fetch(updateUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Basic ${auth}`,
        },
        body: JSON.stringify(updateData),
      });
      
      const responseText = await response.text();
      console.log(`  Response status: ${response.status}`);
      if (responseText) {
        try {
          console.log(`  Response body:`, JSON.parse(responseText));
        } catch (e) {
          console.log(`  Response body (raw):`, responseText);
        }
      }
      
      if (response.ok) {
        console.log(`✓ [Approach 1a] Response OK`);
        return;
      }
      
      // Approach 1b: Send within an 'acf' object (nested)
      console.log(`[Approach 1b] Sending ACF fields within 'acf' object...`);
      const updateDataWithAcfObject: any = { acf: acfValues };
      
      response = await fetch(updateUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Basic ${auth}`,
        },
        body: JSON.stringify(updateDataWithAcfObject),
      });
      
      const responseText2 = await response.text();
      console.log(`  Response status: ${response.status}`);
      if (responseText2) {
        try {
          console.log(`  Response body:`, JSON.parse(responseText2));
        } catch (e) {
          console.log(`  Response body (raw):`, responseText2);
        }
      }
      
      if (response.ok) {
        console.log(`✓ [Approach 1b] Response OK`);
      }
    } catch (error) {
      console.warn(`Approach 1 failed:`, error instanceof Error ? error.message : String(error));
    }
  }

  // Try updating via ACF-specific endpoints
  private async tryUpdateAcfFieldsApproach2(
    siteUrl: string,
    postId: number,
    acfValues: Record<string, any>,
    auth: string
  ): Promise<void> {
    try {
      // Try ACF Pro REST API endpoint patterns
      
      // Pattern 1: /wp-json/acf/v3/posts/{postId}
      console.log(`[Approach 2a] Trying ACF v3 POST endpoint...`);
      let response = await fetch(`${siteUrl}/wp-json/acf/v3/posts/${postId}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Basic ${auth}`,
        },
        body: JSON.stringify(acfValues),
      });
      
      let responseText = await response.text();
      console.log(`  Response status: ${response.status}`);
      if (responseText) {
        try {
          console.log(`  Response body:`, JSON.parse(responseText));
        } catch (e) {
          console.log(`  Response body (raw):`, responseText.substring(0, 500));
        }
      }
      
      if (response.ok) {
        console.log(`✓ [Approach 2a] Successfully updated via ACF v3 POST`);
        return;
      }
      
      // Pattern 2: /wp-json/acf/v3/posts/{postId} with PUT
      console.log(`[Approach 2b] Trying ACF v3 PUT endpoint...`);
      response = await fetch(`${siteUrl}/wp-json/acf/v3/posts/${postId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Basic ${auth}`,
        },
        body: JSON.stringify(acfValues),
      });
      
      responseText = await response.text();
      console.log(`  Response status: ${response.status}`);
      if (responseText) {
        try {
          console.log(`  Response body:`, JSON.parse(responseText));
        } catch (e) {
          console.log(`  Response body (raw):`, responseText.substring(0, 500));
        }
      }
      
      if (response.ok) {
        console.log(`✓ [Approach 2b] Successfully updated via ACF v3 PUT`);
      }
      
    } catch (error) {
      console.warn(`Approach 2 failed:`, error instanceof Error ? error.message : String(error));
    }
  }

  // Upload featured image to WordPress media library
  private async uploadFeaturedImage(
    credentials: WordPressCredentials,
    imageUrl: string,
    title: string
  ): Promise<number> {
    try {
      // Download image from URL
      const imageResponse = await fetch(imageUrl);
      if (!imageResponse.ok) {
        throw new Error("Impossible de télécharger l'image");
      }

      const imageBuffer = await imageResponse.arrayBuffer();
      const imageBlob = new Blob([imageBuffer]);

      // Clean up site URL
      const siteUrl = credentials.siteUrl.replace(/\/$/, "");
      const mediaUrl = `${siteUrl}/wp-json/wp/v2/media`;

      // Create Basic Auth header
      const auth = Buffer.from(`${credentials.username}:${credentials.applicationPassword}`).toString("base64");

      // Create form data
      const formData = new FormData();
      formData.append("file", imageBlob, `${title.replace(/[^a-z0-9]/gi, "-").toLowerCase()}.png`);
      formData.append("title", title);

      // Upload media
      const response = await fetch(mediaUrl, {
        method: "POST",
        headers: {
          "Authorization": `Basic ${auth}`,
        },
        body: formData,
      });

      if (!response.ok) {
        const error = await response.text();
        console.error("WordPress media upload error:", error);
        throw new Error(`Erreur upload media: ${response.status}`);
      }

      const media = await response.json();
      return media.id;
    } catch (error) {
      console.error("Error uploading featured image:", error);
      throw error;
    }
  }

  // Test WordPress credentials
  async testConnection(credentials: WordPressCredentials): Promise<boolean> {
    try {
      const siteUrl = credentials.siteUrl.replace(/\/$/, "");
      const apiUrl = `${siteUrl}/wp-json/wp/v2/posts?per_page=1`;

      const auth = Buffer.from(`${credentials.username}:${credentials.applicationPassword}`).toString("base64");

      const response = await fetch(apiUrl, {
        method: "GET",
        headers: {
          "Authorization": `Basic ${auth}`,
        },
      });

      return response.ok;
    } catch (error) {
      console.error("Error testing WordPress connection:", error);
      return false;
    }
  }
}

export const wordpressService = new WordPressService();
