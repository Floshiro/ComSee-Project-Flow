import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Upload, FileText, CheckCircle, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Alert, AlertDescription } from "@/components/ui/alert";

interface ImportTemplateCSVModalProps {
  isOpen: boolean;
  onClose: () => void;
  templateId: number;
  onImportComplete: () => void;
}

export function ImportTemplateCSVModal({ isOpen, onClose, templateId, onImportComplete }: ImportTemplateCSVModalProps) {
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<{
    tasksCreated: number;
    errors?: Array<{ line: number; error: string }>;
  } | null>(null);
  const { toast } = useToast();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.type !== 'text/csv' && !file.name.endsWith('.csv')) {
        toast({
          title: "Erreur",
          description: "Veuillez sélectionner un fichier CSV",
          variant: "destructive",
        });
        return;
      }
      setCsvFile(file);
      setImportResult(null);
    }
  };

  const handleImport = async () => {
    if (!csvFile) {
      toast({
        title: "Erreur",
        description: "Veuillez sélectionner un fichier CSV",
        variant: "destructive",
      });
      return;
    }

    setIsImporting(true);
    try {
      const csvData = await csvFile.text();
      
      const response = await apiRequest("POST", "/api/template-tasks/import-csv", {
        csvData,
        templateId,
      });

      const result = await response.json();
      
      setImportResult(result);
      
      if (result.tasksCreated > 0) {
        toast({
          title: "Succès",
          description: `${result.tasksCreated} tâche(s) de modèle importée(s) avec succès`,
        });
        
        setTimeout(() => {
          onImportComplete();
          handleClose();
        }, 2000);
      }
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de l'importation",
        variant: "destructive",
      });
    } finally {
      setIsImporting(false);
    }
  };

  const handleClose = () => {
    setCsvFile(null);
    setImportResult(null);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px]" data-testid="import-template-csv-modal">
        <DialogHeader>
          <DialogTitle>Importer des tâches de modèle depuis un CSV</DialogTitle>
          <DialogDescription>
            Importez plusieurs tâches de modèle en une seule fois à partir d'un fichier CSV
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <Alert>
            <FileText className="h-4 w-4" />
            <AlertDescription>
              <strong>Format attendu :</strong> Le fichier CSV doit contenir les colonnes suivantes :<br />
              <code className="text-xs">titre, description, statut, priorité, heures estimées</code>
              <br /><br />
              <strong>Exemple :</strong><br />
              <code className="text-xs">
                titre,description,statut,priorité,heures estimées<br />
                Créer la maquette,Créer les wireframes,todo,high,8<br />
                Développer API,Créer les endpoints REST,todo,medium,16
              </code>
            </AlertDescription>
          </Alert>

          <div className="space-y-2">
            <Label htmlFor="csv-file">Fichier CSV</Label>
            <div className="flex items-center gap-2">
              <Input
                id="csv-file"
                type="file"
                accept=".csv"
                onChange={handleFileChange}
                className="flex-1"
                data-testid="csv-file-input"
              />
              {csvFile && (
                <CheckCircle className="h-5 w-5 text-green-500" />
              )}
            </div>
            {csvFile && (
              <p className="text-sm text-muted-foreground">
                Fichier sélectionné : {csvFile.name}
              </p>
            )}
          </div>

          {importResult && (
            <div className="space-y-2">
              {importResult.tasksCreated > 0 && (
                <Alert>
                  <CheckCircle className="h-4 w-4 text-green-500" />
                  <AlertDescription>
                    {importResult.tasksCreated} tâche(s) de modèle importée(s) avec succès
                  </AlertDescription>
                </Alert>
              )}
              
              {importResult.errors && importResult.errors.length > 0 && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    <strong>Erreurs :</strong>
                    <ul className="list-disc list-inside mt-2">
                      {importResult.errors.map((err, idx) => (
                        <li key={idx} className="text-sm">
                          Ligne {err.line}: {err.error}
                        </li>
                      ))}
                    </ul>
                  </AlertDescription>
                </Alert>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            onClick={handleClose}
            disabled={isImporting}
            data-testid="cancel-import-button"
          >
            Annuler
          </Button>
          <Button
            onClick={handleImport}
            disabled={!csvFile || isImporting}
            data-testid="import-button"
          >
            {isImporting ? (
              <>
                <Upload className="mr-2 h-4 w-4 animate-spin" />
                Importation...
              </>
            ) : (
              <>
                <Upload className="mr-2 h-4 w-4" />
                Importer
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
