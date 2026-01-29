import { useState, useEffect } from "react";
import Papa from "papaparse";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Info, CheckCircle2 } from "lucide-react";

export interface ColumnMapping {
  [csvColumn: string]: string | null; // CSV column name -> app field name (or null to ignore)
}

interface CSVColumnMapperProps {
  csvData: string;
  availableFields: Array<{
    value: string;
    label: string;
    description?: string;
  }>;
  onMappingChange: (mapping: ColumnMapping) => void;
  previewRows?: number;
}

export function CSVColumnMapper({ 
  csvData, 
  availableFields, 
  onMappingChange,
  previewRows = 3 
}: CSVColumnMapperProps) {
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>({});

  useEffect(() => {
    if (csvData) {
      parseCSV(csvData);
    }
  }, [csvData]);

  const parseCSV = (data: string) => {
    // Use Papaparse for robust CSV parsing (handles quotes, commas in values, etc.)
    // Auto-detect delimiter (supports comma, semicolon, tab)
    const parseResult = Papa.parse(data, {
      header: false,
      skipEmptyLines: true,
      quoteChar: '"',
      escapeChar: '"',
    });

    if (!parseResult.data || parseResult.data.length === 0) return;

    const allRows = parseResult.data as string[][];
    const headers = allRows[0].map((h: string) => h.trim());
    setCsvHeaders(headers);

    const rows = allRows.slice(1, Math.min(previewRows + 1, allRows.length));
    setCsvRows(rows);

    // Auto-detect mapping based on column names
    const autoMapping = autoDetectMapping(headers);
    setMapping(autoMapping);
    onMappingChange(autoMapping);
  };

  const autoDetectMapping = (headers: string[]): ColumnMapping => {
    const mapping: ColumnMapping = {};
    
    const normalizeString = (str: string) => 
      str.toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "") // Remove accents
        .trim();

    headers.forEach(header => {
      const normalized = normalizeString(header);
      
      // Try to find a matching field
      const matchedField = availableFields.find(field => {
        const fieldNormalized = normalizeString(field.label);
        const valueNormalized = normalizeString(field.value);
        
        return normalized === fieldNormalized || 
               normalized === valueNormalized ||
               normalized.includes(fieldNormalized) ||
               fieldNormalized.includes(normalized);
      });

      mapping[header] = matchedField ? matchedField.value : null;
    });

    return mapping;
  };

  const handleMappingChange = (csvColumn: string, appField: string | null) => {
    const newMapping = { ...mapping, [csvColumn]: appField };
    setMapping(newMapping);
    onMappingChange(newMapping);
  };

  const getMappedCount = () => {
    return Object.values(mapping).filter(v => v !== null).length;
  };

  return (
    <div className="space-y-4" data-testid="csv-column-mapper">
      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription>
          <strong>Mappage automatique détecté</strong><br />
          {getMappedCount()} colonne(s) sur {csvHeaders.length} ont été mappées automatiquement.
          Vous pouvez ajuster le mappage ci-dessous ou ignorer certaines colonnes.
        </AlertDescription>
      </Alert>

      <div className="space-y-3">
        <h4 className="text-sm font-semibold">Configuration du mappage</h4>
        <div className="border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-1/3">Colonne CSV</TableHead>
                <TableHead className="w-1/3">Correspond au champ</TableHead>
                <TableHead className="w-1/3">Aperçu des données</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {csvHeaders.map((header, idx) => (
                <TableRow key={idx}>
                  <TableCell className="font-medium">
                    {header}
                  </TableCell>
                  <TableCell>
                    <Select
                      value={mapping[header] || "ignore"}
                      onValueChange={(value) => 
                        handleMappingChange(header, value === "ignore" ? null : value)
                      }
                    >
                      <SelectTrigger data-testid={`mapping-select-${header}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ignore">
                          <span className="text-muted-foreground">-- Ignorer --</span>
                        </SelectItem>
                        {availableFields.map(field => (
                          <SelectItem key={field.value} value={field.value}>
                            {field.label}
                            {field.description && (
                              <span className="text-xs text-muted-foreground ml-2">
                                ({field.description})
                              </span>
                            )}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {csvRows.length > 0 && csvRows[0][idx] ? (
                      <span className="truncate block max-w-[200px]">
                        {csvRows[0][idx]}
                      </span>
                    ) : (
                      <span className="italic">Aucune donnée</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      {csvRows.length > 0 && (
        <div className="space-y-2">
          <h4 className="text-sm font-semibold">Aperçu des {previewRows} premières lignes</h4>
          <div className="border rounded-lg overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  {csvHeaders.map((header, idx) => (
                    <TableHead key={idx} className="whitespace-nowrap">
                      {header}
                      {mapping[header] && (
                        <CheckCircle2 className="inline-block ml-1 h-3 w-3 text-green-500" />
                      )}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {csvRows.map((row, rowIdx) => (
                  <TableRow key={rowIdx}>
                    {row.map((cell, cellIdx) => (
                      <TableCell key={cellIdx} className="text-sm">
                        {cell || <span className="text-muted-foreground italic">vide</span>}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
    </div>
  );
}
