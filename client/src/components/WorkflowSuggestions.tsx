import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { 
  Sparkles, 
  AlertTriangle, 
  Clock, 
  Users, 
  TrendingUp, 
  Target,
  ChevronDown,
  ChevronRight,
  Loader2,
  RefreshCw,
  Lightbulb,
  CheckCircle2
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { toast } from "@/hooks/use-toast";

interface WorkflowSuggestion {
  type: 'priority' | 'deadline' | 'assignment' | 'workflow' | 'risk' | 'efficiency';
  title: string;
  description: string;
  impact: 'high' | 'medium' | 'low';
  reasoning: string;
  actionItems: string[];
}

interface WorkflowSuggestionsProps {
  projectId: number;
}

const getTypeIcon = (type: WorkflowSuggestion['type']) => {
  switch (type) {
    case 'priority':
      return <Target className="h-4 w-4" />;
    case 'deadline':
      return <Clock className="h-4 w-4" />;
    case 'assignment':
      return <Users className="h-4 w-4" />;
    case 'workflow':
      return <TrendingUp className="h-4 w-4" />;
    case 'risk':
      return <AlertTriangle className="h-4 w-4" />;
    case 'efficiency':
      return <Lightbulb className="h-4 w-4" />;
    default:
      return <Sparkles className="h-4 w-4" />;
  }
};

const getTypeLabel = (type: WorkflowSuggestion['type']) => {
  switch (type) {
    case 'priority':
      return 'Priorités';
    case 'deadline':
      return 'Échéances';
    case 'assignment':
      return 'Assignations';
    case 'workflow':
      return 'Workflow';
    case 'risk':
      return 'Risques';
    case 'efficiency':
      return 'Efficacité';
    default:
      return type;
  }
};

const getImpactBadge = (impact: WorkflowSuggestion['impact']) => {
  switch (impact) {
    case 'high':
      return <Badge variant="destructive" className="text-xs">Impact élevé</Badge>;
    case 'medium':
      return <Badge variant="default" className="text-xs bg-orange-500">Impact moyen</Badge>;
    case 'low':
      return <Badge variant="secondary" className="text-xs">Impact faible</Badge>;
    default:
      return null;
  }
};

const getTypeColor = (type: WorkflowSuggestion['type']) => {
  switch (type) {
    case 'priority':
      return 'bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800';
    case 'deadline':
      return 'bg-amber-50 dark:bg-amber-950 border-amber-200 dark:border-amber-800';
    case 'assignment':
      return 'bg-purple-50 dark:bg-purple-950 border-purple-200 dark:border-purple-800';
    case 'workflow':
      return 'bg-green-50 dark:bg-green-950 border-green-200 dark:border-green-800';
    case 'risk':
      return 'bg-red-50 dark:bg-red-950 border-red-200 dark:border-red-800';
    case 'efficiency':
      return 'bg-teal-50 dark:bg-teal-950 border-teal-200 dark:border-teal-800';
    default:
      return 'bg-gray-50 dark:bg-gray-950 border-gray-200 dark:border-gray-800';
  }
};

export function WorkflowSuggestions({ projectId }: WorkflowSuggestionsProps) {
  const [suggestions, setSuggestions] = useState<WorkflowSuggestion[]>([]);
  const [expandedItems, setExpandedItems] = useState<Set<number>>(new Set());
  const [hasGenerated, setHasGenerated] = useState(false);

  const generateMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/projects/${projectId}/ai-suggestions`);
      return response.json();
    },
    onSuccess: (data) => {
      setSuggestions(data.suggestions || []);
      setHasGenerated(true);
      toast({
        title: "Suggestions générées",
        description: `${data.suggestions?.length || 0} suggestions d'optimisation trouvées`,
      });
    },
    onError: () => {
      toast({
        title: "Erreur",
        description: "Impossible de générer les suggestions",
        variant: "destructive",
      });
    },
  });

  const toggleExpand = (index: number) => {
    const newExpanded = new Set(expandedItems);
    if (newExpanded.has(index)) {
      newExpanded.delete(index);
    } else {
      newExpanded.add(index);
    }
    setExpandedItems(newExpanded);
  };

  return (
    <Card data-testid="card-workflow-suggestions">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">Suggestions IA</CardTitle>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => generateMutation.mutate()}
            disabled={generateMutation.isPending}
            data-testid="button-generate-suggestions"
          >
            {generateMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Analyse...
              </>
            ) : hasGenerated ? (
              <>
                <RefreshCw className="h-4 w-4 mr-2" />
                Actualiser
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 mr-2" />
                Analyser
              </>
            )}
          </Button>
        </div>
        <CardDescription>
          Recommandations IA pour optimiser votre workflow
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!hasGenerated && !generateMutation.isPending && (
          <div className="text-center py-8 text-muted-foreground">
            <Sparkles className="h-12 w-12 mx-auto mb-4 opacity-30" />
            <p className="text-sm">
              Cliquez sur "Analyser" pour obtenir des suggestions d'optimisation basées sur l'IA
            </p>
          </div>
        )}

        {generateMutation.isPending && (
          <div className="text-center py-8">
            <Loader2 className="h-8 w-8 mx-auto mb-4 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">
              Analyse du projet en cours...
            </p>
          </div>
        )}

        {hasGenerated && suggestions.length === 0 && !generateMutation.isPending && (
          <div className="text-center py-8 text-muted-foreground">
            <CheckCircle2 className="h-12 w-12 mx-auto mb-4 text-green-500" />
            <p className="text-sm">
              Excellent ! Votre projet semble bien organisé.
            </p>
          </div>
        )}

        {suggestions.length > 0 && (
          <div className="space-y-3">
            {suggestions.map((suggestion, index) => (
              <Collapsible
                key={index}
                open={expandedItems.has(index)}
                onOpenChange={() => toggleExpand(index)}
              >
                <div 
                  className={`rounded-lg border p-3 transition-colors ${getTypeColor(suggestion.type)}`}
                  data-testid={`suggestion-item-${index}`}
                >
                  <CollapsibleTrigger asChild>
                    <div className="flex items-start justify-between cursor-pointer">
                      <div className="flex items-start gap-3">
                        <div className="mt-0.5 text-muted-foreground">
                          {getTypeIcon(suggestion.type)}
                        </div>
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-medium text-sm">
                              {suggestion.title}
                            </span>
                            <Badge variant="outline" className="text-xs">
                              {getTypeLabel(suggestion.type)}
                            </Badge>
                            {getImpactBadge(suggestion.impact)}
                          </div>
                          <p className="text-sm text-muted-foreground line-clamp-2">
                            {suggestion.description}
                          </p>
                        </div>
                      </div>
                      <div className="ml-2 text-muted-foreground">
                        {expandedItems.has(index) ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </div>
                    </div>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="mt-4 pt-4 border-t space-y-4">
                      <div>
                        <h4 className="text-xs font-medium text-muted-foreground uppercase mb-2">
                          Raisonnement
                        </h4>
                        <p className="text-sm">{suggestion.reasoning}</p>
                      </div>
                      {suggestion.actionItems && suggestion.actionItems.length > 0 && (
                        <div>
                          <h4 className="text-xs font-medium text-muted-foreground uppercase mb-2">
                            Actions recommandées
                          </h4>
                          <ul className="space-y-1">
                            {suggestion.actionItems.map((action, actionIdx) => (
                              <li 
                                key={actionIdx} 
                                className="text-sm flex items-start gap-2"
                              >
                                <CheckCircle2 className="h-4 w-4 mt-0.5 text-green-500 flex-shrink-0" />
                                <span>{action}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </CollapsibleContent>
                </div>
              </Collapsible>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
