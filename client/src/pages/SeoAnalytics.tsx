import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { 
  BarChart3, TrendingUp, TrendingDown, Search, Eye, MousePointer,
  Link2, ArrowUpRight, Calendar, RefreshCw
} from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Legend } from "recharts";
import type { Client, SeoKpiSnapshot, Backlink } from "@shared/schema";

export default function SeoAnalytics() {
  const [selectedClientId, setSelectedClientId] = useState<string>("");
  const [period, setPeriod] = useState<string>("30");

  const { data: clients } = useQuery<Client[]>({
    queryKey: ["/api/clients"],
  });

  const { data: kpiSnapshots } = useQuery<SeoKpiSnapshot[]>({
    queryKey: ["/api/seo-kpi-snapshots", selectedClientId],
    queryFn: async () => {
      if (!selectedClientId) return [];
      const response = await fetch(`/api/seo-kpi-snapshots?clientId=${selectedClientId}`, { credentials: "include" });
      return response.json();
    },
    enabled: !!selectedClientId,
  });

  const { data: backlinks } = useQuery<Backlink[]>({
    queryKey: ["/api/backlinks", { clientId: selectedClientId }],
    queryFn: async () => {
      if (!selectedClientId) return [];
      const response = await fetch(`/api/backlinks?clientId=${selectedClientId}`, { credentials: "include" });
      return response.json();
    },
    enabled: !!selectedClientId,
  });

  const latestKpi = kpiSnapshots?.[kpiSnapshots.length - 1];
  const previousKpi = kpiSnapshots?.[kpiSnapshots.length - 2];
  
  const clicksTrend = latestKpi && previousKpi 
    ? ((latestKpi.totalClicks || 0) - (previousKpi.totalClicks || 0)) / Math.max(previousKpi.totalClicks || 1, 1) * 100
    : 0;
    
  const impressionsTrend = latestKpi && previousKpi 
    ? ((latestKpi.totalImpressions || 0) - (previousKpi.totalImpressions || 0)) / Math.max(previousKpi.totalImpressions || 1, 1) * 100
    : 0;

  const backlinkStats = {
    total: backlinks?.length || 0,
    doFollow: backlinks?.filter(b => b.linkType === 'dofollow').length || 0,
    active: backlinks?.filter(b => b.status === 'active').length || 0,
    avgDA: backlinks?.length 
      ? Math.round(backlinks.reduce((sum, b) => sum + (b.domainAuthority || 0), 0) / backlinks.length)
      : 0,
  };

  const chartData = kpiSnapshots?.map(snapshot => ({
    date: new Date(snapshot.date).toLocaleDateString('fr-FR', { month: 'short', day: 'numeric' }),
    clicks: snapshot.totalClicks || 0,
    impressions: snapshot.totalImpressions || 0,
    position: Number(snapshot.avgPosition) || 0,
    ctr: Number(snapshot.avgCtr) * 100 || 0,
  })) || [];

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <BarChart3 className="h-8 w-8 text-blue-500" />
            SEO Performance Hub
          </h1>
          <p className="text-muted-foreground">Analyse des performances SEO par client</p>
        </div>
        <div className="flex gap-2">
          <Select value={selectedClientId} onValueChange={setSelectedClientId}>
            <SelectTrigger className="w-[200px]" data-testid="select-client">
              <SelectValue placeholder="Sélectionner un client" />
            </SelectTrigger>
            <SelectContent>
              {clients?.map((client) => (
                <SelectItem key={client.id} value={client.id.toString()}>
                  {client.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-[150px]" data-testid="select-period">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">7 jours</SelectItem>
              <SelectItem value="30">30 jours</SelectItem>
              <SelectItem value="90">90 jours</SelectItem>
              <SelectItem value="180">6 mois</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {!selectedClientId ? (
        <Card>
          <CardContent className="py-16 text-center text-muted-foreground">
            <Search className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <p>Sélectionnez un client pour voir ses performances SEO</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Clics</CardTitle>
                <MousePointer className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{latestKpi?.totalClicks?.toLocaleString() || 0}</div>
                <p className={`text-xs flex items-center ${clicksTrend >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                  {clicksTrend >= 0 ? <TrendingUp className="w-3 h-3 mr-1" /> : <TrendingDown className="w-3 h-3 mr-1" />}
                  {clicksTrend.toFixed(1)}% vs période précédente
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Impressions</CardTitle>
                <Eye className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{latestKpi?.totalImpressions?.toLocaleString() || 0}</div>
                <p className={`text-xs flex items-center ${impressionsTrend >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                  {impressionsTrend >= 0 ? <TrendingUp className="w-3 h-3 mr-1" /> : <TrendingDown className="w-3 h-3 mr-1" />}
                  {impressionsTrend.toFixed(1)}% vs période précédente
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Position moyenne</CardTitle>
                <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{Number(latestKpi?.avgPosition || 0).toFixed(1)}</div>
                <p className="text-xs text-muted-foreground">
                  CTR: {(Number(latestKpi?.avgCtr || 0) * 100).toFixed(2)}%
                </p>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Backlinks</CardTitle>
                <Link2 className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{backlinkStats.total}</div>
                <p className="text-xs text-muted-foreground">
                  {backlinkStats.doFollow} DoFollow · DA moy: {backlinkStats.avgDA}
                </p>
              </CardContent>
            </Card>
          </div>

          <Tabs defaultValue="overview">
            <TabsList>
              <TabsTrigger value="overview" data-testid="tab-overview">Vue d'ensemble</TabsTrigger>
              <TabsTrigger value="clicks" data-testid="tab-clicks">Clics & Impressions</TabsTrigger>
              <TabsTrigger value="position" data-testid="tab-position">Position</TabsTrigger>
            </TabsList>

            <TabsContent value="overview">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle>Évolution des clics</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="date" />
                        <YAxis />
                        <Tooltip />
                        <Line type="monotone" dataKey="clicks" stroke="#3b82f6" strokeWidth={2} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Position moyenne</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="date" />
                        <YAxis reversed domain={[1, 'auto']} />
                        <Tooltip />
                        <Line type="monotone" dataKey="position" stroke="#10b981" strokeWidth={2} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="clicks">
              <Card>
                <CardHeader>
                  <CardTitle>Clics et Impressions</CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={400}>
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" />
                      <YAxis yAxisId="left" orientation="left" stroke="#3b82f6" />
                      <YAxis yAxisId="right" orientation="right" stroke="#f59e0b" />
                      <Tooltip />
                      <Legend />
                      <Bar yAxisId="left" dataKey="clicks" fill="#3b82f6" name="Clics" />
                      <Bar yAxisId="right" dataKey="impressions" fill="#f59e0b" name="Impressions" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="position">
              <Card>
                <CardHeader>
                  <CardTitle>Évolution de la position moyenne</CardTitle>
                  <CardDescription>Position plus basse = meilleur classement</CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={400}>
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" />
                      <YAxis reversed domain={[1, 'auto']} />
                      <Tooltip />
                      <Line type="monotone" dataKey="position" stroke="#10b981" strokeWidth={3} />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Link2 className="w-5 h-5" />
                Profil Backlinks
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center p-4 bg-muted rounded-lg">
                  <div className="text-3xl font-bold text-blue-500">{backlinkStats.total}</div>
                  <div className="text-sm text-muted-foreground">Total</div>
                </div>
                <div className="text-center p-4 bg-muted rounded-lg">
                  <div className="text-3xl font-bold text-green-500">{backlinkStats.doFollow}</div>
                  <div className="text-sm text-muted-foreground">DoFollow</div>
                </div>
                <div className="text-center p-4 bg-muted rounded-lg">
                  <div className="text-3xl font-bold text-yellow-500">{backlinkStats.active}</div>
                  <div className="text-sm text-muted-foreground">Actifs</div>
                </div>
                <div className="text-center p-4 bg-muted rounded-lg">
                  <div className="text-3xl font-bold text-purple-500">{backlinkStats.avgDA}</div>
                  <div className="text-sm text-muted-foreground">DA Moyen</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
