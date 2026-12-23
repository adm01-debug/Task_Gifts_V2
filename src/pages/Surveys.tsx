import { ClipboardList } from "lucide-react";
import { rotuloDoMenu } from "@/lib/routes";
import { PulseSurveyWidget } from "@/components/PulseSurveyWidget";
import { PageWrapper } from "@/components/PageWrapper";
import { SEOHead } from "@/components/SEOHead";
import { useSEO } from "@/hooks/useSEO";
import { PageShell } from "@/components/navigation";
import { useIsMobile } from "@/hooks/use-mobile";
import { MobilePageLayout } from "@/components/mobile";
import { EmptyState } from "@/components/ui/empty-state";

export default function Surveys() {
  const seoData = useSEO();
  const isMobile = useIsMobile();
  const titulo = rotuloDoMenu("/surveys");

  const pageContent = (
    <section className="p-4 md:p-6 max-w-4xl mx-auto pb-24">
      <PulseSurveyWidget
        vazio={
          <EmptyState
            icon={ClipboardList}
            title="Nenhuma pesquisa pendente"
            description="Quando houver uma nova pesquisa, ela aparece aqui."
          />
        }
      />
    </section>
  );

  return (
    <PageShell title={titulo} icon={<ClipboardList className="h-6 w-6" />} hideHeader={isMobile}>
      <PageWrapper pageName="Pesquisas" className="bg-background">
        <SEOHead {...seoData} />
        {isMobile ? (
          <MobilePageLayout title={titulo} icon={ClipboardList} backPath="/">
            {pageContent}
          </MobilePageLayout>
        ) : (
          pageContent
        )}
      </PageWrapper>
    </PageShell>
  );
}
