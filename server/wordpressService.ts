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
    scheduledDate?: string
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

      // Determine status and date based on scheduled date
      let status = "publish";
      let postDate: string | undefined;
      
      if (scheduledDate) {
        const scheduledDateTime = new Date(scheduledDate);
        const now = new Date();
        
        if (scheduledDateTime > now) {
          status = "future"; // WordPress uses 'future' for scheduled posts
          postDate = scheduledDateTime.toISOString();
        }
      }

      // Prepare post data
      const postData: any = {
        title: title,
        content: content,
        status: status,
        featured_media: featuredMediaId,
        // Add Yoast SEO meta fields if Yoast plugin is installed
        yoast_meta: {
          yoast_wpseo_title: metaTitle,
          yoast_wpseo_metadesc: metaDescription,
        },
      };

      // Add date if scheduled
      if (postDate) {
        postData.date = postDate;
      }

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
