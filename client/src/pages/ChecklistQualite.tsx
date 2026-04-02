import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Trash2, Plus, ChevronLeft, ChevronRight, History, Save, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

// ---- CHECKLIST DATA ----
const FA = ['d','t','m'];
const FM = ['m'];

const HEADER_ITEMS = [
  {id:'h1',label:'Menu accessible',formats:FA},
  {id:'h2',label:'Liens (menu, contact, logo…) cliquables et corrects',formats:FA},
  {id:'h3',label:'Alignement propre',formats:FA},
  {id:'h4',label:'Bouton appel en mobile présent',formats:FM},
  {id:'h5',label:'Effet sticky au scroll vers le haut présent',formats:FA},
  {id:'h6',label:'Favicon',formats:null},
];

const FOOTER_ITEMS = [
  {id:'fo1',label:'Liens et pages Mentions légales / Politique de confidentialité / CGV présents',formats:FA},
  {id:'fo2',label:'Liens (menu, contact, logo…)',formats:FA},
  {id:'fo3',label:'Alignement propre',formats:FA},
  {id:'fo4',label:"Infos sur l'entreprise",formats:FA},
  {id:'fo5',label:'Lien vers com-see.com',formats:FA},
  {id:'fo6',label:'Cookies présents',formats:null},
];

const PILLARS = [
  {id:'fonc',label:'Fonctionnel',color:'#0F6E56',bg:'#E1F5EE',items:[
    {id:'f1',label:'Liens',formats:FA},
    {id:'f2',label:'Animations & effets hover',formats:FA},
    {id:'f3',label:'Formulaires visibles et fonctionnels',formats:FA},
    {id:'f4',label:'Vidéos et médias embarqués',formats:FA},
  ]},
  {id:'esth',label:'Esthétique',color:'#534AB7',bg:'#EEEDFE',items:[
    {id:'e1',label:'Cohérence maquette/intégration',formats:FA},
    {id:'e2',label:'Marges internes et décalage horizontal mobile',formats:FA},
    {id:'e3',label:'Typographies',formats:FA},
    {id:'e4',label:'Couleurs',formats:FA},
    {id:'e5',label:'Images et vidéos (flou, style, cadrage, étirement)',formats:FA},
    {id:'e6',label:'Animations fluides',formats:FA},
  ]},
  {id:'cont',label:'Contenus',color:'#993C1D',bg:'#FAECE7',items:[
    {id:'c1',label:'Incohérence marque/produit/service',formats:null},
    {id:'c2',label:'Orthographe / grammaire',formats:null},
    {id:'c3',label:'Lorem ipsum',formats:null},
    {id:'c4',label:'Liens maillage interne visibles et cliquables',formats:null},
    {id:'c5',label:'Slug',formats:null},
    {id:'c6',label:'Meta title et description renseignées et correctes',formats:null},
    {id:'c7',label:'Structure SEO',formats:null},
    {id:'c8',label:'Balise ALT Images',formats:null},
  ]},
];

const ALL_PAGE_ITEMS = PILLARS.flatMap(p => p.items.map(i => ({...i, pillarId: p.id})));

type ItemState = { note?: string; d?: boolean; t?: boolean; m?: boolean; checked?: boolean };
type CheckData = {
  header: Record<string, ItemState>;
  footer: Record<string, ItemState>;
  pages: Record<string, Record<string, ItemState>>;
};

function initItemState(formats: string[] | null): ItemState {
  if (!formats) return { checked: false, note: '' };
  const o: ItemState = { note: '' };
  formats.forEach(f => { (o as any)[f] = false; });
  return o;
}

function getIS(data: CheckData, ctx: string, pid: string, iid: string, formats: string[] | null): ItemState {
  if (ctx === 'header') {
    if (!data.header[iid]) data.header[iid] = initItemState(formats);
    return data.header[iid];
  }
  if (ctx === 'footer') {
    if (!data.footer[iid]) data.footer[iid] = initItemState(formats);
    return data.footer[iid];
  }
  if (!data.pages[pid]) data.pages[pid] = {};
  if (!data.pages[pid][iid]) data.pages[pid][iid] = initItemState(formats);
  return data.pages[pid][iid];
}

function isDone(is: ItemState, formats: string[] | null): boolean {
  if (!is) return false;
  if (!formats) return !!is.checked;
  return formats.every(f => !!(is as any)[f]);
}

function countC(is: ItemState, formats: string[] | null): { d: number; t: number } {
  if (!is) return { d: 0, t: formats ? formats.length : 1 };
  if (!formats) return { d: is.checked ? 1 : 0, t: 1 };
  return { d: formats.filter(f => !!(is as any)[f]).length, t: formats.length };
}

