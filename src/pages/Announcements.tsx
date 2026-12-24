import { Megaphone } from "lucide-react";
import { AnnouncementsBoard } from "@/components/AnnouncementsBoard";
 import { PageWrapper } from "@/components/PageWrapper";
 import { SEOHead } from "@/components/SEOHead";
 import { useSEO } from "@/hooks/useSEO";
 import { useIsMobile } from "@/hooks/use-mobile";
 import { MobilePageLayout } from "@/components/mobile";
 import { PageShell } from "@/components/navigation";
 import { PageContainer } from "@/components/navigation/PageContainer";

export default function Announcements() {
  const seoData = useSEO();
  const isMobile = useIsMobile();

  const pageContent = (
    <>
      <SEOHead {...seoData} />
      <PageContainer largura="leitura" className="pb-24 pt-4 md:pt-6">
        <AnnouncementsBoard />
      </PageContainer>
    </>
  );

   // hideHeader so existe no celular, onde o MobilePageLayout ja mostra o
   // titulo; no computador o cabecalho do PageShell e o unico titulo da tela (E112).
   return (
     <PageShell title="Mural de anúncios" hideHeader={isMobile}>
       <PageWrapper pageName="Anúncios" className="bg-background">
         {isMobile ? (
           <MobilePageLayout title="Mural de anúncios" icon={Megaphone} backPath="/">
             {pageContent}
           </MobilePageLayout>
         ) : (
           pageContent
         )}
       </PageWrapper>
     </PageShell>
   );
}