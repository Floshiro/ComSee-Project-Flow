import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Upload, FileText, CheckCircle, AlertCircle, ArrowRight, ArrowLeft } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CSVColumnMapper, ColumnMapping } from "./CSVColumnMapper";

interface ImportTemplateCSVModalProps {
  isOpen: boolean;
  onClose: () => void;
  templateId: number;
  onImportComplete: () => void;
}

const TEMPLATE_TASK_FIELDS = [
  { value: "title", label: "Titre", description: "Nom de la tâche" },
  { value: "description", label: "Description", description: "Détails de la tâche" },
  { value: "status", label: "Statut", description: "todo, in_progress, done" },
  { value: "priority", label: "Priorité", description: "low, medium, high" },
  { value: "estimatedHours", label: "Durée estimée", description: "Heures estimées" },
  { value: "parent", label: "Parent", description: "Titre de la tâche parente" },
];

export function ImportTemplateCSVModal({ isOpen, onClose, templateId, onImportComplete }: ImportTemplateCSVModalProps) {
  const [step, setStep] = useState<"select" | "map" | "result">("select");
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvData, setCsvData] = useState<string>("");
  const [columnMapping, setColumnMapping] = useState<ColumnMapping>({});
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<{
    tasksCreated: number;
    errors?: Array<{ line: number; error: string }>;
  } | null>(null);
  const { toast } = useToast();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
      const text = await file.text();
      setCsvData(text);
      setImportResult(null);
    }
  };

  const handleNext = () => {
    if (step === "select" && csvFile && csvData) {
      setStep("map");
    }
  };

  const handleBack = () => {
    if (step === "map") {
      setStep("select");
    } else if (step === "result") {
      setStep("map");
    }
  };

  const handleImport = async () => {
    if (!csvFile || !csvData) {
      toast({
        title: "Erreur",
        description: "Veuillez sélectionner un fichier CSV",
        variant: "destructive",
      });
      return;
    }

    setIsImporting(true);
    try {
      const response = await apiRequest("POST", "/api/template-tasks/import-csv", {
        csvData,
        templateId,
        columnMapping,
      });

      const result = await response.json();
      
      setImportResult(result);
      setStep("result");
      
      if (result.tasksCreated > 0) {
        toast({
          title: "Succès",
          description: `${result.tasksCreated} tâche(s) de modèle importée(s) avec succès`,
        });
        
        setTimeout(() => {
          onImportComplete();
          handleClose();
        }, 3000);
      }
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de l'importation",
        variant: "destructive",
      });
      setStep("result");
    } finally {
      setIsImporting(false);
    }
  };

  const handleClose = () => {
    setStep("select");
    setCsvFile(null);
    setCsvData("");
    setColumnMapping({});
    setImportResult(null);
    onClose();
  };

  const getMappedRequiredFields = () => {
    const requiredFields = ["title"];
    return requiredFields.every(field => 
      Object.values(columnMapping).includes(field)
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="w-screen h-screen max-w-none m-0 rounded-none flex flex-col" data-testid="import-template-csv-modal">
        <DialogHeader>
          <DialogTitle>
            Importer des tâches de modèle depuis un CSV
            <span className="text-sm font-normal text-muted-foreground ml-2">
              (Étape {step === "select" ? "1" : step === "map" ? "2" : "3"}/3)
            </span>
          </DialogTitle>
          <DialogDescription>
            {step === "select" && "Sélectionnez votre fichier CSV à importer"}
            {step === "map" && "Configurez le mappage des colonnes"}
            {step === "result" && "Résultat de l'importation"}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto space-y-4 py-4 px-1">
          {step === "select" && (
            <>
              <Alert>
                <FileText className="h-4 w-4" />
                <AlertDescription className="space-y-2">
                  <div>
                    <strong>Format flexible :</strong> Vous pourrez mapper les colonnes de votre CSV avec les champs de l'application à l'étape suivante.
                  </div>
                  <div>
                    <strong>Champ obligatoire :</strong> Titre
                  </div>
                  <div>
                    <strong>Champs optionnels :</strong> Description, Statut, Priorité, Durée estimée, Parent
                  </div>
                  <div className="mt-3 pt-3 border-t">
                    <strong>💡 Créer des sous-tâches :</strong>
                    <div className="text-sm mt-1 space-y-1">
                      <div>• Ajoutez une colonne "Parent" dans votre CSV</div>
                      <div>• Indiquez le <em>titre exact</em> de la tâche parente pour chaque sous-tâche</div>
                      <div>• Exemple : Si vous avez une tâche "Design UI", créez une sous-tâche avec Parent = "Design UI"</div>
                      <div>• Les sous-tâches peuvent avoir leurs propres sous-tâches (hiérarchie à plusieurs niveaux)</div>
                    </div>
                  </div>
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
            </>
          )}

          {step === "map" && csvData && (
            <CSVColumnMapper
              csvData={csvData}
              availableFields={TEMPLATE_TASK_FIELDS}
              onMappingChange={setColumnMapping}
              previewRows={5}
            />
          )}

          {step === "result" && importResult && (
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

              {!importResult.tasksCreated && (!importResult.errors || importResult.errors.length === 0) && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    Aucune tâche n'a été importée. Vérifiez votre fichier CSV et le mappage des colonnes.
                  </AlertDescription>
                </Alert>
              )}
            </div>
          )}
        </div>

        <div className="flex justify-between">
          <div>
            {step !== "select" && (
              <Button
                variant="outline"
                onClick={handleBack}
                disabled={isImporting}
                data-testid="back-button"
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                Retour
              </Button>
            )}
          </div>
          
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={handleClose}
              disabled={isImporting}
              data-testid="cancel-import-button"
            >
              {step === "result" ? "Fermer" : "Annuler"}
            </Button>
            
            {step === "select" && (
              <Button
                onClick={handleNext}
                disabled={!csvFile || !csvData}
                data-testid="next-button"
              >
                Suivant
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            )}
            
            {step === "map" && (
              <Button
                onClick={handleImport}
                disabled={!getMappedRequiredFields() || isImporting}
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
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
