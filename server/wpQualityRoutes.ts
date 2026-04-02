import { Router } from "express";
import { z } from "zod";
import PDFDocument from "pdfkit";
import { db } from "./db";
import { wpQualityAudits, clients } from "@shared/schema";
import { eq, desc } from "drizzle-orm";
import { requireRole } from "./auth";
import { sql } from "drizzle-orm";

const router = Router();

const requireStaff = requireRole(["admin", "collaborator"]);

// ---- VALIDATION SCHEMAS ----
const createAuditSchema = z.object({
  clientId: z.number().int().positive().nullable().optional(),
  name: z.string().min(1).max(255).optional(),
  status: z.enum(["en_cours", "termine", "envoye_client"]).optional(),
  assigneeId: z.string().nullable().optional(),
  checkData: z.record(z.unknown()).optional(),
  pages: z.array(z.object({ id: z.string(), name: z.string() })).optional(),
});

const updateAuditSchema = createAuditSchema.partial();

// ---- CHECKLIST CONSTANTS (mirrored for server-side PDF) ----
type CheckFormat = "d" | "t" | "m";

interface ItemCheckState {
  d?: boolean;
  t?: boolean;
  m?: boolean;
  checked?: boolean;
  note?: string;
}

interface CustomCriterion {
  id: string;
  label: string;
  formats: CheckFormat[] | null;
}

interface CheckData {
  header: Record<string, ItemCheckState>;
  footer: Record<string, ItemCheckState>;
  pages: Record<string, Record<string, ItemCheckState>>;
  customCriteria?: CustomCriterion[];
}

interface PageEntry {
  id: string;
  name: string;
}

interface ChecklistItem {
  id: string;
  label: string;
  formats: CheckFormat[] | null;
}

interface PillarDef {
  id: string;
  label: string;
  items: ChecklistItem[];
}

const FA: CheckFormat[] = ["d", "t", "m"];
const FM: CheckFormat[] = ["m"];

const HEADER_ITEMS: ChecklistItem[] = [
  { id: "h1", label: "Menu accessible", formats: FA },
  { id: "h2", label: "Liens cliquables et corrects", formats: FA },
  { id: "h3", label: "Alignement propre", formats: FA },
  { id: "h4", label: "Bouton appel en mobile présent", formats: FM },
  { id: "h5", label: "Effet sticky au scroll présent", formats: FA },
  { id: "h6", label: "Favicon", formats: null },
];

const FOOTER_ITEMS: ChecklistItem[] = [
  { id: "fo1", label: "Mentions légales / CGV présents", formats: FA },
  { id: "fo2", label: "Liens (menu, contact, logo…)", formats: FA },
  { id: "fo3", label: "Alignement propre", formats: FA },
  { id: "fo4", label: "Infos sur l'entreprise", formats: FA },
  { id: "fo5", label: "Lien vers com-see.com", formats: FA },
  { id: "fo6", label: "Cookies présents", formats: null },
];

const PILLARS: PillarDef[] = [
  {
    id: "fonc", label: "Fonctionnel", items: [
      { id: "f1", label: "Liens", formats: FA },
      { id: "f2", label: "Animations & effets hover", formats: FA },
      { id: "f3", label: "Formulaires fonctionnels", formats: FA },
      { id: "f4", label: "Vidéos et médias embarqués", formats: FA },
    ],
  },
  {
    id: "esth", label: "Esthétique", items: [
      { id: "e1", label: "Cohérence maquette/intégration", formats: FA },
      { id: "e2", label: "Marges internes mobile", formats: FA },
      { id: "e3", label: "Typographies", formats: FA },
      { id: "e4", label: "Couleurs", formats: FA },
      { id: "e5", label: "Images et vidéos", formats: FA },
      { id: "e6", label: "Animations fluides", formats: FA },
    ],
  },
  {
    id: "cont", label: "Contenus", items: [
      { id: "c1", label: "Incohérence marque/produit", formats: null },
      { id: "c2", label: "Orthographe / grammaire", formats: null },
      { id: "c3", label: "Lorem ipsum", formats: null },
      { id: "c4", label: "Liens maillage interne", formats: null },
      { id: "c5", label: "Slug", formats: null },
      { id: "c6", label: "Meta title et description", formats: null },
      { id: "c7", label: "Structure SEO", formats: null },
      { id: "c8", label: "Balise ALT Images", formats: null },
    ],
  },
];

