import { Router, Request, Response } from 'express';
import { db } from './db';
import { clientReports, clients, seoKpiSnapshots, backlinks, insertClientReportSchema } from '@shared/schema';
import { eq, desc, and, gte, lte, sql } from 'drizzle-orm';
import PDFDocument from 'pdfkit';
import fs from 'fs';
import path from 'path';

const router = Router();

router.get('/', async (req: Request, res: Response) => {
  try {
    const { clientId } = req.query;
    
    let query = db.select().from(clientReports);
    
    if (clientId) {
      query = query.where(eq(clientReports.clientId, parseInt(clientId as string))) as any;
    }
    
    const reports = await query.orderBy(desc(clientReports.createdAt));
    res.json(reports);
  } catch (error: any) {
    console.error('Error fetching client reports:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    
    const [report] = await db
      .select()
      .from(clientReports)
      .where(eq(clientReports.id, id))
      .limit(1);
    
    if (!report) {
      return res.status(404).json({ error: 'Report not found' });
    }
    
    res.json(report);
  } catch (error: any) {
    console.error('Error fetching client report:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/generate', async (req: Request, res: Response) => {
  try {
    const { clientId, reportType = 'monthly', periodStart, periodEnd } = req.body;
    
    const [client] = await db
      .select()
      .from(clients)
      .where(eq(clients.id, clientId))
      .limit(1);
    
    if (!client) {
      return res.status(404).json({ error: 'Client not found' });
    }
    
    const startDate = new Date(periodStart);
    const endDate = new Date(periodEnd);
    
    const kpiSnapshots = await db
      .select()
      .from(seoKpiSnapshots)
      .where(and(
        eq(seoKpiSnapshots.clientId, clientId),
        gte(seoKpiSnapshots.date, startDate),
        lte(seoKpiSnapshots.date, endDate)
      ))
      .orderBy(seoKpiSnapshots.date);
    
    const clientBacklinks = await db
      .select()
      .from(backlinks)
      .where(eq(backlinks.clientId, clientId));
    
    const reportData = {
      client: {
        name: client.name,
        company: client.company,
      },
      period: {
        start: startDate.toISOString(),
        end: endDate.toISOString(),
        type: reportType,
      },
      kpis: {
        snapshots: kpiSnapshots,
        summary: kpiSnapshots.length > 0 ? {
          totalClicks: kpiSnapshots.reduce((sum, s) => sum + (s.totalClicks || 0), 0),
          totalImpressions: kpiSnapshots.reduce((sum, s) => sum + (s.totalImpressions || 0), 0),
          avgPosition: kpiSnapshots.reduce((sum, s) => sum + Number(s.avgPosition || 0), 0) / kpiSnapshots.length,
        } : null,
      },
      backlinks: {
        total: clientBacklinks.length,
        doFollow: clientBacklinks.filter(b => b.linkType === 'dofollow').length,
        active: clientBacklinks.filter(b => b.status === 'active').length,
        avgDA: clientBacklinks.length > 0
          ? clientBacklinks.reduce((sum, b) => sum + (b.domainAuthority || 0), 0) / clientBacklinks.length
          : 0,
      },
      generatedAt: new Date().toISOString(),
    };
    
    const [newReport] = await db
      .insert(clientReports)
      .values({
        clientId,
        reportType,
        periodStart: startDate,
        periodEnd: endDate,
        data: reportData,
        status: 'draft',
      })
      .returning();
    
    res.status(201).json(newReport);
  } catch (error: any) {
    console.error('Error generating client report:', error);
    res.status(500).json({ error: error.message });
  }
});

router.post('/:id/generate-pdf', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    
    const [report] = await db
      .select()
      .from(clientReports)
      .where(eq(clientReports.id, id))
      .limit(1);
    
    if (!report) {
      return res.status(404).json({ error: 'Report not found' });
    }
    
    const data = report.data as any;
    
    const uploadsDir = path.join(process.cwd(), 'uploads', 'reports');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    
    const pdfPath = path.join(uploadsDir, `report_${id}_${Date.now()}.pdf`);
    
    const doc = new PDFDocument({ margin: 50 });
    const writeStream = fs.createWriteStream(pdfPath);
    doc.pipe(writeStream);
    
    doc.fontSize(24).text('Rapport SEO Client', { align: 'center' });
    doc.moveDown();
    
    doc.fontSize(18).text(data.client?.name || 'Client', { align: 'center' });
    doc.moveDown();
    
    const periodStart = new Date(data.period?.start).toLocaleDateString('fr-FR');
    const periodEnd = new Date(data.period?.end).toLocaleDateString('fr-FR');
    doc.fontSize(12).text(`Période: ${periodStart} - ${periodEnd}`, { align: 'center' });
    doc.moveDown(2);
    
    doc.fontSize(16).text('KPIs SEO', { underline: true });
    doc.moveDown();
    
    if (data.kpis?.summary) {
      doc.fontSize(12);
      doc.text(`Clics totaux: ${data.kpis.summary.totalClicks || 0}`);
      doc.text(`Impressions totales: ${data.kpis.summary.totalImpressions || 0}`);
      doc.text(`Position moyenne: ${(data.kpis.summary.avgPosition || 0).toFixed(1)}`);
    } else {
      doc.fontSize(12).text('Aucune donnée KPI disponible pour cette période.');
    }
    doc.moveDown(2);
    
    doc.fontSize(16).text('Backlinks', { underline: true });
    doc.moveDown();
    
    if (data.backlinks) {
      doc.fontSize(12);
      doc.text(`Total backlinks: ${data.backlinks.total || 0}`);
      doc.text(`DoFollow: ${data.backlinks.doFollow || 0}`);
      doc.text(`Actifs: ${data.backlinks.active || 0}`);
      doc.text(`DA moyen: ${(data.backlinks.avgDA || 0).toFixed(1)}`);
    }
    
    doc.moveDown(3);
    doc.fontSize(10).text(`Généré le: ${new Date().toLocaleDateString('fr-FR')}`, { align: 'right' });
    
    doc.end();
    
    await new Promise((resolve) => writeStream.on('finish', resolve));
    
    await db
      .update(clientReports)
      .set({ pdfPath, status: 'generated' })
      .where(eq(clientReports.id, id));
    
    res.json({ success: true, pdfPath });
  } catch (error: any) {
    console.error('Error generating PDF:', error);
    res.status(500).json({ error: error.message });
  }
});

router.get('/:id/download', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    
    const [report] = await db
      .select()
      .from(clientReports)
      .where(eq(clientReports.id, id))
      .limit(1);
    
    if (!report || !report.pdfPath) {
      return res.status(404).json({ error: 'PDF not found' });
    }
    
    if (!fs.existsSync(report.pdfPath)) {
      return res.status(404).json({ error: 'PDF file not found on disk' });
    }
    
    res.download(report.pdfPath);
  } catch (error: any) {
    console.error('Error downloading report:', error);
    res.status(500).json({ error: error.message });
  }
});

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const id = parseInt(req.params.id);
    
    const [report] = await db
      .select()
      .from(clientReports)
      .where(eq(clientReports.id, id))
      .limit(1);
    
    if (report?.pdfPath && fs.existsSync(report.pdfPath)) {
      fs.unlinkSync(report.pdfPath);
    }
    
    await db.delete(clientReports).where(eq(clientReports.id, id));
    
    res.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting report:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
