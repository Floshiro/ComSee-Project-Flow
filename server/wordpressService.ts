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
        content: content,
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
          await this.updateAcfFields(credentials, post.id, acfValues);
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
      let response = await fetch(updateUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Basic ${auth}`,
        },
        body: JSON.stringify(updateData),
      });
      
      if (response.ok) {
        console.log(`✓ [Approach 1a] Successfully updated via post-level fields`);
        return;
      }
      
      // Approach 1b: Send within an 'acf' object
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
      
      if (response.ok) {
        console.log(`✓ [Approach 1b] Successfully updated via acf object`);
      } else {
        console.warn(`✗ [Approach 1b] Failed: ${response.status}`);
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
      // Try ACF v3 endpoint
      const acfUrl = `${siteUrl}/wp-json/acf/v3/posts/${postId}`;
      
      console.log(`[Approach 2] Trying ACF v3 endpoint...`);
      
      const response = await fetch(acfUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Basic ${auth}`,
        },
        body: JSON.stringify({ acf: acfValues }),
      });
      
      if (response.ok) {
        console.log(`✓ [Approach 2] Successfully updated via ACF v3 endpoint`);
      } else {
        console.warn(`✗ [Approach 2] ACF v3 endpoint returned: ${response.status}`);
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