function getState(cd: CheckData, ctx: string, pid: string, iid: string): ItemCheckState {
  if (ctx === "header") return cd.header?.[iid] ?? {};
  if (ctx === "footer") return cd.footer?.[iid] ?? {};
  return cd.pages?.[pid]?.[iid] ?? {};
}

function isDone(is: ItemCheckState, formats: CheckFormat[] | null): boolean {
  if (!formats) return !!is.checked;
  return formats.every(f => !!is[f]);
}

function countChecks(is: ItemCheckState, formats: CheckFormat[] | null): { d: number; t: number } {
  if (!formats) return { d: is.checked ? 1 : 0, t: 1 };
  return { d: formats.filter(f => !!is[f]).length, t: formats.length };
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").trim();
}

// ---- PDF GENERATION ----
function generateAuditPdf(
  doc: InstanceType<typeof PDFDocument>,
  auditName: string,
  clientName: string,
  cd: CheckData,
  pages: PageEntry[]
): void {
  const LEFT = 50;
  const RIGHT = doc.page.width - 50;
  const WIDTH = RIGHT - LEFT;

  function sectionTitle(label: string, color: string) {
    doc.moveDown(0.5);
    doc.rect(LEFT, doc.y, WIDTH, 18).fill(color).stroke();
    doc.fillColor("white").fontSize(10).font("Helvetica-Bold")
      .text(label, LEFT + 6, doc.y - 15, { width: WIDTH - 10 });
    doc.fillColor("black").moveDown(0.5);
  }

  function scoreBar(done: number, total: number, x: number, y: number, w: number) {
    const pct = total ? done / total : 0;
    doc.rect(x, y, w, 6).strokeColor("#ddd").lineWidth(1).stroke();
    if (pct > 0) {
      const col = pct === 1 ? "#3B6D11" : "#f59e0b";
      doc.rect(x, y, w * pct, 6).fill(col);
    }
  }

  function itemRow(item: ChecklistItem, is: ItemCheckState, indent: number) {
    const done = isDone(is, item.formats);
    const note = is.note ? stripHtml(is.note) : "";
    const count = countChecks(is, item.formats);
    const color = done ? "#888" : "#222";

    doc.fontSize(8).fillColor(color).font(done ? "Helvetica" : "Helvetica")
      .text(`${done ? "✓" : "○"} ${item.label}`, LEFT + indent, doc.y, { continued: true, width: WIDTH - indent - 80 });

    const statusText = item.formats
      ? `${count.d}/${count.t} (${item.formats.map(f => ({ d: "D", t: "T", m: "M" }[f])).join("/")})`
      : done ? "Validé" : "Non validé";
    doc.fillColor(done ? "#3B6D11" : "#dc2626").text(statusText, { width: 80, align: "right" });

    if (note) {
      doc.fontSize(7).fillColor("#777").font("Helvetica-Oblique")
        .text(`Note: ${note.slice(0, 150)}${note.length > 150 ? "…" : ""}`, LEFT + indent + 10, doc.y, { width: WIDTH - indent - 10 });
    }
    doc.moveDown(0.2);
  }

  // ---- HEADER ----
  doc.fontSize(16).font("Helvetica-Bold").fillColor("#111").text(`Checklist Qualité WP`, { align: "center" });
  doc.fontSize(12).font("Helvetica").fillColor("#444").text(auditName, { align: "center" });
  doc.fontSize(9).fillColor("#888")
    .text(`${clientName ? `Client : ${clientName} · ` : ""}Date : ${new Date().toLocaleDateString("fr-FR")}`, { align: "center" });
  doc.moveDown(1);

  // ---- GLOBAL SCORES ----
  let globalDone = 0, globalTotal = 0;

  function calcSection(items: ChecklistItem[], ctx: string) {
    return items.reduce((acc, item) => {
      const is = getState(cd, ctx, "g", item.id);
      const c = countChecks(is, item.formats);
      acc.d += c.d; acc.t += c.t;
      return acc;
    }, { d: 0, t: 0 });
  }

  const hScore = calcSection(HEADER_ITEMS, "header");
  const fScore = calcSection(FOOTER_ITEMS, "footer");
  globalDone += hScore.d + fScore.d;
  globalTotal += hScore.t + fScore.t;

  pages.forEach(p => {
    PILLARS.forEach(pil => {
      pil.items.forEach(item => {
        const is = getState(cd, "pages", p.id, item.id);
        const c = countChecks(is, item.formats);
        globalDone += c.d; globalTotal += c.t;
      });
    });
  });

  const globalPct = globalTotal ? Math.round(globalDone / globalTotal * 100) : 0;
  doc.fontSize(11).font("Helvetica-Bold").fillColor("#111")
    .text(`Score global : ${globalPct}% (${globalDone}/${globalTotal} checks validés)`, LEFT);
  scoreBar(globalDone, globalTotal, LEFT, doc.y, WIDTH);
  doc.moveDown(1);

  // ---- HEADER SECTION ----
  sectionTitle(`Header — ${hScore.d}/${hScore.t}`, "#1d4ed8");
  HEADER_ITEMS.forEach(item => {
    const is = getState(cd, "header", "g", item.id);
    if (!isDone(is, item.formats)) itemRow(item, is, 0);
  });
  const headerDoneItems = HEADER_ITEMS.filter(i => isDone(getState(cd, "header", "g", i.id), i.formats));
  if (headerDoneItems.length > 0) {
    doc.fontSize(8).fillColor("#3B6D11").text(`✓ ${headerDoneItems.length} critère(s) validé(s)`, LEFT + 5);
  }
  doc.moveDown(0.5);

  // ---- FOOTER SECTION ----
  sectionTitle(`Footer — ${fScore.d}/${fScore.t}`, "#6d28d9");
  FOOTER_ITEMS.forEach(item => {
    const is = getState(cd, "footer", "g", item.id);
    if (!isDone(is, item.formats)) itemRow(item, is, 0);
  });
  const footerDoneItems = FOOTER_ITEMS.filter(i => isDone(getState(cd, "footer", "g", i.id), i.formats));
  if (footerDoneItems.length > 0) {
    doc.fontSize(8).fillColor("#3B6D11").text(`✓ ${footerDoneItems.length} critère(s) validé(s)`, LEFT + 5);
  }
  doc.moveDown(0.5);

  // ---- PAGES ----
  pages.forEach(page => {
    let pgDone = 0, pgTotal = 0;
    PILLARS.forEach(pil => {
      pil.items.forEach(item => {
        const is = getState(cd, "pages", page.id, item.id);
        const c = countChecks(is, item.formats);
        pgDone += c.d; pgTotal += c.t;
      });
    });
    const pgPct = pgTotal ? Math.round(pgDone / pgTotal * 100) : 0;

    sectionTitle(`Page : ${page.name} — ${pgPct}% (${pgDone}/${pgTotal})`, "#374151");

    PILLARS.forEach(pil => {
      let pilDone = 0, pilTotal = 0;
      pil.items.forEach(item => {
        const is = getState(cd, "pages", page.id, item.id);
        const c = countChecks(is, item.formats);
        pilDone += c.d; pilTotal += c.t;
      });

      doc.fontSize(9).font("Helvetica-Bold").fillColor("#555")
        .text(`${pil.label} — ${pilDone}/${pilTotal}`, LEFT + 5);
      doc.moveDown(0.2);

      pil.items.forEach(item => {
        const is = getState(cd, "pages", page.id, item.id);
        itemRow(item, is, 10);
      });
      doc.moveDown(0.3);
    });

    // Custom criteria for this page
    const customs: CustomCriterion[] = cd.customCriteria ?? [];
    if (customs.length > 0) {
      let ccDone = 0, ccTotal = 0;
      customs.forEach(crit => {
        const is = getState(cd, "pages", page.id, crit.id);
        const c = countChecks(is, crit.formats);
        ccDone += c.d; ccTotal += c.t;
      });
      doc.fontSize(9).font("Helvetica-Bold").fillColor("#c2410c")
        .text(`Critères personnalisés — ${ccDone}/${ccTotal}`, LEFT + 5);
      doc.moveDown(0.2);
      customs.forEach(crit => {
        const is = getState(cd, "pages", page.id, crit.id);
        itemRow({ id: crit.id, label: crit.label, formats: crit.formats }, is, 10);
      });
      doc.moveDown(0.3);
    }
  });
}

