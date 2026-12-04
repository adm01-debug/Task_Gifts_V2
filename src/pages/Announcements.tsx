import { Megaphone } from "lucide-react";
import { AnnouncementsBoard } from "@/components/AnnouncementsBoard";
 import { PageWrapper } from "@/components/PageWrapper";
 import { SEOHead } from "@/components/SEOHead";
 import { useSEO } from "@/hooks/useSEO";
 import { useIsMobile } from "@/hooks/use-mobile";
 import { MobilePageLayout } from "@/components/mobile";
 import { PageShell } from "@/components/navigation";

export default function Announcements() {
  const seoData = useSEO();
  const isMobile = useIsMobile();

  const pageContent = (
    <>
      <SEOHead {...seoData} />
      <section className="p-4 md:p-6 max-w-4xl mx-auto pb-24">
        <AnnouncementsBoard />
      </section>
    </>
  );

   return (
     <PageShell title="Mural de Anúncios" hideHeader>
       <PageWrapper pageName="Anúncios" className="bg-background">
         {isMobile ? (
           <MobilePageLayout title="Mural de Anúncios" icon={Megaphone} backPath="/">
             {pageContent}
           </MobilePageLayout>
         ) : (
           <>
             {pageContent}
           </>
         )}
       </PageWrapper>
     </PageShell>
   );
}