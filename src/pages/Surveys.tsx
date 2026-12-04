import { ClipboardList } from "lucide-react";
import { PulseSurveyWidget } from "@/components/PulseSurveyWidget";
import { PageWrapper } from "@/components/PageWrapper";
import { SEOHead } from "@/components/SEOHead";
import { useSEO } from "@/hooks/useSEO";
 import { PageShell } from "@/components/navigation";
 import { useIsMobile } from "@/hooks/use-mobile";
 import { MobilePageLayout } from "@/components/mobile";

export default function Surveys() {
  const seoData = useSEO();

   const isMobile = useIsMobile();
 
   const pageContent = (
     <section className="p-4 md:p-6 max-w-4xl mx-auto pb-24">
       <PulseSurveyWidget />
     </section>
   );
 
   return (
     <PageShell title="Pulse Surveys" icon={<ClipboardList className="h-6 w-6" />} hideHeader>
       <PageWrapper pageName="Pesquisas" className="bg-background">
         <SEOHead {...seoData} />
         {isMobile ? (
           <MobilePageLayout title="Pulse Surveys" icon={ClipboardList} backPath="/">
             {pageContent}
           </MobilePageLayout>
         ) : (
           pageContent
         )}
       </PageWrapper>
     </PageShell>
   );
}
