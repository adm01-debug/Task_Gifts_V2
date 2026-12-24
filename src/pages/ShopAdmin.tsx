import { motion } from "framer-motion";
import { Package, ShoppingCart, Zap, Settings } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
 import { RewardsManager } from "@/components/shop-admin/RewardsManager";
 import { PurchasesManager } from "@/components/shop-admin/PurchasesManager";
 import { PromotionsManager } from "@/components/shop-admin/PromotionsManager";
import { PageShell } from "@/components/navigation";
import { PageContainer } from "@/components/navigation/PageContainer";

export default function ShopAdmin() {
   return (
     <PageShell
       title="Administração da loja"
       subtitle="Gerencie recompensas, pedidos e promoções"
       icon={<Settings className="h-6 w-6" />}
       backFallback="/admin"
     >
       <PageContainer className="space-y-6 px-4 pb-24 pt-4 md:px-6 md:pt-6 xl:px-8">
 
         <Tabs defaultValue="rewards" className="space-y-4">
           <TabsList className="grid w-full max-w-lg grid-cols-3 h-auto">
            <TabsTrigger value="rewards" className="flex items-center gap-2">
              <Package className="w-4 h-4" />
              Recompensas
            </TabsTrigger>
            <TabsTrigger value="purchases" className="flex items-center gap-2">
              <ShoppingCart className="w-4 h-4" />
              Pedidos
            </TabsTrigger>
            <TabsTrigger value="promotions" className="flex items-center gap-2">
              <Zap className="w-4 h-4" />
              Promoções
            </TabsTrigger>
          </TabsList>

          <TabsContent value="rewards">
            <RewardsManager />
          </TabsContent>

          <TabsContent value="purchases">
            <PurchasesManager />
          </TabsContent>

          <TabsContent value="promotions">
            <PromotionsManager />
          </TabsContent>
        </Tabs>
         </PageContainer>
     </PageShell>
   );
 }