// ---- STARTUP MIGRATION ----
export async function migrateWpQualityAudits(): Promise<void> {
  try {
    await db.execute(sql`
      CREATE TABLE IF NOT EXISTS wp_quality_audits (
        id SERIAL PRIMARY KEY,
        client_id INTEGER REFERENCES clients(id) ON DELETE SET NULL,
        name VARCHAR(255) NOT NULL DEFAULT 'Nouvel audit',
        status VARCHAR(50) NOT NULL DEFAULT 'en_cours',
        assignee_id VARCHAR(255),
        check_data JSONB NOT NULL DEFAULT '{}',
        pages JSONB NOT NULL DEFAULT '[]',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log("[WpQuality] Table wp_quality_audits ready");
  } catch (error) {
    console.error("[WpQuality] Migration error:", error);
  }
}

// ---- ROUTES ----

// GET /api/wp-audits?clientId=X
router.get("/", requireStaff, async (req: any, res: any) => {
  try {
    const clientId = req.query.clientId ? parseInt(req.query.clientId as string, 10) : null;
    const results = clientId
      ? await db.select().from(wpQualityAudits).where(eq(wpQualityAudits.clientId, clientId)).orderBy(desc(wpQualityAudits.createdAt))
      : await db.select().from(wpQualityAudits).orderBy(desc(wpQualityAudits.createdAt));
    res.json(results);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Internal error";
    console.error("Error fetching wp audits:", error);
    res.status(500).json({ error: msg });
  }
});

// GET /api/wp-audits/:id/export  — PDF via PDFKit
router.get("/:id/export", requireStaff, async (req: any, res: any) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });

    const [audit] = await db.select().from(wpQualityAudits).where(eq(wpQualityAudits.id, id));
    if (!audit) return res.status(404).json({ error: "Audit not found" });

    let clientName = "";
    if (audit.clientId) {
      const [client] = await db.select().from(clients).where(eq(clients.id, audit.clientId));
      if (client) clientName = client.name;
    }

    const doc = new PDFDocument({ margin: 40, size: "A4", compress: true });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="checklist-${audit.id}.pdf"`);
    doc.pipe(res);

    // checkData and pages are stored as JSONB and typed loosely in the ORM
    const checkData = (typeof audit.checkData === 'object' && audit.checkData !== null
      ? audit.checkData
      : { header: {}, footer: {}, pages: {} }) as CheckData;
    const auditPages = (Array.isArray(audit.pages) ? audit.pages : []) as PageEntry[];

    generateAuditPdf(doc, audit.name, clientName, checkData, auditPages);

    doc.end();
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Internal error";
    console.error("Error generating PDF:", error);
    res.status(500).json({ error: msg });
  }
});