function progHF(data: CheckData, ctx: string): { d: number; t: number; pct: number } {
  const items = ctx === 'header' ? HEADER_ITEMS : FOOTER_ITEMS;
  let d = 0, t = 0;
  items.forEach(item => {
    const c = countC(getIS(data, ctx, 'g', item.id, item.formats), item.formats);
    d += c.d; t += c.t;
  });
  return { d, t, pct: t ? Math.round(d/t*100) : 0 };
}

function progPage(data: CheckData, pid: string): { d: number; t: number; pct: number } {
  let d = 0, t = 0;
  ALL_PAGE_ITEMS.forEach(item => {
    const c = countC(getIS(data, 'pages', pid, item.id, item.formats), item.formats);
    d += c.d; t += c.t;
  });
  return { d, t, pct: t ? Math.round(d/t*100) : 0 };
}

function progPillar(data: CheckData, pid: string, pil: typeof PILLARS[0]): { d: number; t: number; pct: number } {
  let d = 0, t = 0;
  pil.items.forEach(item => {
    const c = countC(getIS(data, 'pages', pid, item.id, item.formats), item.formats);
    d += c.d; t += c.t;
  });
  return { d, t, pct: t ? Math.round(d/t*100) : 0 };
}

const FMT_SVG: Record<string, JSX.Element> = {
  d: <svg viewBox="0 0 16 12" width="12" height="9" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x=".8" y=".8" width="14.4" height="8.5" rx="1.2"/><polyline points="5.5,9.3 4.5,11 11.5,11 10.5,9.3"/></svg>,
  t: <svg viewBox="0 0 10 14" width="9" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><rect x=".8" y=".8" width="8.4" height="12.4" rx="1.3"/><line x1="3.8" y1="11" x2="6.2" y2="11"/></svg>,
  m: <svg viewBox="0 0 8 14" width="7" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><rect x=".8" y=".8" width="6.4" height="12.4" rx="1.3"/><line x1="3.3" y1="11" x2="4.7" y2="11"/></svg>,
};
const FMT_TIPS: Record<string, string> = { d: 'Desktop', t: 'Tablette', m: 'Mobile' };

