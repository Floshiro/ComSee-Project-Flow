import { db } from "./db";
import { entitySchemas, entityFields, EntitySchemaWithFields, EntityField } from "@shared/schema";
import { eq } from "drizzle-orm";
import { z } from "zod";

class DynamicSchemaService {
  private schemaCache: Map<string, EntitySchemaWithFields> = new Map();
  private lastCacheUpdate: number = 0;
  private CACHE_TTL = 60000; // 1 minute

  async getAllSchemas(): Promise<EntitySchemaWithFields[]> {
    const schemas = await db.select().from(entitySchemas).where(eq(entitySchemas.isActive, true));
    const schemasWithFields = await Promise.all(
      schemas.map(async (schema) => {
        const fields = await db
          .select()
          .from(entityFields)
          .where(eq(entityFields.entitySchemaId, schema.id))
          .orderBy(entityFields.position);
        
        return {
          ...schema,
          fields: fields.filter(f => f.isActive),
        };
      })
    );
    
    return schemasWithFields;
  }

  async getSchemaBySlug(slug: string): Promise<EntitySchemaWithFields | null> {
    // Check cache
    const cached = this.schemaCache.get(slug);
    if (cached && Date.now() - this.lastCacheUpdate < this.CACHE_TTL) {
      return cached;
    }

    // Fetch from database
    const [schema] = await db
      .select()
      .from(entitySchemas)
      .where(eq(entitySchemas.slug, slug))
      .limit(1);

    if (!schema || !schema.isActive) {
      return null;
    }

    const fields = await db
      .select()
      .from(entityFields)
      .where(eq(entityFields.entitySchemaId, schema.id))
      .orderBy(entityFields.position);

    const schemaWithFields: EntitySchemaWithFields = {
      ...schema,
      fields: fields.filter(f => f.isActive),
    };

    // Update cache
    this.schemaCache.set(slug, schemaWithFields);
    this.lastCacheUpdate = Date.now();

    return schemaWithFields;
  }

  invalidateCache(slug?: string) {
    if (slug) {
      this.schemaCache.delete(slug);
    } else {
      this.schemaCache.clear();
    }
    this.lastCacheUpdate = 0;
  }

  generateValidator(schema: EntitySchemaWithFields): z.ZodObject<any> {
    const shape: Record<string, z.ZodTypeAny> = {};

    for (const field of schema.fields) {
      let validator: z.ZodTypeAny;

      switch (field.type) {
        case "string":
        case "email":
        case "url":
          validator = z.string();
          if (field.type === "email") {
            validator = (validator as z.ZodString).email("Format email invalide");
          } else if (field.type === "url") {
            validator = (validator as z.ZodString).url("Format URL invalide");
          }
          
          // Apply validation rules
          if (field.validation) {
            const val = field.validation as any;
            if (val.min) validator = (validator as z.ZodString).min(val.min);
            if (val.max) validator = (validator as z.ZodString).max(val.max);
            if (val.pattern) validator = (validator as z.ZodString).regex(new RegExp(val.pattern));
          }
          break;

        case "number":
          validator = z.number();
          if (field.validation) {
            const val = field.validation as any;
            if (val.min !== undefined) validator = (validator as z.ZodNumber).min(val.min);
            if (val.max !== undefined) validator = (validator as z.ZodNumber).max(val.max);
          }
          break;

        case "boolean":
          validator = z.boolean();
          break;

        case "date":
          validator = z.string().refine((val) => !isNaN(Date.parse(val)), {
            message: "Format de date invalide",
          });
          break;

        case "select":
          if (field.options && (field.options as any).choices) {
            const choices = (field.options as any).choices.map((c: any) => c.value);
            validator = z.enum(choices as [string, ...string[]]);
          } else {
            validator = z.string();
          }
          break;

        case "multiselect":
          validator = z.array(z.string());
          break;

        case "json":
          validator = z.any();
          break;

        default:
          validator = z.any();
      }

      // Apply required/optional
      if (!field.required) {
        validator = validator.optional();
      }

      // Apply default value
      if (field.defaultValue !== null && field.defaultValue !== undefined) {
        validator = validator.default(this.parseDefaultValue(field.defaultValue, field.type));
      }

      shape[field.name] = validator;
    }

    return z.object(shape);
  }

  private parseDefaultValue(defaultValue: string, type: string): any {
    if (!defaultValue) return null;

    switch (type) {
      case "number":
        return parseFloat(defaultValue);
      case "boolean":
        return defaultValue === "true" || defaultValue === "1";
      case "json":
      case "multiselect":
        try {
          return JSON.parse(defaultValue);
        } catch {
          return defaultValue;
        }
      default:
        return defaultValue;
    }
  }
}

export const dynamicSchemaService = new DynamicSchemaService();
