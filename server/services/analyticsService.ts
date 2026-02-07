import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';

export class AnalyticsService {
  private oauth2Client: OAuth2Client;

  constructor(oauth2Client: OAuth2Client) {
    this.oauth2Client = oauth2Client;
  }

  async fetchGA4Data(propertyId: string, dateFrom: string, dateTo: string) {
    const analyticsData = google.analyticsdata({ version: 'v1beta', auth: this.oauth2Client });

    const [metricsResponse, pagesResponse, deviceResponse, countryResponse] = await Promise.all([
      analyticsData.properties.runReport({
        property: `properties/${propertyId}`,
        requestBody: {
          dateRanges: [{ startDate: dateFrom, endDate: dateTo }],
          metrics: [
            { name: 'sessions' },
            { name: 'totalUsers' },
            { name: 'newUsers' },
            { name: 'screenPageViews' },
            { name: 'bounceRate' },
            { name: 'averageSessionDuration' },
            { name: 'conversions' },
          ],
        },
      }),
      analyticsData.properties.runReport({
        property: `properties/${propertyId}`,
        requestBody: {
          dateRanges: [{ startDate: dateFrom, endDate: dateTo }],
          dimensions: [{ name: 'pagePath' }],
          metrics: [
            { name: 'screenPageViews' },
            { name: 'sessions' },
            { name: 'bounceRate' },
          ],
          orderBys: [{ metric: { metricName: 'screenPageViews' }, desc: true }],
          limit: "20" as any,
        },
      }),
      analyticsData.properties.runReport({
        property: `properties/${propertyId}`,
        requestBody: {
          dateRanges: [{ startDate: dateFrom, endDate: dateTo }],
          dimensions: [{ name: 'deviceCategory' }],
          metrics: [
            { name: 'sessions' },
            { name: 'totalUsers' },
          ],
        },
      }),
      analyticsData.properties.runReport({
        property: `properties/${propertyId}`,
        requestBody: {
          dateRanges: [{ startDate: dateFrom, endDate: dateTo }],
          dimensions: [{ name: 'country' }],
          metrics: [
            { name: 'sessions' },
            { name: 'totalUsers' },
          ],
          orderBys: [{ metric: { metricName: 'sessions' }, desc: true }],
          limit: "10" as any,
        },
      }),
    ]);

    const mainRow = metricsResponse.data.rows?.[0];
    const metrics = {
      sessions: parseInt(mainRow?.metricValues?.[0]?.value || '0'),
      users: parseInt(mainRow?.metricValues?.[1]?.value || '0'),
      newUsers: parseInt(mainRow?.metricValues?.[2]?.value || '0'),
      pageviews: parseInt(mainRow?.metricValues?.[3]?.value || '0'),
      bounceRate: parseFloat(mainRow?.metricValues?.[4]?.value || '0'),
      avgSessionDuration: parseFloat(mainRow?.metricValues?.[5]?.value || '0'),
      conversions: parseInt(mainRow?.metricValues?.[6]?.value || '0'),
    };

    const topPages = pagesResponse.data.rows?.map(row => ({
      path: row.dimensionValues?.[0]?.value || '',
      pageviews: parseInt(row.metricValues?.[0]?.value || '0'),
      sessions: parseInt(row.metricValues?.[1]?.value || '0'),
      bounceRate: parseFloat(row.metricValues?.[2]?.value || '0'),
    })) || [];

    const deviceBreakdown = deviceResponse.data.rows?.map(row => ({
      device: row.dimensionValues?.[0]?.value || '',
      sessions: parseInt(row.metricValues?.[0]?.value || '0'),
      users: parseInt(row.metricValues?.[1]?.value || '0'),
    })) || [];

    const countryBreakdown = countryResponse.data.rows?.map(row => ({
      country: row.dimensionValues?.[0]?.value || '',
      sessions: parseInt(row.metricValues?.[0]?.value || '0'),
      users: parseInt(row.metricValues?.[1]?.value || '0'),
    })) || [];

    return { metrics, topPages, deviceBreakdown, countryBreakdown };
  }

  async fetchSearchConsoleData(siteUrl: string, dateFrom: string, dateTo: string) {
    const searchConsole = google.searchconsole({ version: 'v1', auth: this.oauth2Client });

    const [overallResponse, queriesResponse, pagesResponse] = await Promise.all([
      searchConsole.searchanalytics.query({
        siteUrl,
        requestBody: {
          startDate: dateFrom,
          endDate: dateTo,
          dimensions: [],
        },
      }),
      searchConsole.searchanalytics.query({
        siteUrl,
        requestBody: {
          startDate: dateFrom,
          endDate: dateTo,
          dimensions: ['query'],
          rowLimit: 20,
        },
      }),
      searchConsole.searchanalytics.query({
        siteUrl,
        requestBody: {
          startDate: dateFrom,
          endDate: dateTo,
          dimensions: ['page'],
          rowLimit: 20,
        },
      }),
    ]);

    const overallRow = overallResponse.data.rows?.[0];
    const metrics = {
      totalClicks: overallRow?.clicks || 0,
      totalImpressions: overallRow?.impressions || 0,
      avgCtr: overallRow?.ctr || 0,
      avgPosition: overallRow?.position || 0,
    };

    const topQueries = queriesResponse.data.rows?.map(row => ({
      query: row.keys?.[0] || '',
      clicks: row.clicks || 0,
      impressions: row.impressions || 0,
      ctr: row.ctr || 0,
      position: row.position || 0,
    })) || [];

    const topPages = pagesResponse.data.rows?.map(row => ({
      page: row.keys?.[0] || '',
      clicks: row.clicks || 0,
      impressions: row.impressions || 0,
      ctr: row.ctr || 0,
      position: row.position || 0,
    })) || [];

    return { metrics, topQueries, topPages };
  }
}