export default function ChecklistQualite() {
  const { toast } = useToast();
  const qc = useQueryClient();

  // ---- DB state ----
  const [selectedClientId, setSelectedClientId] = useState<string>('all');
  const [currentAuditId, setCurrentAuditId] = useState<number | null>(null);
  const [auditName, setAuditName] = useState('Nouvel audit');
  const [auditStatus, setAuditStatus] = useState('en_cours');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // ---- Checklist state ----
  const [section, setSection] = useState<'header'|'footer'|'pages'>('header');
  const [pageMode, setPageMode] = useState<'page'|'critere'|'matrix'>('page');
  const [activePage, setActivePage] = useState<string | null>(null);
  const [critIdx, setCritIdx] = useState(0);
  const [pages, setPages] = useState<Array<{id: string; name: string}>>([]);
  const [checkData, setCheckData] = useState<CheckData>({ header: {}, footer: {}, pages: {} });
  const [newPageName, setNewPageName] = useState('');
  const [openNotes, setOpenNotes] = useState<Set<string>>(new Set());
  const [openPillars, setOpenPillars] = useState<Set<string>>(new Set(['fonc','esth','cont']));

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ---- Queries ----
  const { data: clients } = useQuery({ queryKey: ['/api/clients'] });
  const clientIdParam = selectedClientId !== 'all' ? selectedClientId : null;

  const { data: audits, refetch: refetchAudits } = useQuery({
    queryKey: ['/api/wp-audits', selectedClientId],
    queryFn: () => fetch(`/api/wp-audits${clientIdParam ? `?clientId=${clientIdParam}` : ''}`).then(r => r.json()),
  });
  const { data: users } = useQuery({ queryKey: ['/api/team/members'] });

  // ---- Mutations ----
  const createAudit = useMutation({
    mutationFn: (data: any) => apiRequest('POST', '/api/wp-audits', data),
    onSuccess: (res: any) => res.json().then((audit: any) => {
      setCurrentAuditId(audit.id);
      setAuditName(audit.name);
      refetchAudits();
      toast({ title: 'Audit créé' });
    }),
  });

  const updateAudit = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => apiRequest('PATCH', `/api/wp-audits/${id}`, data),
    onSuccess: () => { setSaving(false); refetchAudits(); },
  });

  const deleteAudit = useMutation({
    mutationFn: (id: number) => apiRequest('DELETE', `/api/wp-audits/${id}`),
    onSuccess: () => { refetchAudits(); resetLocal(); toast({ title: 'Audit supprimé' }); },
  });

  // ---- Auto-save ----
  const scheduleSave = useCallback((cd: CheckData, pgs: Array<{id:string;name:string}>) => {
    if (!currentAuditId) return;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    setSaving(true);
    saveTimerRef.current = setTimeout(() => {
      updateAudit.mutate({ id: currentAuditId, data: { checkData: cd, pages: pgs } });
    }, 1500);
  }, [currentAuditId]);

  function resetLocal() {
    setCurrentAuditId(null);
    setAuditName('Nouvel audit');
    setAuditStatus('en_cours');
    setPages([]);
    setCheckData({ header: {}, footer: {}, pages: {} });
    setActivePage(null);
    setCritIdx(0);
  }

  function loadAudit(audit: any) {
    setCurrentAuditId(audit.id);
    setAuditName(audit.name);
    setAuditStatus(audit.status);
    const pgs = audit.pages || [];
    const cd = audit.checkData || { header: {}, footer: {}, pages: {} };
    if (!cd.header) cd.header = {};
    if (!cd.footer) cd.footer = {};
    if (!cd.pages) cd.pages = {};
    setPages(pgs);
    setCheckData(cd);
    setActivePage(pgs.length > 0 ? pgs[0].id : null);
    setHistoryOpen(false);
  }

  function createNewAudit() {
    createAudit.mutate({
      clientId: clientIdParam ? parseInt(clientIdParam) : null,
      name: 'Nouvel audit',
      status: 'en_cours',
      checkData: { header: {}, footer: {}, pages: {} },
      pages: [],
    });
    resetLocal();
  }

  function saveAuditMeta() {
    if (!currentAuditId) return;
    updateAudit.mutate({ id: currentAuditId, data: { name: auditName, status: auditStatus, clientId: clientIdParam ? parseInt(clientIdParam) : null } });
    toast({ title: 'Sauvegardé' });
  }

  // ---- Checklist actions ----
  function mutateCheck(fn: (cd: CheckData) => void) {
    setCheckData(prev => {
      const next = JSON.parse(JSON.stringify(prev)) as CheckData;
      fn(next);
      scheduleSave(next, pages);
      return next;
    });
  }

  function toggleFmt(ctx: string, pid: string, iid: string, f: string, formats: string[] | null) {
    mutateCheck(cd => {
      const is = getIS(cd, ctx, pid, iid, formats);
      (is as any)[f] = !(is as any)[f];
    });
  }

  function toggleSingle(ctx: string, pid: string, iid: string, formats: null) {
    mutateCheck(cd => {
      const is = getIS(cd, ctx, pid, iid, formats);
      is.checked = !is.checked;
    });
  }

  function saveNote(ctx: string, pid: string, iid: string, formats: string[] | null, val: string) {
    mutateCheck(cd => {
      const is = getIS(cd, ctx, pid, iid, formats);
      is.note = val;
    });
  }

  function toggleNote(key: string) {
    setOpenNotes(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  }

  function togglePillar(pid: string) {
    setOpenPillars(prev => {
      const next = new Set(prev);
      if (next.has(pid)) next.delete(pid); else next.add(pid);
      return next;
    });
  }

  function addPage() {
    const name = newPageName.trim();
    if (!name) return;
    const id = 'p' + Date.now();
    const newPages = [...pages, { id, name }];
    setPages(newPages);
    if (!activePage) setActivePage(id);
    setNewPageName('');
    scheduleSave(checkData, newPages);
  }

  function delPage(id: string) {
    if (!confirm('Supprimer cette page et ses données ?')) return;
    const newPages = pages.filter(p => p.id !== id);
    setPages(newPages);
    if (activePage === id) setActivePage(newPages.length > 0 ? newPages[0].id : null);
    mutateCheck(cd => { delete cd.pages[id]; });
  }

  function bulkFmt(iid: string, f: string, formats: string[] | null, undo: boolean) {
    mutateCheck(cd => {
      pages.forEach(p => {
        const is = getIS(cd, 'pages', p.id, iid, formats);
        (is as any)[f] = !undo;
      });
    });
  }

  function bulkAll(iid: string, formats: string[] | null, undo: boolean) {
    mutateCheck(cd => {
      pages.forEach(p => {
        const is = getIS(cd, 'pages', p.id, iid, formats);
        if (formats) formats.forEach(f => (is as any)[f] = !undo);
        else is.checked = !undo;
      });
    });
  }

  function resetCurrent() {
    if (!confirm('Réinitialiser les données de cette section ?')) return;
    mutateCheck(cd => {
      if (section === 'header') cd.header = {};
      else if (section === 'footer') cd.footer = {};
      else if (activePage) { delete cd.pages[activePage]; }
    });
  }

  // ---- ITEM ROW COMPONENT ----
  function ItemRow({ item, ctx, pid }: { item: any; ctx: string; pid: string }) {
    const is = getIS(checkData, ctx, pid, item.id, item.formats);
    const done = isDone(is, item.formats);
    const noteKey = `${ctx}|${pid}|${item.id}`;
    const noteOpen = openNotes.has(noteKey);
    const hasNote = !!(is.note && is.note.trim());

    return (
      <div className={`border-b border-gray-50 last:border-0 ${done ? 'opacity-60' : ''}`}>
        <div className="flex items-center gap-2 px-3 py-2">
          <span className={`flex-1 text-xs leading-snug ${done ? 'line-through text-gray-400' : 'text-gray-800'}`}>
            {item.label}
          </span>
          <div className="flex items-center gap-1 flex-shrink-0">
            {item.formats ? (
              <div className="flex gap-1">
                {item.formats.map((f: string) => (
                  <button
                    key={f}
                    title={FMT_TIPS[f]}
                    onClick={() => toggleFmt(ctx, pid, item.id, f, item.formats)}
                    className={`w-6 h-5 rounded border flex items-center justify-center transition-all text-xs ${
                      (is as any)[f]
                        ? 'bg-green-100 border-green-400 text-green-700'
                        : 'border-gray-200 text-gray-300 hover:border-gray-400 hover:text-gray-500'
                    }`}
                  >
                    {FMT_SVG[f]}
                  </button>
                ))}
              </div>
            ) : (
              <button
                onClick={() => toggleSingle(ctx, pid, item.id, null)}
                className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-all flex-shrink-0 ${
                  is.checked
                    ? 'bg-green-700 border-green-700'
                    : 'border-gray-300 hover:border-gray-500'
                }`}
              >
                {is.checked && (
                  <svg width="8" height="6" viewBox="0 0 8 6" fill="none">
                    <path d="M1 3L3 5L7 1" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                )}
              </button>
            )}
            <button
              onClick={() => toggleNote(noteKey)}
              className={`w-5 h-5 rounded border flex items-center justify-center transition-all ${
                hasNote ? 'text-amber-600 border-amber-200 bg-amber-50' : 'text-gray-300 border-transparent hover:border-gray-200 hover:text-gray-500'
              }`}
              title="Note"
            >
              <svg viewBox="0 0 14 14" width="10" height="10" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
                <rect x=".8" y=".8" width="12.4" height="12.4" rx="1.8"/>
                <line x1="3.5" y1="4.5" x2="10.5" y2="4.5"/>
                <line x1="3.5" y1="7" x2="10.5" y2="7"/>
                <line x1="3.5" y1="9.5" x2="7.5" y2="9.5"/>
              </svg>
            </button>
          </div>
        </div>
        {noteOpen && (
          <div className="px-3 pb-3 bg-amber-50 border-t border-amber-100">
            <textarea
              className="w-full mt-2 p-2 text-xs border border-amber-200 rounded bg-white resize-none outline-none focus:border-amber-400 font-mono"
              rows={3}
              placeholder="Note…"
              value={is.note || ''}
              onChange={e => saveNote(ctx, pid, item.id, item.formats, e.target.value)}
            />
          </div>
        )}
      </div>
    );
  }

  // ---- RENDER SECTIONS ----
  function renderHF(ctx: 'header' | 'footer') {
    const items = ctx === 'header' ? HEADER_ITEMS : FOOTER_ITEMS;
    const pr = progHF(checkData, ctx);
    const dc = ctx === 'header' ? '#2563EB' : '#7C3AED';
    const title = ctx === 'header' ? 'Header' : 'Footer';

    return (
      <div>
        <div className="mb-3 bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-100">
            <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: dc }} />
            <span className="text-xs font-semibold flex-1">{title} — vérification globale</span>
            <span className={`text-xs font-bold px-2 py-0.5 rounded ${pr.pct === 100 ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
              {pr.d}/{pr.t}
            </span>
          </div>
          {items.map(item => (
            <ItemRow key={item.id} item={item} ctx={ctx} pid="g" />
          ))}
        </div>
      </div>
    );
  }

  function renderPageMode() {
    if (!activePage || !pages.find(p => p.id === activePage)) {
      return <div className="text-center py-16 text-gray-400 text-sm">Sélectionnez une page dans la barre de gauche</div>;
    }
    const pid = activePage;
    return (
      <div>
        <div className="flex gap-3 mb-4">
          {PILLARS.map(pil => {
            const pp = progPillar(checkData, pid, pil);
            return (
              <div key={pil.id} className="flex-1 bg-white border border-gray-200 rounded-lg px-3 py-2 min-w-0">
                <div className="text-xs font-semibold mb-1" style={{ color: pil.color }}>{pil.label}</div>
                <div className="text-lg font-bold font-mono" style={{ color: pp.pct === 100 ? '#3B6D11' : pil.color }}>{pp.pct}%</div>
                <div className="text-xs text-gray-400">{pp.d}/{pp.t}</div>
                <div className="h-1 rounded-full mt-2 overflow-hidden" style={{ background: '#E2E0D8' }}>
                  <div className="h-1 rounded-full transition-all" style={{ background: pp.pct === 100 ? '#3B6D11' : pil.color, width: `${pp.pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
        {PILLARS.map(pil => {
          const pp = progPillar(checkData, pid, pil);
          const allDone = pp.d === pp.t;
          const open = openPillars.has(pil.id);
          return (
            <div key={pil.id} className="bg-white border border-gray-200 rounded-xl mb-3 overflow-hidden">
              <div className="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-gray-50" onClick={() => togglePillar(pil.id)}>
                <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: pil.color }} />
                <span className="text-xs font-semibold flex-1">{pil.label}</span>
                <span className={`text-xs font-bold px-2 py-0.5 rounded`} style={{ background: allDone ? '#EAF3DE' : pil.bg, color: allDone ? '#3B6D11' : pil.color }}>
                  {pp.d}/{pp.t}
                </span>
                <span className="text-xs text-gray-400">{open ? '▼' : '▶'}</span>
              </div>
              {open && (
                <div className="border-t border-gray-50">
                  {pil.items.map(item => (
                    <ItemRow key={item.id} item={item} ctx="pages" pid={pid} />
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  function renderCritereMode() {
    if (!pages.length) return <div className="text-center py-16 text-gray-400 text-sm">Aucune page ajoutée</div>;
    const item = ALL_PAGE_ITEMS[critIdx];
    const pil = PILLARS.find(p => p.id === item.pillarId)!;
    const allDone = pages.every(p => isDone(getIS(checkData, 'pages', p.id, item.id, item.formats), item.formats));

    return (
      <div>
        <div className="bg-white border border-gray-200 rounded-xl p-3 mb-3 flex items-center gap-3">
          <button
            className="w-7 h-7 border border-gray-200 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-50 disabled:opacity-30"
            onClick={() => setCritIdx(i => Math.max(0, i - 1))}
            disabled={critIdx === 0}
          >
            <ChevronLeft size={14} />
          </button>
          <div className="flex-1 min-w-0">
            <div className="text-xs text-gray-400 font-mono mb-1">{critIdx + 1} / {ALL_PAGE_ITEMS.length}</div>
            <div className="text-sm font-semibold">
              {item.label}
              <span className="ml-2 text-xs font-medium px-2 py-0.5 rounded" style={{ background: pil.bg, color: pil.color }}>{pil.label}</span>
            </div>
          </div>
          <button
            className="w-7 h-7 border border-gray-200 rounded-lg flex items-center justify-center text-gray-500 hover:bg-gray-50 disabled:opacity-30"
            onClick={() => setCritIdx(i => Math.min(ALL_PAGE_ITEMS.length - 1, i + 1))}
            disabled={critIdx === ALL_PAGE_ITEMS.length - 1}
          >
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="flex gap-2 mb-3 flex-wrap items-center">
          <span className="text-xs text-gray-400">Valider tous :</span>
          {item.formats ? item.formats.map((f: string) => {
            const fa = pages.every(p => { const is = getIS(checkData, 'pages', p.id, item.id, item.formats); return !!(is as any)[f]; });
            return (
              <button key={f} onClick={() => bulkFmt(item.id, f, item.formats, fa)}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-gray-200 rounded-md bg-white hover:bg-gray-50">
                {FMT_SVG[f]} {fa ? '✓ Décocher' : 'Valider'} {FMT_TIPS[f]}
              </button>
            );
          }) : null}
          <button onClick={() => bulkAll(item.id, item.formats, allDone)}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs border border-gray-200 rounded-md bg-white hover:bg-gray-50">
            {allDone ? '✗ Tout effacer' : '✓ Tout valider'}
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
          {pages.map(p => {
            const is = getIS(checkData, 'pages', p.id, item.id, item.formats);
            const done = isDone(is, item.formats);
            return (
              <div key={p.id} className={`bg-white border rounded-lg p-2 transition-all ${done ? 'border-green-400 bg-green-50' : 'border-gray-200'}`}>
                <div className={`text-xs font-medium mb-2 ${done ? 'text-green-700' : 'text-gray-800'}`}>{p.name}</div>
                <div className="flex gap-1 items-center flex-wrap">
                  {item.formats ? item.formats.map((f: string) => (
                    <button key={f} title={FMT_TIPS[f]} onClick={() => toggleFmt('pages', p.id, item.id, f, item.formats)}
                      className={`w-6 h-5 rounded border flex items-center justify-center transition-all ${
                        (is as any)[f] ? 'bg-green-100 border-green-400 text-green-700' : 'border-gray-200 text-gray-300 hover:border-gray-400'
                      }`}>
                      {FMT_SVG[f]}
                    </button>
                  )) : (
                    <button onClick={() => toggleSingle('pages', p.id, item.id, null)}
                      className={`flex items-center gap-1.5 text-xs ${is.checked ? 'text-green-700' : 'text-gray-400'}`}>
                      <div className={`w-4 h-4 rounded border-2 flex items-center justify-center ${is.checked ? 'bg-green-700 border-green-700' : 'border-gray-300'}`}>
                        {is.checked && <svg width="8" height="6" viewBox="0 0 8 6" fill="none"><path d="M1 3L3 5L7 1" stroke="white" strokeWidth="1.5" strokeLinecap="round"/></svg>}
                      </div>
                      {is.checked ? 'Validé' : 'À vérifier'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  function renderMatrixMode() {
    if (!pages.length) return <div className="text-center py-16 text-gray-400 text-sm">Aucune page ajoutée</div>;
    return (
      <div>
        {PILLARS.map(pil => (
          <div key={pil.id} className="mb-6">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide mb-2" style={{ color: pil.color }}>
              <div className="w-1.5 h-1.5 rounded-full" style={{ background: pil.color }} />
              {pil.label}
            </div>
            <div className="overflow-x-auto bg-white border border-gray-200 rounded-xl">
              <table className="border-collapse text-xs min-w-full">
                <thead>
                  <tr>
                    <th className="border border-gray-100 bg-gray-50 px-3 py-1.5 text-left font-semibold text-gray-500 text-xs uppercase min-w-[110px]">Page</th>
                    {pil.items.map(item => (
                      <th key={item.id} title={item.label} className="border border-gray-100 bg-gray-50 px-1.5 py-1.5 font-semibold text-gray-500 text-[9px] uppercase text-center max-w-[65px]">
                        {item.label.length > 18 ? item.label.slice(0, 17) + '…' : item.label}
                      </th>
                    ))}
                    <th className="border border-gray-100 bg-gray-50 px-1.5 py-1.5 font-semibold text-gray-500 text-xs uppercase text-center">%</th>
                  </tr>
                </thead>
                <tbody>
                  {pages.map(p => {
                    let pd = 0, pt = 0;
                    pil.items.forEach(item => { const c = countC(getIS(checkData, 'pages', p.id, item.id, item.formats), item.formats); pd += c.d; pt += c.t; });
                    const ppct = pt ? Math.round(pd/pt*100) : 0;
                    return (
                      <tr key={p.id}>
                        <td className="border border-gray-100 px-3 py-1.5 font-medium text-xs whitespace-nowrap">{p.name}</td>
                        {pil.items.map(item => {
                          const is = getIS(checkData, 'pages', p.id, item.id, item.formats);
                          return (
                            <td key={item.id} className="border border-gray-100 p-1 text-center">
                              <div className="flex gap-1 justify-center items-center">
                                {item.formats ? item.formats.map((f: string) => (
                                  <div key={f}
                                    onClick={() => toggleFmt('pages', p.id, item.id, f, item.formats)}
                                    title={FMT_TIPS[f]}
                                    className={`w-1.5 h-1.5 rounded-full cursor-pointer transition-colors ${(is as any)[f] ? 'bg-green-700' : 'bg-gray-200 hover:bg-gray-400'}`}
                                  />
                                )) : (
                                  <div
                                    onClick={() => toggleSingle('pages', p.id, item.id, null)}
                                    className={`w-1.5 h-1.5 rounded-full cursor-pointer transition-colors ${is.checked ? 'bg-green-700' : 'bg-gray-200 hover:bg-gray-400'}`}
                                  />
                                )}
                              </div>
                            </td>
                          );
                        })}
                        <td className={`border border-gray-100 px-1.5 py-1.5 text-center font-bold font-mono text-xs ${ppct === 100 ? 'text-green-700' : 'text-gray-400'}`}>{ppct}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    );
  }

  // ---- TOP BAR STATS ----
  function TopBarStats() {
    if (section === 'header' || section === 'footer') {
      const pr = progHF(checkData, section);
      return (
        <div className="flex gap-4 items-center">
          <div className="text-center">
            <div className={`text-base font-bold font-mono ${pr.pct === 100 ? 'text-green-700' : 'text-gray-800'}`}>{pr.pct}%</div>
            <div className="text-[9px] text-gray-400 uppercase">Complété</div>
          </div>
          <div className="text-center">
            <div className="text-base font-bold font-mono">{pr.d}/{pr.t}</div>
            <div className="text-[9px] text-gray-400 uppercase">Checks</div>
          </div>
        </div>
      );
    }
    if (pageMode === 'critere') {
      const item = ALL_PAGE_ITEMS[critIdx];
      const done = pages.filter(p => isDone(getIS(checkData, 'pages', p.id, item.id, item.formats), item.formats)).length;
      return (
        <div className="text-center">
          <div className={`text-base font-bold font-mono ${done === pages.length && pages.length > 0 ? 'text-green-700' : 'text-gray-800'}`}>{done}/{pages.length}</div>
          <div className="text-[9px] text-gray-400 uppercase">Pages OK</div>
        </div>
      );
    }
    if (pageMode === 'matrix') return null;
    if (activePage) {
      const pr = progPage(checkData, activePage);
      return (
        <div className="flex gap-3 items-center">
          {PILLARS.map(pil => {
            const pp = progPillar(checkData, activePage, pil);
            return (
              <div key={pil.id} className="text-center">
                <div className="text-xs font-bold font-mono" style={{ color: pp.pct === 100 ? '#3B6D11' : pil.color }}>{pp.d}/{pp.t}</div>
                <div className="text-[9px] text-gray-400 uppercase">{pil.label}</div>
              </div>
            );
          })}
          <div className="text-center border-l border-gray-200 pl-3">
            <div className={`text-base font-bold font-mono ${pr.pct === 100 ? 'text-green-700' : 'text-gray-800'}`}>{pr.pct}%</div>
            <div className="text-[9px] text-gray-400 uppercase">Total</div>
          </div>
        </div>
      );
    }
    return null;
  }

  const titleText = section === 'header' ? 'Header' : section === 'footer' ? 'Footer' :
    pageMode === 'critere' ? 'Par critère' : pageMode === 'matrix' ? 'Matrice globale' :
    (activePage ? pages.find(p => p.id === activePage)?.name : 'Pages');

  // Progress bar
  let pct = 0;
  if (section === 'header' || section === 'footer') pct = progHF(checkData, section).pct;
  else if (pageMode === 'page' && activePage) pct = progPage(checkData, activePage).pct;

  return (
    <div className="flex h-screen bg-[#F5F4F0] overflow-hidden">
      {/* SIDEBAR */}
      <div className="w-56 flex-shrink-0 bg-white border-r border-gray-200 flex flex-col overflow-hidden">
        {/* Brand */}
        <div className="px-3 py-2 border-b border-gray-200">
          <div className="text-xs font-bold text-gray-800">✦ Checklist Qualité WP</div>
          <div className="text-[10px] text-gray-400 mt-0.5">Com-See — post-intégration</div>
        </div>

        {/* Client + Audit selector */}
        <div className="px-2 py-2 border-b border-gray-200 space-y-1.5">
          <Select value={selectedClientId} onValueChange={v => { setSelectedClientId(v); resetLocal(); }}>
            <SelectTrigger className="h-7 text-xs">
              <SelectValue placeholder="Client…" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous les clients</SelectItem>
              {(clients as any[])?.map((c: any) => (
                <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="flex gap-1">
            <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
              <DialogTrigger asChild>
                <button className="flex-1 flex items-center justify-center gap-1 py-1 text-[10px] border border-gray-200 rounded-md bg-transparent hover:bg-gray-50 text-gray-600">
                  <History size={10} /> Historique
                </button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <DialogHeader><DialogTitle>Historique des audits</DialogTitle></DialogHeader>
                <div className="space-y-1.5 max-h-80 overflow-y-auto">
                  {(audits as any[])?.length === 0 && <p className="text-sm text-gray-400 text-center py-4">Aucun audit</p>}
                  {(audits as any[])?.map((a: any) => (
                    <div key={a.id} className="flex items-center gap-2 p-2 border border-gray-100 rounded-lg hover:bg-gray-50 cursor-pointer" onClick={() => loadAudit(a)}>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">{a.name}</div>
                        <div className="text-xs text-gray-400">{new Date(a.createdAt).toLocaleDateString('fr-FR')}</div>
                      </div>
                      <Badge variant={a.status === 'termine' ? 'default' : a.status === 'envoye_client' ? 'secondary' : 'outline'} className="text-xs flex-shrink-0">
                        {a.status === 'en_cours' ? 'En cours' : a.status === 'termine' ? 'Terminé' : 'Envoyé'}
                      </Badge>
                      <button onClick={e => { e.stopPropagation(); if (confirm('Supprimer cet audit ?')) deleteAudit.mutate(a.id); }}
                        className="text-gray-300 hover:text-red-500 flex-shrink-0">
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
                <Button onClick={createNewAudit} className="w-full mt-2" size="sm">
                  <Plus size={14} className="mr-1" /> Nouvel audit
                </Button>
              </DialogContent>
            </Dialog>
            <button onClick={createNewAudit} className="flex items-center justify-center gap-1 px-2 py-1 text-[10px] border border-gray-200 rounded-md bg-transparent hover:bg-gray-50 text-gray-600">
              <Plus size={10} />
            </button>
          </div>
          {currentAuditId && (
            <div className="space-y-1">
              <Input
                value={auditName}
                onChange={e => setAuditName(e.target.value)}
                className="h-6 text-[10px] px-2"
                placeholder="Nom de l'audit"
              />
              <div className="flex gap-1">
                <Select value={auditStatus} onValueChange={setAuditStatus}>
                  <SelectTrigger className="h-6 text-[10px] flex-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en_cours">En cours</SelectItem>
                    <SelectItem value="termine">Terminé</SelectItem>
                    <SelectItem value="envoye_client">Envoyé client</SelectItem>
                  </SelectContent>
                </Select>
                <button onClick={saveAuditMeta} className="px-2 py-1 text-[10px] border border-gray-200 rounded bg-transparent hover:bg-gray-50 text-gray-600 flex items-center gap-0.5">
                  <Save size={9} />
                </button>
              </div>
              {saving && <div className="text-[9px] text-gray-400 text-center">Sauvegarde…</div>}
            </div>
          )}
        </div>

        {/* Section nav */}
        <div className="flex gap-1 p-2 border-b border-gray-200">
          {(['header','footer','pages'] as const).map(s => (
            <button key={s} onClick={() => setSection(s)}
              className={`flex-1 py-1 text-[11px] font-medium border rounded-md transition-colors capitalize ${
                section === s ? 'bg-gray-900 text-white border-gray-900' : 'border-gray-200 text-gray-500 hover:bg-gray-50'
              }`}>
              {s === 'header' ? 'Header' : s === 'footer' ? 'Footer' : 'Pages'}
            </button>
          ))}
        </div>

        {/* Pages mode + list */}
        {section === 'pages' && (
          <>
            <div className="flex gap-1 px-2 py-1.5 border-b border-gray-200">
              {(['page','critere','matrix'] as const).map(m => (
                <button key={m} onClick={() => setPageMode(m)}
                  className={`flex-1 py-0.5 text-[9px] font-medium border rounded transition-colors ${
                    pageMode === m ? 'bg-gray-900 text-white border-gray-900' : 'border-gray-200 text-gray-400 hover:bg-gray-50'
                  }`}>
                  {m === 'page' ? 'Page' : m === 'critere' ? 'Critère' : 'Matrice'}
                </button>
              ))}
            </div>
            <div className="flex-1 overflow-y-auto p-1.5">
              {pages.length === 0 && <div className="text-[10px] text-gray-300 p-2">Aucune page</div>}
              {pages.map(p => {
                const pg = progPage(checkData, p.id);
                const ok = pg.pct === 100;
                return (
                  <div key={p.id}
                    onClick={() => { setActivePage(p.id); if (pageMode !== 'critere' && pageMode !== 'matrix') setPageMode('page'); }}
                    className={`flex items-center gap-1.5 px-2 py-1.5 rounded-md cursor-pointer border mb-0.5 group transition-colors ${
                      activePage === p.id ? 'bg-gray-100 border-gray-200' : 'border-transparent hover:bg-gray-50'
                    }`}>
                    <span className="flex-1 text-xs truncate">{p.name}</span>
                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded font-mono border flex-shrink-0 ${ok ? 'bg-green-100 text-green-700 border-green-300' : 'bg-gray-100 text-gray-400 border-gray-200'}`}>
                      {pg.d}/{pg.t}
                    </span>
                    <button onClick={e => { e.stopPropagation(); delPage(p.id); }}
                      className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-500 flex-shrink-0">
                      <Trash2 size={10} />
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="flex gap-1 p-2 border-t border-gray-200">
              <input
                className="flex-1 px-2 py-1 text-xs border border-gray-200 rounded-md outline-none focus:border-gray-400 bg-white"
                placeholder="Nom de la page…"
                value={newPageName}
                onChange={e => setNewPageName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addPage()}
              />
              <button onClick={addPage} className="px-2 py-1 text-base border border-gray-200 rounded-md hover:bg-gray-50 text-gray-500">+</button>
            </div>
          </>
        )}
        {section !== 'pages' && <div className="flex-1" />}
      </div>

      {/* MAIN */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Topbar */}
        <div className="px-5 py-2 bg-white border-b border-gray-200 flex items-center gap-3 flex-shrink-0 min-h-[46px]">
          <div className="text-sm font-semibold flex-1 text-gray-800">{titleText}</div>
          <TopBarStats />
          <button onClick={resetCurrent}
            className="text-xs px-3 py-1 border border-gray-200 rounded-md hover:border-red-300 hover:text-red-600 hover:bg-red-50 transition-colors text-gray-400">
            Réinitialiser
          </button>
        </div>

        {/* Progress bar */}
        <div className="h-[2px] bg-gray-200 flex-shrink-0">
          <div className="h-[2px] bg-green-700 transition-all duration-300" style={{ width: `${pct}%` }} />
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4">
          {!currentAuditId ? (
            <div className="text-center py-20">
              <div className="text-gray-400 text-sm mb-4">Créez ou chargez un audit pour commencer</div>
              <Button onClick={createNewAudit} size="sm">
                <Plus size={14} className="mr-1" /> Créer un audit
              </Button>
            </div>
          ) : (
            <>
              {section === 'header' && renderHF('header')}
              {section === 'footer' && renderHF('footer')}
              {section === 'pages' && pageMode === 'page' && renderPageMode()}
              {section === 'pages' && pageMode === 'critere' && renderCritereMode()}
              {section === 'pages' && pageMode === 'matrix' && renderMatrixMode()}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
