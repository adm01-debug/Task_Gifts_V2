import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { celebrationsService } from "@/services/celebrationsService";
import { useCurrentProfile, profileKeys } from "@/hooks/useProfiles";
import { diaLocal } from "@/lib/diaLocal";
import { logger } from "@/services/loggingService";
import { toast } from "sonner";

/**
 * Datas que alimentam as celebrações automáticas (aniversário e tempo de casa).
 *
 * Sem elas `celebrationsService.generateAnnualCelebrations` nunca tinha o que
 * gerar: o mural ficava vazio mesmo com o usuário cadastrado há anos.
 */
export function MyCelebrationDatesCard() {
  const { data: perfil } = useCurrentProfile();
  const queryClient = useQueryClient();
  const [birthDate, setBirthDate] = useState("");
  const [hireDate, setHireDate] = useState("");
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    setBirthDate(perfil?.birth_date ?? "");
    setHireDate(perfil?.hire_date ?? "");
  }, [perfil?.birth_date, perfil?.hire_date]);

  const salvar = async () => {
    if (!birthDate && !hireDate) {
      toast.error("Informe ao menos uma data");
      return;
    }
    const hoje = diaLocal();
    if (birthDate && birthDate > hoje) {
      toast.error("A data de nascimento não pode estar no futuro");
      return;
    }
    if (hireDate && hireDate > hoje) {
      toast.error("A data de admissão não pode estar no futuro");
      return;
    }

    setSalvando(true);
    try {
      await celebrationsService.updateProfileDates(birthDate || undefined, hireDate || undefined);
      // Depois de gravar, o ano corrente é recalculado: as celebrações já
      // existentes são preservadas pelo upsert por (tipo, data).
      if (perfil?.id) await celebrationsService.generateAnnualCelebrations(perfil.id);
      queryClient.invalidateQueries({ queryKey: profileKeys.current() });
      queryClient.invalidateQueries({ queryKey: ["celebrations"] });
      toast.success("Datas salvas — suas celebrações do ano foram atualizadas");
    } catch (err) {
      logger.apiError("Salvar datas de celebração", err, "Profile");
      toast.error("Erro ao salvar as datas");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Celebrações</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Aniversário e tempo de casa geram celebrações automáticas no mural da equipe.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="celebration-birth-date">Data de nascimento</Label>
            <Input
              id="celebration-birth-date"
              type="date"
              value={birthDate}
              max={diaLocal()}
              onChange={(e) => setBirthDate(e.target.value)}
              disabled={salvando}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="celebration-hire-date">Data de admissão</Label>
            <Input
              id="celebration-hire-date"
              type="date"
              value={hireDate}
              max={diaLocal()}
              onChange={(e) => setHireDate(e.target.value)}
              disabled={salvando}
            />
          </div>
        </div>
        <Button onClick={salvar} disabled={salvando}>
          {salvando ? "Salvando…" : "Salvar datas"}
        </Button>
      </CardContent>
    </Card>
  );
}