// GET /api/wp-audits/:id
router.get("/:id", requireStaff, async (req: any, res: any) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });
    const [audit] = await db.select().from(wpQualityAudits).where(eq(wpQualityAudits.id, id));
    if (!audit) return res.status(404).json({ error: "Audit not found" });
    res.json(audit);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Internal error";
    res.status(500).json({ error: msg });
  }
});

// POST /api/wp-audits
router.post("/", requireStaff, async (req: any, res: any) => {
  try {
    const parsed = createAuditSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const { clientId, name, status, assigneeId, checkData, pages } = parsed.data;
    const [created] = await db.insert(wpQualityAudits).values({
      clientId: clientId ?? null,
      name: name ?? "Nouvel audit",
      status: status ?? "en_cours",
      assigneeId: assigneeId ?? null,
      checkData: (checkData ?? { header: {}, footer: {}, pages: {} }) as Record<string, unknown>,
      pages: (pages ?? []) as { id: string; name: string }[],
    }).returning();
    res.status(201).json(created);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Internal error";
    console.error("Error creating wp audit:", error);
    res.status(500).json({ error: msg });
  }
});

// PATCH /api/wp-audits/:id
router.patch("/:id", requireStaff, async (req: any, res: any) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });
    const parsed = updateAuditSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });

    const patch = parsed.data;
    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (patch.name !== undefined) updateData.name = patch.name;
    if (patch.status !== undefined) updateData.status = patch.status;
    if (patch.assigneeId !== undefined) updateData.assigneeId = patch.assigneeId;
    if (patch.clientId !== undefined) updateData.clientId = patch.clientId;
    if (patch.checkData !== undefined) updateData.checkData = patch.checkData;
    if (patch.pages !== undefined) updateData.pages = patch.pages;

    const [updated] = await db.update(wpQualityAudits).set(updateData).where(eq(wpQualityAudits.id, id)).returning();
    if (!updated) return res.status(404).json({ error: "Audit not found" });
    res.json(updated);
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Internal error";
    console.error("Error updating wp audit:", error);
    res.status(500).json({ error: msg });
  }
});

// DELETE /api/wp-audits/:id
router.delete("/:id", requireStaff, async (req: any, res: any) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });
    await db.delete(wpQualityAudits).where(eq(wpQualityAudits.id, id));
    res.json({ success: true });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Internal error";
    res.status(500).json({ error: msg });
  }
});

export default router;
